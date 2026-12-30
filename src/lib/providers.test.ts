import type Anthropic from "@anthropic-ai/sdk";
import type OpenAI from "openai";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { z } from "zod";
import {
  anthropic,
  openai,
  type Completion,
  type Events,
} from "@/lib/providers";
import { tool } from "@/lib/tools";

const fetchMock = vi.fn<typeof fetch>();
const messages: Completion["messages"] = [
  { role: "user", content: "Hi" },
  { role: "assistant", content: "Hello" },
  { role: "user", content: "Where is the café?" },
];

const listen = () => ({
  text: vi.fn<Events["text"]>(),
  tool: vi.fn<Events["tool"]>(),
});

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("ANTHROPIC_API_KEY", "test-anthropic");
  vi.stubEnv("OPENAI_API_KEY", "test-openai");
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

type ClaudeEvent = Anthropic.RawMessageStreamEvent;
type GptEvent = OpenAI.Responses.ResponseStreamEvent;

const encode = (events: (ClaudeEvent | GptEvent)[]) =>
  new TextEncoder().encode(
    events
      .map(
        (event) => `event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`,
      )
      .join(""),
  );

const eventStream = (body: ReadableStream) =>
  new Response(body, { headers: { "Content-Type": "text/event-stream" } });

/**
 * Answers the next request with these events. They arrive 7 bytes at a time,
 * because a network splits events, and even characters, anywhere.
 */
function answer(events: (ClaudeEvent | GptEvent)[]) {
  const bytes = encode(events);
  fetchMock.mockResolvedValueOnce(
    eventStream(
      new ReadableStream({
        start(controller) {
          for (let i = 0; i < bytes.length; i += 7) {
            controller.enqueue(bytes.slice(i, i + 7));
          }
          controller.close();
        },
      }),
    ),
  );
}

function sent() {
  expect(fetchMock).toHaveBeenCalledOnce();
  const [url, init] = fetchMock.mock.calls[0];
  return {
    url: String(url),
    headers: new Headers(init?.headers),
    body: JSON.parse(String(init?.body)),
  };
}

const pieces = ["The ", "café ", "is ", "the ", "café."];

// The first event counts other tokens than the last, so a test can tell which
// one the usage came from.
const claude = (stop_reason: Anthropic.StopReason): ClaudeEvent[] => [
  {
    type: "message_start",
    message: {
      id: "msg_1",
      type: "message",
      role: "assistant",
      model: "claude-opus-5-6",
      content: [],
      container: null,
      diagnostics: null,
      stop_details: null,
      stop_reason: null,
      stop_sequence: null,
      usage: {
        cache_creation: null,
        cache_creation_input_tokens: null,
        cache_read_input_tokens: null,
        inference_geo: null,
        input_tokens: 5,
        output_tokens: 1,
        output_tokens_details: null,
        server_tool_use: null,
        service_tier: "standard",
        speed: null,
      },
    },
  },
  {
    type: "content_block_start",
    index: 0,
    content_block: { type: "thinking", thinking: "", signature: "" },
  },
  {
    type: "content_block_delta",
    index: 0,
    delta: { type: "signature_delta", signature: "signed" },
  },
  { type: "content_block_stop", index: 0 },
  {
    type: "content_block_start",
    index: 1,
    content_block: { type: "text", text: "", citations: null },
  },
  ...pieces.map((text): ClaudeEvent => ({
    type: "content_block_delta",
    index: 1,
    delta: { type: "text_delta", text },
  })),
  { type: "content_block_stop", index: 1 },
  {
    type: "message_delta",
    delta: {
      container: null,
      stop_details: null,
      stop_reason,
      stop_sequence: null,
    },
    usage: {
      cache_creation_input_tokens: null,
      cache_read_input_tokens: null,
      input_tokens: 12,
      output_tokens: 34,
      output_tokens_details: null,
      server_tool_use: null,
    },
  },
  { type: "message_stop" },
];

