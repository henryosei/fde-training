import { Client, InMemoryTransport } from "@modelcontextprotocol/client";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  test,
  vi,
} from "vitest";
import { posthogApi, posthogServer } from "@/mcp/posthog";

const api = vi.fn<(path: string, body?: unknown) => Promise<unknown>>();
let client: Client;

const noon = Date.UTC(2026, 0, 31, 12) / 1000;
const row = (properties: unknown) => [
  "request_submitted",
  "visitor-1",
  noon,
  properties,
];

async function connect(server: ReturnType<typeof posthogServer>) {
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  const connected = new Client({ name: "test", version: "0.0.0" });
  await server.connect(serverSide);
  await connected.connect(clientSide);
  return connected;
}

async function call(
  name: string,
  args: Record<string, unknown> = {},
  caller = client,
) {
  const { content, isError } = await caller.callTool({ name, arguments: args });
  const [block] = content;
  if (block.type !== "text") throw new Error("Expected text");
  return { text: block.text, isError: isError ?? false };
}

/** The HogQL and the values of the only query that was sent. */
function sentQuery() {
  expect(api).toHaveBeenCalledOnce();
  const [path, body] = api.mock.calls[0];
  expect(path).toBe("query/");
  expect(body).toMatchObject({
    query: { kind: "HogQLQuery" },
    refresh: "force_blocking",
  });
  return (body as { query: { query: string; values: object } }).query;
}

beforeAll(async () => {
  client = await connect(posthogServer(api));
});

beforeEach(() => void api.mockReset().mockResolvedValue({ results: [] }));

afterAll(() => client.close());

test("the server offers 3 tools", async () => {
  const { tools } = await client.listTools();

  expect(tools.map((tool) => tool.name).sort()).toEqual([
    "check-event-fired",
    "get-event-definitions",
    "get-events",
  ]);
});

test.each([
  ["JSON text", JSON.stringify],
  ["an object", (value: unknown) => value],
])("get-events strips $ properties from %s", async (_, encode) => {
  const sent = { team: "finance", $lib: "web", $process_person_profile: false };
  api.mockResolvedValue({ results: [row(encode(sent))] });

  expect(JSON.parse((await call("get-events")).text)).toEqual({
    events: [
      {
        event: "request_submitted",
        visitor: "visitor-1",
        timestamp: "2026-01-31T12:00:00.000Z",
        properties: { team: "finance" },
      },
    ],
    truncated: false,
  });
});

test("get-events filters by name, visitor and time window", async () => {
  const event = "x' or 1=1 --";
  await call("get-events", {
    event,
    visitor: "visitor-1",
    after: "2026-01-31T12:00:00Z",
    before: "2026-01-31T15:00:00+02:00",
  });

  const { query, values } = sentQuery();
  expect(values).toEqual({
    event,
    visitor: "visitor-1",
    after: noon,
    before: noon + 60 * 60,
  });
  expect(query).not.toContain(event);
  for (const name of Object.keys(values)) expect(query).toContain(`{${name}}`);
});

test("get-events without filters covers the last 24 hours", async () => {
  await call("get-events");

  const { query, values } = sentQuery();
  const dayAgo = Date.now() / 1000 - 24 * 60 * 60;
  expect(Object.keys(values)).toEqual(["after"]);
  expect(Math.abs((values as { after: number }).after - dayAgo)).toBeLessThan(
    10,
  );
  expect(query.match(/\{\w+\}/g)).toEqual(["{after}"]);
});

test("get-events returns at most 100 and says that it cut the rest", async () => {
  api.mockResolvedValue({ results: Array(101).fill(row("{}")) });

  const { events, truncated } = JSON.parse((await call("get-events")).text);

  expect(events).toHaveLength(100);
  expect(truncated).toBe(true);
});

test("get-event-definitions lists names", async () => {
  api.mockResolvedValue({
    count: 1,
    next: null,
    results: [
      {
        id: "1",
        name: "request_submitted",
        last_seen_at: "2026-01-31T12:00:00Z",
      },
    ],
  });

  expect(JSON.parse((await call("get-event-definitions")).text)).toEqual({
    definitions: [
      { name: "request_submitted", lastSeenAt: "2026-01-31T12:00:00Z" },
    ],
    truncated: false,
  });
  expect(api).toHaveBeenCalledExactlyOnceWith("event_definitions/?limit=100");
});

