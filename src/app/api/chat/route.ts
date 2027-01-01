import {
  convertToModelMessages,
  createUIMessageStreamResponse,
  isStepCount,
  safeValidateUIMessages,
  streamText,
  toUIMessageStream,
} from "ai";
import { chatModel, chatTools } from "@/lib/chat";
import { systemPrompt } from "@/lib/system-prompt";
import { chatSchema, type ErrorResponse } from "./types";

export async function POST(request: Request) {
  // Malformed JSON becomes undefined, which fails the schema.
  const body: unknown = await request.json().catch(() => undefined);
  const input = chatSchema.safeParse(body);
  if (!input.success) {
    return Response.json(
      {
        error: "Invalid request",
        issues: input.error.issues,
      } satisfies ErrorResponse,
      { status: 400 },
    );
  }

  const tools = chatTools();
  const messages = await safeValidateUIMessages({
    messages: input.data.messages,
    tools,
  });
  if (!messages.success) {
    return Response.json(
      { error: "Invalid messages" } satisfies ErrorResponse,
      { status: 400 },
    );
  }

  const result = streamText({
    model: chatModel(),
    instructions: systemPrompt,
    messages: await convertToModelMessages(messages.data, {
      tools,
      // Left behind when someone stops an answer while a tool runs.
      ignoreIncompleteToolCalls: true,
    }),
    tools,
    // As many rounds as the terminal gets. See maxRounds in providers.ts.
    stopWhen: isStepCount(8),
    // Stops the model, and the bill, when the browser disconnects.
    abortSignal: request.signal,
    // OpenAI otherwise keeps the conversation for at least 30 days.
    providerOptions: { openai: { store: false } },
  });
  return createUIMessageStreamResponse({
    stream: toUIMessageStream({ stream: result.stream }),
  });
}