const gptResponse = (
  changes: Partial<OpenAI.Responses.Response>,
): OpenAI.Responses.Response => ({
  id: "resp_1",
  object: "response",
  created_at: 0,
  model: "gpt-6.3-astra",
  access_programs: null,
  error: null,
  incomplete_details: null,
  instructions: null,
  metadata: null,
  output: [],
  output_text: "",
  parallel_tool_calls: true,
  temperature: null,
  tool_choice: "auto",
  tools: [],
  top_p: null,
  ...changes,
});

const gptUsage = (
  input_tokens: number,
  output_tokens: number,
): OpenAI.Responses.ResponseUsage => ({
  input_tokens,
  input_tokens_details: { cached_tokens: 0, cache_write_tokens: 0 },
  output_tokens,
  output_tokens_details: { reasoning_tokens: 0 },
  total_tokens: input_tokens + output_tokens,
});

const gptStart: GptEvent[] = [
  {
    type: "response.created",
    sequence_number: 0,
    response: gptResponse({ status: "in_progress", usage: gptUsage(5, 1) }),
  },
  ...pieces.map((delta, index): GptEvent => ({
    type: "response.output_text.delta",
    sequence_number: index + 1,
    item_id: "item_1",
    output_index: 0,
    content_index: 0,
    logprobs: [],
    delta,
  })),
];

const gptEnd = (
  status: "completed" | "incomplete" | "failed",
  changes: Partial<OpenAI.Responses.Response> = {},
): GptEvent => ({
  type: `response.${status}`,
  sequence_number: 9,
  response: gptResponse({ status, usage: gptUsage(12, 34), ...changes }),
});

const gptRefusal: GptEvent = {
  type: "response.refusal.done",
  sequence_number: 8,
  item_id: "item_1",
  output_index: 0,
  content_index: 0,
  refusal: "No",
};

test("every model has an id of its own and a price", () => {
  const models = [anthropic(), openai()].flatMap(({ models }) => [...models]);
  expect(new Set(models.map(({ id }) => id)).size).toBe(models.length);
  for (const { price } of models) {
    expect(price.input).toBeGreaterThan(0);
    expect(price.output).toBeGreaterThan(price.input);
  }
});

describe("anthropic", () => {
  test("streams text from the default model and resolves with tokens", async () => {
    answer(claude("end_turn"));
    const on = listen();
    const tokens = await anthropic().stream(
      { system: "Be brief", messages },
      on,
    );

    expect(tokens).toEqual({ input: 12, output: 34 });
    expect(on.text.mock.calls.flat()).toEqual(pieces);
    const { url, headers, body } = sent();
    expect(url).toBe("https://api.anthropic.com/v1/messages");
    expect(headers.get("authorization")).toBe("Bearer test-anthropic");
    expect(body).toEqual({
      model: "claude-opus-5-6",
      max_tokens: 64_000,
      system: "Be brief",
      messages,
      stream: true,
    });
  });

  test("uses the model it is given", async () => {
    answer(claude("end_turn"));
    await anthropic().stream({ model: "claude-haiku-5-5", messages }, listen());
    expect(sent().body.model).toBe("claude-haiku-5-5");
  });

  test.each(["refusal", "max_tokens"] as const)(
    "rejects on %s",
    async (reason) => {
      answer(claude(reason));
      await expect(anthropic().stream({ messages }, listen())).rejects.toThrow(
        `did not finish: ${reason}`,
      );
    },
  );

  test("names the missing key", () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    expect(anthropic).toThrow("ANTHROPIC_API_KEY is not set");
  });
});

