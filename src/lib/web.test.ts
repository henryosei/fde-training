import http from "node:http";
import type { AddressInfo, LookupFunction } from "node:net";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  test,
  vi,
} from "vitest";
import { htmlToText, isPublicAddress, readPage, searchWeb } from "@/lib/web";

const pages: Record<string, (response: http.ServerResponse) => void> = {
  "/page": (response) =>
    response
      .setHeader("Content-Type", "text/html; charset=utf-8")
      .end("<title>Leave</title><p>25 days</p>"),
  "/moved": (response) => response.writeHead(302, { Location: "/page" }).end(),
  "/loop": (response) => response.writeHead(302, { Location: "/loop" }).end(),
  "/inside": (response) =>
    response.writeHead(302, { Location: "http://169.254.169.254/" }).end(),
  "/file": (response) =>
    response.writeHead(302, { Location: "file:///etc/passwd" }).end(),
  "/image": (response) =>
    response.setHeader("Content-Type", "image/png").end("x"),
  "/long": (response) =>
    response.setHeader("Content-Type", "text/plain").end("a".repeat(30_000)),
  "/endless": (response) => {
    response.setHeader("Content-Type", "text/plain");
    const write = () => {
      while (!response.destroyed && response.write("a".repeat(65_536)));
    };
    response.on("drain", write);
    write();
  },
};

const server = http.createServer((request, response) => {
  const page = pages[request.url ?? ""];
  if (page) page(response);
  else response.writeHead(404).end();
});
let site: string;

/** Sends every host name to the server above, which publicLookup would refuse. */
const toServer: LookupFunction = (_host, options, callback) => {
  if (options.all) callback(null, [{ address: "127.0.0.1", family: 4 }]);
  else callback(null, "127.0.0.1", 4);
};

beforeAll(async () => {
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  site = `http://page.test:${(server.address() as AddressInfo).port}`;
});

afterAll(() => {
  server.closeAllConnections();
  server.close();
});

test("returns the address, title and text, after redirects", async () => {
  expect(await readPage(`${site}/moved`, toServer)).toBe(
    `${site}/page\nLeave\n25 days`,
  );
});

test.each([
  ["/missing", "answered 404"],
  ["/loop", "too many times"],
  ["/image", "Cannot read image/png"],
  ["/inside", "169.254.169.254 is not a public address"],
  ["/file", "Only http and https"],
])("rejects %s", async (path, message) => {
  await expect(readPage(site + path, toServer)).rejects.toThrow(message);
});

test.each(["/long", "/endless"])("cuts %s and says so", async (path) => {
  const text = await readPage(site + path, toServer);
  expect(text.length).toBeLessThan(20_200);
  expect(text).toContain("[Cut here");
});

test.each([
  "http://127.0.0.1",
  "http://2130706433", // 127.0.0.1 as one number
  "http://[::1]",
  "http://[::ffff:10.0.0.1]",
  "http://localhost",
])("refuses %s before it sends anything", async (address) => {
  const heard = vi.fn();
  server.once("connection", heard);
  await expect(readPage(`${address}:${new URL(site).port}`)).rejects.toThrow(
    "is not a public address",
  );
  expect(heard).not.toHaveBeenCalled();
  server.off("connection", heard);
});

test.each([
  ["93.184.215.14", true],
  ["172.15.0.1", true],
  ["2606:4700::1111", true],
  ["0.0.0.0", false],
  ["10.1.2.3", false],
  ["100.64.0.1", false],
  ["169.254.169.254", false],
  ["172.31.0.1", false],
  ["192.168.1.1", false],
  ["fd00::1", false],
  ["fe80::1", false],
  ["64:ff9b::a00:1", false],
  ["2002:a00:1::", false],
  ["page.test", false],
])("%s public: %s", (address, expected) => {
  expect(isPublicAddress(address)).toBe(expected);
});

test("htmlToText keeps the text and drops the rest", () => {
  const html = `<head><title>Fees &amp; limits</title><style>p{}</style></head>
    <header>Top</header><script>if (a < b) alert("</p>")</script>
    <!-- <p>hidden</p> --><h1>Travel</h1><p>Up  to <b>&#8364;50</b> if 1 < 2</p>`;
  expect(htmlToText(html)).toBe(
    "Fees & limits\nTop\nTravel\nUp to €50 if 1 < 2",
  );
});

test.each(["<script", "<!--", "<title", "<p ", "<a ", "</script "])(
  "htmlToText is quick on a page of %s",
  (tag) => {
    const html = tag.repeat(2_000_000 / tag.length);
    const start = performance.now();
    htmlToText(html);
    expect(performance.now() - start).toBeLessThan(2000);
  },
);

describe("searchWeb", () => {
  const fetch = vi.fn<typeof globalThis.fetch>();

  beforeEach(() => {
    fetch.mockReset();
    vi.stubGlobal("fetch", fetch);
  });

  afterEach(() => vi.unstubAllGlobals());

  test("sends the query and lists the results", async () => {
    fetch.mockResolvedValueOnce(
      Response.json({
        web: {
          results: [
            { title: "One", url: "https://one.test", description: "First" },
            { title: "Two", url: "https://two.test" },
          ],
        },
      }),
    );

    expect(await searchWeb("VAT & rates", "brave-key")).toBe(
      "One\nhttps://one.test\nFirst\n\nTwo\nhttps://two.test",
    );
    const [url, init] = fetch.mock.calls[0];
    expect(new URL(String(url)).searchParams.get("q")).toBe("VAT & rates");
    expect(new Headers(init?.headers).get("x-subscription-token")).toBe(
      "brave-key",
    );
  });

  test("says when there are no results", async () => {
    fetch.mockResolvedValueOnce(Response.json({ type: "search" }));
    expect(await searchWeb("zxqv", "brave-key")).toBe("No results");
  });

  test("reports a refusal without the key", async () => {
    fetch.mockResolvedValueOnce(new Response("brave-key", { status: 429 }));
    await expect(searchWeb("VAT", "brave-key")).rejects.toThrow(
      /^Brave Search answered 429$/,
    );
  });
});
