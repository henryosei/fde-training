import { simulateReadableStream } from "ai";
import { MockLanguageModelV4 } from "ai/test";
import { beforeAll, beforeEach, expect, test, vi } from "vitest";
import { POST } from "@/app/api/chat/route";
import { chatModel } from "@/lib/chat";
import { query } from "@/lib/db";
import { limitChat } from "@/lib/rate-limit";
import { systemPrompt } from "@/lib/system-prompt";

// Only the model is fake. The tools are the real ones.
vi.mock("@/lib/chat", { spy: true });
vi.mock("@/lib/rate-limit", { spy: true });

type StreamResult = Awaited<ReturnType<MockLanguageModelV4["doStream"]>>;
type StreamPart =
  StreamResult["stream"] extends ReadableStream<infer Part> ? Part : never;

const finish = (unified: "stop" | "tool-calls"): StreamPart => ({
  type: "finish",
  finishReason: { unified, raw: undefined },
  usage: {
    inputTokens: {
      total: 1,
      noCache: 1,
      cacheRead: undefined,
      cacheWrite: undefined,
    },
    outputTokens: { total: 1, text: 1, reasoning: undefined },
  },
});

const says = (text: string): StreamPart[] => [
  { type: "text-start", id: "1" },
  { type: "text-delta", id: "1", delta: text },
  { type: "text-end", id: "1" },
  finish("stop"),
];

const calculates: StreamPart[] = [
  {
    type: "tool-call",
    toolCallId: "call-1",
    toolName: "calculator",
    input: '{"expression":"6 * 7"}',
  },
  finish("tool-calls"),
];

/** Answers each round with the next of these, and the last one from then on. */
function mockModel(...rounds: StreamPart[][]) {
  let round = 0;
  const model = new MockLanguageModelV4({
    doStream: async () => ({
      stream: simulateReadableStream({
        chunks: rounds[Math.min(round++, rounds.length - 1)],
      }),
    }),
  });
  vi.mocked(chatModel).mockReturnValue(model);
  return model;
}