describe("openai", () => {
  test("streams text from the default model and resolves with tokens", async () => {
    answer([...gptStart, gptEnd("completed")]);
    const on = listen();
    const tokens = await openai().stream({ system: "Be brief", messages }, on);

    expect(tokens).toEqual({ input: 12, output: 34 });
    expect(on.text.mock.calls.flat()).toEqual(pieces);
    const { url, headers, body } = sent();
    expect(url).toBe("https://api.openai.com/v1/responses");
    expect(headers.get("authorization")).toBe("Bearer test-openai");
    expect(body).toEqual({
      model: "gpt-6.3-astra",
      instructions: "Be brief",
      input: messages,
      stream: true,
      store: false,
    });
  });

  test("uses the model it is given", async () => {
    answer([...gptStart, gptEnd("completed")]);
    await openai().stream({ model: "gpt-6-luna", messages }, listen());
    expect(sent().body.model).toBe("gpt-6-luna");
  });

  test.each([
    [
      "max_output_tokens",
      [
        gptEnd("incomplete", {
          incomplete_details: { reason: "max_output_tokens" },
        }),
      ],
    ],
    [
      "Overloaded",
      [
        gptEnd("failed", {
          error: { code: "server_error", message: "Overloaded" },
        }),
      ],
    ],
    ["refusal", [gptRefusal, gptEnd("completed")]],
    ["the stream ended early", []],
  ])("rejects on %s", async (reason, end) => {
    answer([...gptStart, ...end]);
    await expect(openai().stream({ messages }, listen())).rejects.toThrow(
      `did not finish: ${reason}`,
    );
  });

  test("names the missing key", () => {
    vi.stubEnv("OPENAI_API_KEY", "");
    expect(openai).toThrow("OPENAI_API_KEY is not set");
  });
});

