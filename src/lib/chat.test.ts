import { asSchema, generateText } from "ai";
import { MockLanguageModelV4 } from "ai/test";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { chatModel, chatTools } from "@/lib/chat";
import { anthropic, openai } from "@/lib/providers";
import { toolbox } from "@/lib/toolbox";
import { inputJsonSchema } from "@/lib/tools";

beforeEach(() => {
  vi.stubEnv("ANTHROPIC_API_KEY", "test-anthropic");
  vi.stubEnv("OPENAI_API_KEY", "test-openai");
  vi.stubEnv("CHAT_PROVIDER", "");
  vi.stubEnv("CHAT_MODEL", "");
});

afterEach(() => {
  vi.unstubAllEnvs();
});

test("uses Anthropic's default model when nothing is set", () => {
  expect(chatModel()).toMatchObject({
    provider: expect.stringMatching(/^anthropic/),
    modelId: anthropic().models[0].id,
  });
});

test("uses OpenAI's default model, without an Anthropic key", () => {
  vi.stubEnv("CHAT_PROVIDER", "openai");
  vi.stubEnv("ANTHROPIC_API_KEY", "");
  expect(chatModel()).toMatchObject({
    provider: expect.stringMatching(/^openai/),
    modelId: openai().models[0].id,
  });
});

test.each(["anthropic", "openai"])("CHAT_MODEL overrides %s", (provider) => {
  vi.stubEnv("CHAT_PROVIDER", provider);
  vi.stubEnv("CHAT_MODEL", "some-model");
  expect(chatModel()).toMatchObject({
    provider: expect.stringMatching(new RegExp(`^${provider}`)),
    modelId: "some-model",
  });
});

test("names the variable that is wrong or missing", () => {
  vi.stubEnv("ANTHROPIC_API_KEY", "");
  expect(() => chatModel()).toThrow("ANTHROPIC_API_KEY is not set");
  vi.stubEnv("CHAT_PROVIDER", "gemini");
  expect(() => chatModel()).toThrow("CHAT_PROVIDER");
});

test("offers every tool in the toolbox, as the terminal does", async () => {
  const tools = chatTools();

  expect(Object.keys(tools)).toEqual(toolbox().map(({ name }) => name));
  for (const definition of toolbox()) {
    const { description, inputSchema } = tools[definition.name];
    expect(description).toBe(definition.description);
    const { properties, required } = inputJsonSchema(definition);
    expect(await asSchema(inputSchema).jsonSchema).toMatchObject({
      properties,
      required,
    });
  }
});

/** What the SDK makes of one call to the calculator. */
async function calculate(input: unknown) {
  const { content } = await generateText({
    model: new MockLanguageModelV4({
      doGenerate: {
        content: [
          {
            type: "tool-call",
            toolCallId: "call-1",
            toolName: "calculator",
            input: JSON.stringify(input),
          },
        ],
        finishReason: { unified: "tool-calls", raw: undefined },
        usage: {
          inputTokens: {
            total: 1,
            noCache: 1,
            cacheRead: undefined,
            cacheWrite: undefined,
          },
          outputTokens: { total: 1, text: 1, reasoning: undefined },
        },
        warnings: [],
      },
    }),
    tools: chatTools(),
    prompt: "Hi",
  });
  return content.at(-1);
}

test("the SDK runs a tool, and reports invalid input and failures", async () => {
  expect(await calculate({ expression: "(120 + 80) * 0.15" })).toMatchObject({
    type: "tool-result",
    output: "30",
  });
  expect(await calculate({})).toMatchObject({ type: "tool-error" });
  expect(await calculate({ expression: "1 +" })).toMatchObject({
    type: "tool-error",
  });
});