test.each([
  [
    [3, noon],
    10,
    "Yes, request_submitted was captured 3 times in the last 10 minutes, most recently at 2026-01-31T12:00:00.000Z.",
  ],
  [
    [1, noon],
    1,
    "Yes, request_submitted was captured once in the last minute, most recently at 2026-01-31T12:00:00.000Z.",
  ],
  [[0, 0], 5, "No, request_submitted was not captured in the last 5 minutes."],
])(
  "check-event-fired answers %j over %i min",
  async (result, minutes, answer) => {
    api.mockResolvedValue({ results: [result] });

    expect(
      (await call("check-event-fired", { event: "request_submitted", minutes }))
        .text,
    ).toBe(answer);
    expect(sentQuery().values).toEqual({ event: "request_submitted", minutes });
  },
);

test.each([
  ["rejects", () => Promise.reject(new Error("PostHog answered 401")), "401"],
  ["answers in another shape", async () => ({ detail: "nope" }), "results"],
])(
  "a failure is an error, not a No, when PostHog %s",
  async (_, answer, message) => {
    api.mockImplementation(answer);

    const result = await call("check-event-fired", {
      event: "request_submitted",
    });

    expect(result.isError).toBe(true);
    expect(result.text).toContain(message);
  },
);

describe("over a fake fetch", () => {
  const fetch = vi.fn<typeof globalThis.fetch>();
  let caller: Client;

  beforeAll(async () => {
    caller = await connect(
      posthogServer(
        posthogApi({
          host: "https://posthog.test",
          projectId: "42",
          key: "phx_test",
        }),
      ),
    );
  });

  beforeEach(() => {
    fetch.mockReset();
    vi.stubGlobal("fetch", fetch);
  });

  afterAll(async () => {
    vi.unstubAllGlobals();
    await caller.close();
  });

  test.each([
    {
      tool: "get-events",
      args: { event: "request_submitted" },
      method: "POST",
      url: "https://posthog.test/api/projects/42/query/",
      answer: { results: [row('{"team":"finance","$lib":"web"}')] },
      returns: JSON.stringify({
        events: [
          {
            event: "request_submitted",
            visitor: "visitor-1",
            timestamp: "2026-01-31T12:00:00.000Z",
            properties: { team: "finance" },
          },
        ],
        truncated: false,
      }),
    },
    {
      tool: "get-event-definitions",
      args: {},
      method: "GET",
      url: "https://posthog.test/api/projects/42/event_definitions/?limit=100",
      answer: {
        next: "https://posthog.test/api/projects/42/event_definitions/?limit=100&offset=100",
        results: [{ name: "request_submitted", last_seen_at: null }],
      },
      returns: JSON.stringify({
        definitions: [{ name: "request_submitted", lastSeenAt: null }],
        truncated: true,
      }),
    },
    {
      tool: "check-event-fired",
      args: { event: "request_submitted" },
      method: "POST",
      url: "https://posthog.test/api/projects/42/query/",
      answer: { results: [[0, 0]] },
      returns: "No, request_submitted was not captured in the last 10 minutes.",
    },
  ])("$tool sends a $method to $url", async (expected) => {
    fetch.mockResolvedValue(Response.json(expected.answer));

    const result = await call(expected.tool, expected.args, caller);

    expect(result).toEqual({ text: expected.returns, isError: false });
    expect(fetch).toHaveBeenCalledOnce();
    const [url, init] = fetch.mock.calls[0];
    expect(String(url)).toBe(expected.url);
    expect(init?.method).toBe(expected.method);
    expect(new Headers(init?.headers).get("Authorization")).toBe(
      "Bearer phx_test",
    );
    if (expected.method === "GET") {
      expect(init?.body).toBeUndefined();
    } else {
      expect(JSON.parse(String(init?.body))).toMatchObject({
        query: {
          kind: "HogQLQuery",
          values: { event: "request_submitted" },
        },
        refresh: "force_blocking",
      });
    }
  });

  test("an error response becomes a tool error with PostHog's reason", async () => {
    fetch.mockResolvedValue(
      Response.json({ detail: "Missing scope query:read" }, { status: 403 }),
    );

    const result = await call("get-events", {}, caller);

    expect(result.isError).toBe(true);
    expect(result.text).toContain("403");
    expect(result.text).toContain("Missing scope query:read");
    expect(result.text).not.toContain("phx_test");
  });
});
