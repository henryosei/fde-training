import { readFileSync } from "node:fs";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { z } from "zod";
import { anthropic, openai, type Events } from "@/lib/providers";
import { tool } from "@/lib/tools";

// Replays whole streams from src/lib/streams, as they arrive over the network.
// The tool calls are the examples in the providers' docs:
// https://platform.claude.com/docs/en/build-with-claude/streaming
// https://developers.openai.com/api/docs/guides/function-calling#streaming
// The answers, the cut-offs and the events around OpenAI's call are written by
// hand in the same format. Replace a file with a real recording when you have
// one; keep its ids and texts in step with the tests.
const replay = (name: string) =>
  fetchMock.mockResolvedValueOnce(
    new Response(
      readFileSync(new URL(`./streams/${name}.sse`, import.meta.url)),
      { headers: { "Content-Type": "text/event-stream" } },
    ),
  );

const fetchMock = vi.fn<typeof fetch>();
const text = vi.fn<Events["text"]>();
const onTool = vi.fn<Events["tool"]>();
const events: Events = { text, tool: onTool };

const run = vi.fn(async () => "18°C and foggy");
const getWeather = tool({
  name: "get_weather",
  description: "Call this for the current weather in a place.",
  inputSchema: z.object({ location: z.string() }),
  run,
});
const question = { role: "user" as const, content: "What is the weather?" };
const completion = { messages: [question], tools: [getWeather] };

const request = (index: number) =>
  JSON.parse(String(fetchMock.mock.calls[index][1]?.body));

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("ANTHROPIC_API_KEY", "test-anthropic");
  vi.stubEnv("OPENAI_API_KEY", "test-openai");
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

test("anthropic: a tool call goes round and the model answers", async () => {
  replay("anthropic-tool-call");
  replay("anthropic-answer");

  const tokens = await anthropic().stream(completion, events);

  const input = { location: "San Francisco, CA" };
  expect(run).toHaveBeenCalledExactlyOnceWith(input);
  expect(onTool).toHaveBeenCalledExactlyOnceWith({
    name: "get_weather",
    input,
    result: "18°C and foggy",
    failed: false,
  });
  expect(fetchMock).toHaveBeenCalledTimes(2);
  expect(request(0).messages).toEqual([question]);
  expect(request(1).messages).toEqual([
    question,
    {
      role: "assistant",
      content: [
        {
          type: "text",
          text: "Okay, let's check the weather for San Francisco, CA:",
        },
        {
          type: "tool_use",
          id: "toolu_01T1x1fJ34qAmk2tNTrN7Up6",
          name: "get_weather",
          input,
        },
      ],
    },
    {
      role: "user",
      content: [
        {
          type: "tool_result",
          tool_use_id: "toolu_01T1x1fJ34qAmk2tNTrN7Up6",
          content: "18°C and foggy",
          is_error: false,
        },
      ],
    },
  ]);
  expect(text.mock.calls.flat().join("")).toBe(
    "Okay, let's check the weather for San Francisco, CA:It is 18°C and foggy.",
  );
  expect(tokens).toEqual({ input: 472 + 580, output: 89 + 12 });
});

test("openai: a tool call goes round and the model answers", async () => {
  replay("openai-tool-call");
  replay("openai-answer");

  const tokens = await openai().stream(completion, events);

  const input = { location: "Paris, France" };
  expect(run).toHaveBeenCalledExactlyOnceWith(input);
  expect(onTool).toHaveBeenCalledExactlyOnceWith({
    name: "get_weather",
    input,
    result: "18°C and foggy",
    failed: false,
  });
  expect(fetchMock).toHaveBeenCalledTimes(2);
  expect(request(0).input).toEqual([question]);
  expect(request(1).input).toEqual([
    question,
    {
      type: "function_call",
      id: "fc_1234xyz",
      call_id: "call_1234xyz",
      name: "get_weather",
      arguments: '{"location":"Paris, France"}',
      status: "completed",
    },
    {
      type: "function_call_output",
      call_id: "call_1234xyz",
      output: "18°C and foggy",
    },
  ]);
  expect(text.mock.calls.flat().join("")).toBe("It is 18°C and foggy.");
  expect(tokens).toEqual({ input: 61 + 95, output: 18 + 9 });
});

test.each([
  ["anthropic", anthropic, "max_tokens"],
  ["openai", openai, "max_output_tokens"],
])(
  "%s: a reply cut off inside a tool call runs nothing",
  async (name, provider, reason) => {
    replay(`${name}-cut-off`);

    await expect(provider().stream(completion, events)).rejects.toThrow(
      `did not finish: ${reason}`,
    );

    expect(run).not.toHaveBeenCalled();
    expect(onTool).not.toHaveBeenCalled();
    expect(fetchMock).toHaveBeenCalledOnce();
  },
);