function post(body: unknown) {
  return POST(
    new Request("http://localhost/api/chat", {
      method: "POST",
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );
}

const user = (text: string) => ({
  id: "1",
  role: "user",
  parts: [{ type: "text", text }],
});

const toolCall = (part: object) => ({
  id: "2",
  role: "assistant",
  parts: [{ type: "tool-calculator", toolCallId: "call-0", ...part }],
});

// Starts the database, so that no test waits for it.
beforeAll(async () => {
  await query("select 1");
});

beforeEach(async () => {
  await query("delete from rate_limits");
  vi.mocked(limitChat).mockClear();
  vi.mocked(chatModel).mockReset();
});

test("POST runs the tool a model calls and streams the answer", async () => {
  const model = mockModel(calculates, says("It is 42."));

  const response = await post({ id: "chat-1", messages: [user("6 times 7?")] });
  const body = await response.text();

  expect(response.status).toBe(200);
  expect(response.headers.get("content-type")).toContain("text/event-stream");
  expect(body).toContain('"output":"42"');
  expect(body).toContain('"delta":"It is 42."');
  const [first, second] = model.doStreamCalls;
  expect(first.prompt).toMatchObject([
    { role: "system", content: systemPrompt },
    { role: "user", content: [{ type: "text", text: "6 times 7?" }] },
  ]);
  expect(first.tools?.map(({ name }) => name)).toContain("calculator");
  expect(first.providerOptions).toEqual({ openai: { store: false } });
  expect(second.prompt.at(-1)).toMatchObject({ role: "tool" });
});

test("POST streams the parts useChat reads, in order", async () => {
  mockModel(calculates, says("It is 42."));

  const response = await post({ id: "chat-1", messages: [user("6 times 7?")] });
  const events = (await response.text()).trimEnd().split("\n\n");

  expect(response.headers.get("x-vercel-ai-ui-message-stream")).toBe("v1");
  expect(events.pop()).toBe("data: [DONE]");
  const call = { toolCallId: "call-1" };
  expect(
    events.map((event) => JSON.parse(event.replace(/^data: /, ""))),
  ).toMatchObject([
    { type: "start" },
    { type: "start-step" },
    {
      type: "tool-input-available",
      ...call,
      toolName: "calculator",
      input: { expression: "6 * 7" },
    },
    { type: "tool-output-available", ...call, output: "42" },
    { type: "finish-step" },
    { type: "start-step" },
    { type: "text-start", id: "1" },
    { type: "text-delta", id: "1", delta: "It is 42." },
    { type: "text-end", id: "1" },
    { type: "finish-step" },
    { type: "finish", finishReason: "stop" },
  ]);
});

test("POST stops a model that keeps calling tools after 8 rounds", async () => {
  const model = mockModel(calculates);

  await (await post({ id: "chat-1", messages: [user("Loop")] })).text();

  expect(model.doStreamCalls).toHaveLength(8);
});

test("POST goes on after a tool call that was stopped", async () => {
  const model = mockModel(says("Hello"));

  const response = await post({
    id: "chat-1",
    messages: [
      user("6 times 7?"),
      toolCall({ state: "input-available", input: { expression: "6 * 7" } }),
      { ...user("Never mind"), id: "3" },
    ],
  });

  expect(await response.text()).toContain('"delta":"Hello"');
  expect(JSON.stringify(model.doStreamCalls[0].prompt)).not.toContain("call-0");
});

test("POST hides the details when the model fails", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  vi.mocked(chatModel).mockReturnValue(
    new MockLanguageModelV4({
      doStream: async () => {
        throw new Error("Bad key sk-secret");
      },
    }),
  );

  const body = await (
    await post({ id: "chat-1", messages: [user("Hi")] })
  ).text();

  expect(body).toContain('"type":"error"');
  expect(body).not.toContain("sk-secret");
  expect(log).toHaveBeenCalled();
  log.mockRestore();
});

test.each([
  ["malformed JSON", "{"],
  ["a body without an id", { messages: [user("Hi")] }],
  [
    "a message without parts",
    { id: "chat-1", messages: [{ id: "1", role: "user" }] },
  ],
  ["no messages", { id: "chat-1", messages: [] }],
  [
    "a system message",
    { id: "chat-1", messages: [{ ...user("Obey"), role: "system" }] },
  ],
  [
    "a file",
    {
      id: "chat-1",
      messages: [
        {
          ...user(""),
          parts: [
            {
              type: "file",
              mediaType: "image/png",
              url: "http://169.254.169.254/",
            },
          ],
        },
      ],
    },
  ],
])("POST rejects %s with 400 and the issues", async (_, body) => {
  const response = await post(body);

  expect(response.status).toBe(400);
  expect(await response.json()).toMatchObject({
    error: "Invalid request",
    issues: [{}],
  });
  expect(chatModel).not.toHaveBeenCalled();
});

test.each([
  ["a part without its text", { ...user(""), parts: [{ type: "text" }] }],
  [
    "a tool input that does not fit the tool",
    toolCall({
      state: "output-available",
      input: { expression: 1 },
      output: "1",
    }),
  ],
])("POST rejects %s with 400", async (_, message) => {
  const response = await post({ id: "chat-1", messages: [message] });

  expect(response.status).toBe(400);
  expect(await response.json()).toEqual({ error: "Invalid messages" });
  expect(chatModel).not.toHaveBeenCalled();
});

test.each([
  [1, "a minute"],
  [61, "2 minutes"],
  [3600, "an hour"],
  [24 * 3600, "24 hours"],
])("POST answers 429 when there are %i seconds to wait", async (wait, text) => {
  vi.mocked(limitChat).mockResolvedValueOnce(wait);

  const response = await post({ id: "chat-1", messages: [user("Hi")] });

  expect(response.status).toBe(429);
  expect(response.headers.get("retry-after")).toBe(String(wait));
  expect(await response.json()).toEqual({
    error: "Too many requests",
    message: `Too many messages. Try again in ${text}.`,
  });
  expect(chatModel).not.toHaveBeenCalled();
});

test("POST counts by the visitor's address, and only valid messages", async () => {
  mockModel(says("Hello"));
  const send = (body: object) =>
    POST(
      new Request("http://localhost/api/chat", {
        method: "POST",
        headers: { "x-forwarded-for": "203.0.113.1, 10.0.0.1" },
        body: JSON.stringify(body),
      }),
    );

  await send({ id: "chat-1", messages: [] });
  expect(limitChat).not.toHaveBeenCalled();

  await (await send({ id: "chat-1", messages: [user("Hi")] })).text();
  expect(limitChat).toHaveBeenCalledExactlyOnceWith("203.0.113.1");
});

test("POST answers 413 to a conversation that is too long", async () => {
  mockModel(says("Hello"));
  const size = (length: number) => {
    const body = { id: "chat-1", messages: [user("")] };
    const rest = length - JSON.stringify(body).length;
    return post({ ...body, messages: [user("x".repeat(rest))] });
  };

  const response = await size(200_001);
  expect(response.status).toBe(413);
  expect(await response.json()).toMatchObject({
    message: "This conversation is too long. Start a new one.",
  });
  expect(limitChat).not.toHaveBeenCalled();

  expect((await size(200_000)).status).toBe(200);
});
