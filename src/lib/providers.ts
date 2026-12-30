import Anthropic from "@anthropic-ai/sdk";
import OpenAI from "openai";
import { config } from "@/lib/config";
import {
  inputJsonSchema,
  runTool,
  type Tool,
  type ToolCall,
} from "@/lib/tools";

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
  /** What the model may call. Leave it out for an answer without tools. */
  tools?: Tool[];
};

/** What happens during an answer, reported as it happens. */
export type Events = {
  /** The next piece of the answer. */
  text(delta: string): void;
  /** A tool has run, or failed to. */
  tool(call: ToolCall): void;
};

/** Output includes the tokens a model spends on thinking, which are billed. */
export type Tokens = { input: number; output: number };

export type Provider = {
  name: string;
  /** The first one is the default, the last one the smallest. */
  models: readonly [Model, ...Model[]];
  /**
   * Reports the answer through events as it arrives. While the model calls
   * tools, runs them, sends back the results and asks again. Resolves with the
   * tokens of every round. Rejects if the answer is refused or cut short, or if
   * the model still calls tools in the last round, even when some text has
   * already arrived.
   */
  stream(completion: Completion, events: Events): Promise<Tokens>;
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

// A round is one request to the model. Tools called in the last one do not run,
// because no request is left to send their results.
const maxRounds = 8;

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
    async stream(
      { model = models[0].id, system, messages, tools = [] },
      events,
    ) {
      const history: Anthropic.MessageParam[] = [...messages];
      const total: Tokens = { input: 0, output: 0 };
      for (let round = 1; round <= maxRounds; round++) {
        const stream = client.messages.stream({
          model,
          system,
          messages: history,
          tools: tools.length
            ? tools.map((tool) => ({
                name: tool.name,
                description: tool.description,
                input_schema: inputJsonSchema(tool),
              }))
            : undefined,
          max_tokens: 64_000,
        });
        for await (const event of stream) {
          if (
            event.type === "content_block_delta" &&
            event.delta.type === "text_delta"
          ) {
            events.text(event.delta.text);
          }
        }
        const { stop_reason, usage, content } = await stream.finalMessage();
        total.input += usage.input_tokens;
        total.output += usage.output_tokens;
        if (stop_reason === "end_turn") return total;
        // Before any tool runs: the SDK completes the input of a call that was
        // cut off at max_tokens, so that call can look valid.
        if (stop_reason !== "tool_use") {
          throw new Error(`${model} did not finish: ${stop_reason}`);
        }
        if (round === maxRounds) break;

        const calls = content.filter((block) => block.type === "tool_use");
        const results = await Promise.all(
          calls.map(async ({ id, name, input }) => {
            const call = await runTool(tools, name, input);
            events.tool(call);
            return {
              type: "tool_result" as const,
              tool_use_id: id,
              content: call.result,
              is_error: call.failed,
            };
          }),
        );
        // All of the content, because the model needs its thinking back.
        history.push(
          { role: "assistant", content },
          { role: "user", content: results },
        );
      }
      throw new Error(`${model} did not finish in ${maxRounds} rounds`);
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
    async stream(
      { model = models[0].id, system, messages, tools = [] },
      events,
    ) {
      const history: OpenAI.Responses.ResponseInputItem[] = [...messages];
      const total: Tokens = { input: 0, output: 0 };
      for (let round = 1; round <= maxRounds; round++) {
        const stream = await client.responses.create({
          model,
          instructions: system,
          input: history,
          tools: tools.length
            ? tools.map((tool) => ({
                type: "function" as const,
                name: tool.name,
                description: tool.description,
                parameters: inputJsonSchema(tool),
                // Strict allows no optional fields. runTool checks the input.
                strict: false,
              }))
            : undefined,
          stream: true,
          // OpenAI otherwise keeps the conversation for at least 30 days.
          store: false,
        });
        let refused = false;
        let response: OpenAI.Responses.Response | undefined;
        for await (const event of stream) {
          if (event.type === "response.output_text.delta") {
            events.text(event.delta);
          } else if (event.type === "response.refusal.done") {
            refused = true;
          } else if (
            event.type === "response.completed" ||
            event.type === "response.incomplete" ||
            event.type === "response.failed"
          ) {
            response = event.response;
          }
        }
        if (!response) {
          throw new Error(`${model} did not finish: the stream ended early`);
        }
        const { status, usage, error, incomplete_details, output } = response;
        // Before any tool runs: a call may have been cut off.
        if (refused || status !== "completed" || !usage) {
          const reason = refused
            ? "refusal"
            : (error?.message ?? incomplete_details?.reason ?? status);
          throw new Error(`${model} did not finish: ${reason}`);
        }
        total.input += usage.input_tokens;
        total.output += usage.output_tokens;
        // OpenAI has no stop reason for tools: the calls are in the output.
        const calls = output.filter((item) => item.type === "function_call");
        if (calls.length === 0) return total;
        if (round === maxRounds) break;

        const results = await Promise.all(
          calls.map(async ({ call_id, name, arguments: input }) => {
            const call = await runTool(tools, name, input);
            events.tool(call);
            return {
              type: "function_call_output" as const,
              call_id,
              output: call.result,
            };
          }),
        );
        // All of the output, because the model needs its reasoning back. The cast
        // is for the results of OpenAI's own tools, which are not in use.
        history.push(
          ...(output as OpenAI.Responses.ResponseInputItem[]),
          ...results,
        );
      }
      throw new Error(`${model} did not finish in ${maxRounds} rounds`);
    },
  };
}
