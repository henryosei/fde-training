import Anthropic from "@anthropic-ai/sdk";
import OpenAI from "openai";
import { config } from "@/lib/config";

export type Model = {
  id: string;
  /** US dollars per million tokens. */
  price: { input: number; output: number };
};

export type Completion = {
  /** The id of one of the provider's models. Defaults to the first. */
  model?: string;
  system?: string;
  messages: { role: "user" | "assistant"; content: string }[];
};

/** Output includes the tokens a model spends on thinking, which are billed. */
export type Tokens = { input: number; output: number };

export type Provider = {
  name: string;
  /** The first one is the default. */
  models: readonly [Model, ...Model[]];
  /**
   * Calls onText with each piece of the answer as it arrives. Rejects if the
   * answer is refused or cut short, even when some text has already arrived.
   */
  stream(
    completion: Completion,
    onText: (text: string) => void,
  ): Promise<Tokens>;
};

// Standard prices, read on 2026-12-26 from
// https://platform.claude.com/docs/en/about-claude/pricing and
// https://developers.openai.com/api/docs/pricing
// ponytail: one price per direction, so a cost is an estimate. Prompts over
// 100,000 tokens (Haiku) or 272,000 (OpenAI) cost more, and OpenAI prices cached
// input differently. Add those rates if costs must match the bill.

// Each SDK retries a rate limit, a server error or a lost connection, waiting
// longer each time. Once the answer has started, nothing is retried.
const maxRetries = 3;

export function anthropic(): Provider {
  const client = new Anthropic({ apiKey: config.anthropicApiKey, maxRetries });
  const models: Provider["models"] = [
    { id: "claude-opus-5-6", price: { input: 4, output: 20 } },
    { id: "claude-sonnet-5-6", price: { input: 2, output: 10 } },
    { id: "claude-haiku-5-5", price: { input: 0.1, output: 0.5 } },
  ];
  return {
    name: "Anthropic",
    models,
    async stream({ model = models[0].id, system, messages }, onText) {
      const stream = client.messages.stream({
        model,
        system,
        messages,
        max_tokens: 64_000,
      });
      for await (const event of stream) {
        if (
          event.type === "content_block_delta" &&
          event.delta.type === "text_delta"
        ) {
          onText(event.delta.text);
        }
      }
      const { stop_reason, usage } = await stream.finalMessage();
      if (stop_reason !== "end_turn") {
        throw new Error(`${model} did not finish: ${stop_reason}`);
      }
      return { input: usage.input_tokens, output: usage.output_tokens };
    },
  };
}

export function openai(): Provider {
  const client = new OpenAI({ apiKey: config.openaiApiKey, maxRetries });
  const models: Provider["models"] = [
    { id: "gpt-6.3-astra", price: { input: 8, output: 40 } },
    { id: "gpt-6.2-sol", price: { input: 2, output: 10 } },
    { id: "gpt-6-luna", price: { input: 0.1, output: 0.5 } },
  ];
  return {
    name: "OpenAI",
    models,
    async stream({ model = models[0].id, system, messages }, onText) {
      const stream = await client.responses.create({
        model,
        instructions: system,
        input: messages,
        stream: true,
        // OpenAI otherwise keeps the conversation for at least 30 days.
        store: false,
      });
      let refused = false;
      for await (const event of stream) {
        if (event.type === "response.output_text.delta") {
          onText(event.delta);
        } else if (event.type === "response.refusal.done") {
          refused = true;
        } else if (
          event.type === "response.completed" ||
          event.type === "response.incomplete" ||
          event.type === "response.failed"
        ) {
          const { status, usage, error, incomplete_details } = event.response;
          if (refused || status !== "completed" || !usage) {
            const reason = refused
              ? "refusal"
              : (error?.message ?? incomplete_details?.reason ?? status);
            throw new Error(`${model} did not finish: ${reason}`);
          }
          return { input: usage.input_tokens, output: usage.output_tokens };
        }
      }
      throw new Error(`${model} did not finish: the stream ended early`);
    },
  };
}
