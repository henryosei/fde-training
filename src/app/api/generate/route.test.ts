import { compileSpecStream } from "@json-render/core";
import { simulateReadableStream } from "ai";
import { MockLanguageModelV4 } from "ai/test";
import { beforeAll, beforeEach, expect, test, vi } from "vitest";
import { POST } from "@/app/api/generate/route";
import { catalog } from "@/lib/catalog";
import { chatModel } from "@/lib/chat";
import { query } from "@/lib/db";
import { limitChat } from "@/lib/rate-limit";
import { createRequest, requestSummary } from "@/lib/requests";

// Only the model is fake.
vi.mock("@/lib/chat", { spy: true });
vi.mock("@/lib/rate-limit", { spy: true });

const patches = [
  '{"op":"add","path":"/root","value":"page"}\n',
  '{"op":"add","path":"/elements/page","value":{"type":"Page","props":{"title":"Hi"},"children":[]}}\n',
];

const spec = {
  root: "page",
  elements: {
    page: {
      type: "Page",
      props: { title: "Old title" },
      children: [],
      visible: { $state: "/open" },
    },
  },
  state: { open: true },
};

function mockModel() {
  const model = new MockLanguageModelV4({
    doStream: async () => ({
      stream: simulateReadableStream({
        chunks: [
          { type: "text-start", id: "1" },
          ...patches.map((delta) => ({
            type: "text-delta" as const,
            id: "1",
            delta,
          })),
          { type: "text-end", id: "1" },
          {
            type: "finish",
            finishReason: { unified: "stop", raw: undefined },
            usage: {
              inputTokens: {
                total: 1,
                noCache: 1,
                cacheRead: undefined,
                cacheWrite: undefined,
              },
              outputTokens: { total: 1, text: 1, reasoning: undefined },
            },
          },
        ],
      }),
    }),
  });
  vi.mocked(chatModel).mockReturnValue(model);
  return model;
}

function post(body: unknown) {
  return POST(
    new Request("http://localhost/api/generate", {
      method: "POST",
      headers: { "x-forwarded-for": "203.0.113.1, 10.0.0.1" },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );
}

const sent = (model: MockLanguageModelV4) =>
  JSON.stringify(model.doStreamCalls[0].prompt);

// Starts the database, so that no test waits for it.
beforeAll(async () => {
  await query("select 1");
});

beforeEach(async () => {
  await query("delete from rate_limits");
  await query("delete from requests");
  vi.mocked(limitChat).mockClear();
  vi.mocked(chatModel).mockReset();
});

test("POST streams 2 patches, and the instructions hold the summary", async () => {
  await createRequest({ title: 'Fix the "big" printer', team: "operations" });
  const model = mockModel();

  const response = await post({ prompt: "Show the requests" });
  const chunks: string[] = [];
  await response
    .body!.pipeThrough(new TextDecoderStream())
    .pipeTo(new WritableStream({ write: (chunk) => void chunks.push(chunk) }));

  expect(response.status).toBe(200);
  expect(response.headers.get("content-type")).toContain("text/plain");
  // One by one, not collected into a single answer.
  expect(chunks).toEqual(patches);
  const built = compileSpecStream(chunks.join(""));
  expect(built).toEqual({
    root: "page",
    elements: { page: { type: "Page", props: { title: "Hi" }, children: [] } },
  });
  expect(catalog.validate(built).success).toBe(true);

  const [system, user] = model.doStreamCalls[0].prompt;
  expect(system.role).toBe("system");
  expect(system.content).toContain(catalog.prompt());
  expect(system.content).toContain(
    "Use these numbers as they are and never invent figures.",
  );
  expect(system.content).toContain(JSON.stringify(await requestSummary()));
  expect(system.content).toContain('"total":1');
  expect(JSON.stringify(user)).toContain("Show the requests");
  expect(model.doStreamCalls[0].providerOptions).toEqual({
    openai: { store: false },
  });
  expect(limitChat).toHaveBeenCalledExactlyOnceWith("203.0.113.1");
});

test("POST gives the model the whole current spec", async () => {
  const model = mockModel();

  await (await post({ prompt: "Rename it", currentSpec: spec })).text();

  expect(sent(model)).toContain("Old title");
  expect(sent(model)).toContain("/open");
});

test("POST starts anew from the empty spec that useUIStream sends", async () => {
  const first = mockModel();
  await (await post({ prompt: "Say hi" })).text();
  const second = mockModel();
  const response = await post({
    prompt: "Say hi",
    currentSpec: { root: "", elements: {} },
  });
  await response.text();

  expect(response.status).toBe(200);
  expect(sent(second)).toBe(sent(first));
});

test("POST breaks the stream off, without details, when the model fails", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  vi.mocked(chatModel).mockReturnValue(
    new MockLanguageModelV4({
      doStream: async () => {
        throw new Error("Bad key sk-secret");
      },
    }),
  );

  const response = await post({ prompt: "Say hi" });

  await expect(response.text()).rejects.toThrow(/^The model failed$/);
  expect(log).toHaveBeenCalled();
  log.mockRestore();
});

test.each([
  ["malformed JSON", "{", []],
  ["no prompt", {}, ["prompt"]],
  ["a blank prompt", { prompt: "  " }, ["prompt"]],
  ["a long prompt", { prompt: "x".repeat(4001) }, ["prompt"]],
  [
    "a spec without a root",
    { prompt: "Hi", currentSpec: { elements: {} } },
    ["currentSpec", "root"],
  ],
  [
    "a spec whose elements are a list",
    { prompt: "Hi", currentSpec: { root: "a", elements: [] } },
    ["currentSpec", "elements"],
  ],
  [
    "an element without a type",
    {
      prompt: "Hi",
      currentSpec: { root: "a", elements: { a: { props: {} } } },
    },
    ["currentSpec", "elements", "a", "type"],
  ],
  [
    "a state that is not an object",
    { prompt: "Hi", currentSpec: { ...spec, state: "open" } },
    ["currentSpec", "state"],
  ],
])("POST rejects %s with 400", async (_, body, path) => {
  const response = await post(body);

  expect(response.status).toBe(400);
  expect(await response.json()).toMatchObject({
    error: "Invalid request",
    issues: [{ path }],
  });
  expect(limitChat).not.toHaveBeenCalled();
  expect(chatModel).not.toHaveBeenCalled();
});

test("POST answers 413 to a body that is too large", async () => {
  const response = await post({ prompt: "x".repeat(200_000) });

  expect(response.status).toBe(413);
  expect(limitChat).not.toHaveBeenCalled();
});

test("POST answers 429 with the time to wait", async () => {
  vi.mocked(limitChat).mockResolvedValueOnce(61);

  const response = await post({ prompt: "Say hi" });

  expect(response.status).toBe(429);
  expect(response.headers.get("retry-after")).toBe("61");
  expect(await response.json()).toMatchObject({
    message: "Too many requests. Try again in 2 minutes.",
  });
  expect(chatModel).not.toHaveBeenCalled();
});
