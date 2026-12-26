import { unstable_doesMiddlewareMatch as doesProxyMatch } from "next/experimental/testing/server";
import { NextRequest } from "next/server";
import { afterEach, expect, test, vi } from "vitest";
import { config, proxy } from "@/proxy";

function visit(path = "/requests/1", headers?: HeadersInit) {
  return proxy(new NextRequest(new URL(path, "http://localhost"), { headers }));
}

afterEach(() => {
  vi.unstubAllGlobals();
});

test("an id the API does not know gets a 404", async () => {
  const fetch = vi.fn(async () => new Response(null, { status: 404 }));
  vi.stubGlobal("fetch", fetch);

  const response = await visit();

  expect(response.status).toBe(404);
  expect(response.cookies.has("visitor")).toBe(true);
  expect(fetch).toHaveBeenCalledWith(
    new URL("http://localhost/api/requests/1"),
    { method: "HEAD" },
  );
});

test.each([
  ["knows the id", async () => new Response(null, { status: 200 })],
  ["fails", async () => new Response(null, { status: 500 })],
  ["is unreachable", async () => Promise.reject(new TypeError("fetch failed"))],
])("the page is served when the API %s", async (_, fetch) => {
  vi.stubGlobal("fetch", fetch);

  expect((await visit()).headers.get("x-middleware-next")).toBe("1");
});

test.each(["/", "/requests", "/requests/new", "/admin/settings"])(
  "%s is served without asking the API",
  async (path) => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);

    expect((await visit(path)).headers.get("x-middleware-next")).toBe("1");
    expect(fetch).not.toHaveBeenCalled();
  },
);

test("each new visitor gets a cookie with their own UUID", async () => {
  const first = (await visit("/")).cookies.get("visitor");
  const second = (await visit("/")).cookies.get("visitor");

  expect(first).toMatchObject({
    value: expect.stringMatching(/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/),
    httpOnly: true,
    sameSite: "lax",
    secure: false,
  });
  expect(second?.value).not.toBe(first?.value);
});

test("the cookie is secure over HTTPS", async () => {
  const response = await visit("https://workbot.example/");

  expect(response.cookies.get("visitor")?.secure).toBe(true);
});

test("a returning visitor keeps their cookie", async () => {
  const response = await visit("/", { cookie: "visitor=known" });

  expect(response.headers.has("set-cookie")).toBe(false);
});

test.each([
  ["/", true],
  ["/requests/1", true],
  ["/apiary", true],
  ["/api", false],
  ["/api/health", false],
  ["/_next/static/chunk.js", false],
  ["/_next/image", false],
  ["/favicon.ico", false],
])("the matcher on %s is %s", (url, expected) => {
  expect(doesProxyMatch({ config, nextConfig: {}, url })).toBe(expected);
});