describe.each([
  ["anthropic", anthropic, claude("end_turn")],
  ["openai", openai, [...gptStart, gptEnd("completed")]],
])("%s retries", (_name, provider, events) => {
  const fail = (status: number) =>
    fetchMock.mockResolvedValueOnce(
      new Response("{}", { status, headers: { "retry-after-ms": "1" } }),
    );

  test("a rate limit and server errors, three times", async () => {
    [429, 500, 503].forEach(fail);
    answer(events);
    const on = listen();
    await provider().stream({ messages }, on);
    expect(on.text.mock.calls.flat()).toEqual(pieces);
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  test("then gives up", async () => {
    [429, 429, 429, 429].forEach(fail);
    await expect(
      provider().stream({ messages }, listen()),
    ).rejects.toMatchObject({ status: 429 });
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  test("but not a bad request", async () => {
    fail(400);
    await expect(
      provider().stream({ messages }, listen()),
    ).rejects.toMatchObject({ status: 400 });
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  test("but not an answer that has started", async () => {
    let started = false;
    const body = new ReadableStream({
      pull(controller) {
        if (started) return controller.error(new TypeError("terminated"));
        started = true;
        controller.enqueue(encode(events.slice(0, -1)));
      },
    });
    fetchMock.mockResolvedValue(eventStream(body));
    await expect(provider().stream({ messages }, listen())).rejects.toThrow();
    expect(fetchMock).toHaveBeenCalledOnce();
  });
});

type Sent = { id: string; name: string; json: string };

/** A round in which Claude calls tools. */
const claudeCalls = (sent: Sent[]): ClaudeEvent[] => {
  const events = claude("tool_use");
  const blocks = sent.flatMap(({ id, name, json }, i): ClaudeEvent[] => [
    {
      type: "content_block_start",
      index: i + 2,
      content_block: {
        type: "tool_use",
        id,
        name,
        input: {},
        caller: { type: "direct" },
      },
    },
    {
      type: "content_block_delta",
      index: i + 2,
      delta: { type: "input_json_delta", partial_json: json },
    },
    { type: "content_block_stop", index: i + 2 },
  ]);
  return [...events.slice(0, -2), ...blocks, ...events.slice(-2)];
};

const gptReasoning = {
  type: "reasoning" as const,
  id: "rs_1",
  summary: [],
  encrypted_content: "sealed",
};

const gptCalls = (sent: Sent[]): GptEvent[] => [
  ...gptStart,
  gptEnd("completed", {
    output: [
      gptReasoning,
      ...sent.map(({ id, name, json }) => ({
        type: "function_call" as const,
        call_id: id,
        name,
        arguments: json,
      })),
    ],
  }),
];

const run = vi.fn(async ({ a, b }: { a: number; b: number }) => String(a + b));
const add = tool({
  name: "add",
  description: "Add two numbers.",
  inputSchema: z.object({ a: z.number(), b: z.number().default(1) }),
  run,
});
const bodies = () =>
  fetchMock.mock.calls.map(([, init]) => JSON.parse(String(init?.body)));

describe.each([
  {
    name: "anthropic",
    provider: anthropic,
    calls: claudeCalls,
    end: claude("end_turn"),
    results: (body: { messages: { content: unknown }[] }) =>
      body.messages.at(-1)?.content,
    result: (id: string, content: string, is_error: boolean) => ({
      type: "tool_result",
      tool_use_id: id,
      content,
      is_error,
    }),
  },
  {
    name: "openai",
    provider: openai,
    calls: gptCalls,
    end: [...gptStart, gptEnd("completed")],
    results: (body: { input: unknown[] }) => body.input.slice(-2),
    result: (id: string, output: string) => ({
      type: "function_call_output",
      call_id: id,
      output,
    }),
  },
])("$name tools", ({ provider, calls, end, results, result }) => {
  beforeEach(() => {
    run.mockClear();
  });

  test("run, and their results go back until the model answers", async () => {
    answer(
      calls([
        { id: "call_1", name: "add", json: '{"a":2,"b":3}' },
        { id: "call_2", name: "subtract", json: "{}" },
      ]),
    );
    answer(end);
    const on = listen();

    const tokens = await provider().stream({ messages, tools: [add] }, on);

    const unknown = 'There is no tool named "subtract". Tools: add';
    expect(tokens).toEqual({ input: 24, output: 68 });
    expect(on.text.mock.calls.flat()).toEqual([...pieces, ...pieces]);
    expect(on.tool.mock.calls.flat()).toHaveLength(2);
    expect(on.tool.mock.calls.flat()).toEqual(
      expect.arrayContaining([
        { name: "add", input: { a: 2, b: 3 }, result: "5", failed: false },
        { name: "subtract", input: {}, result: unknown, failed: true },
      ]),
    );
    const [first, second] = bodies();
    expect(second.tools).toEqual(first.tools);
    expect(results(second)).toEqual([
      result("call_1", "5", false),
      result("call_2", unknown, true),
    ]);
  });

  test("stop after 8 rounds", async () => {
    for (let i = 0; i < 9; i++) {
      answer(calls([{ id: `call_${i}`, name: "add", json: '{"a":1}' }]));
    }

    await expect(
      provider().stream({ messages, tools: [add] }, listen()),
    ).rejects.toThrow("did not finish in 8 rounds");

    expect(fetchMock).toHaveBeenCalledTimes(8);
    expect(run).toHaveBeenCalledTimes(7);
  });
});

const addSchema = {
  type: "object",
  properties: { a: { type: "number" }, b: { type: "number", default: 1 } },
  required: ["a"],
};

test("anthropic gets the tools and its own reply back", async () => {
  answer(claudeCalls([{ id: "call_1", name: "add", json: '{"a":2}' }]));
  answer(claude("end_turn"));
  await anthropic().stream({ messages, tools: [add] }, listen());

  const [first, second] = bodies();
  expect(first.tools).toMatchObject([
    { name: "add", description: "Add two numbers.", input_schema: addSchema },
  ]);
  expect(second.messages.slice(0, -2)).toEqual(messages);
  expect(second.messages.at(-2)).toMatchObject({
    role: "assistant",
    content: [
      { type: "thinking", signature: "signed" },
      { type: "text", text: pieces.join("") },
      { type: "tool_use", id: "call_1", name: "add", input: { a: 2 } },
    ],
  });
});

test("openai gets the tools and its own output back", async () => {
  answer(gptCalls([{ id: "call_1", name: "add", json: '{"a":2}' }]));
  answer([...gptStart, gptEnd("completed")]);
  await openai().stream({ messages, tools: [add] }, listen());

  const [first, second] = bodies();
  expect(first.tools).toMatchObject([
    { type: "function", name: "add", strict: false, parameters: addSchema },
  ]);
  expect(second.input.slice(0, -1)).toEqual([
    ...messages,
    gptReasoning,
    {
      type: "function_call",
      call_id: "call_1",
      name: "add",
      arguments: '{"a":2}',
    },
  ]);
});
