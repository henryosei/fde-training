import { createAnthropic } from "@ai-sdk/anthropic";
import { createOpenAI } from "@ai-sdk/openai";
import { tool, type LanguageModel, type ToolSet } from "ai";
import { config } from "@/lib/config";
import { anthropic, openai } from "@/lib/providers";
import { toolbox } from "@/lib/toolbox";

/**
 * The model that answers in the chat: CHAT_MODEL, or else the default of the
 * provider in CHAT_PROVIDER. The id is not checked here, so a model of another
 * provider fails on the first request.
 */
export function chatModel(): LanguageModel {
  if (config.chatProvider === "openai") {
    const adapter = createOpenAI({ apiKey: config.openaiApiKey });
    return adapter(config.chatModel ?? openai().models[0].id);
  }
  const adapter = createAnthropic({ apiKey: config.anthropicApiKey });
  return adapter(config.chatModel ?? anthropic().models[0].id);
}

/**
 * The toolbox, for the AI SDK. The SDK parses what the model sent with
 * inputSchema before it calls execute, and reports an error that run throws to
 * the model, so runTool is not needed here.
 */
export function chatTools(): ToolSet {
  return Object.fromEntries(
    toolbox().map((definition) => [
      definition.name,
      tool({
        description: definition.description,
        inputSchema: definition.inputSchema,
        execute: (input) => definition.run(input),
      }),
    ]),
  );
}
