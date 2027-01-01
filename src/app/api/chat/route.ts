import {
  convertToModelMessages,
  createUIMessageStreamResponse,
  isStepCount,
  safeValidateUIMessages,
  streamText,
  toUIMessageStream,
} from "ai";
import { chatModel, chatTools } from "@/lib/chat";
import { limitChat } from "@/lib/rate-limit";
import { systemPrompt } from "@/lib/system-prompt";
import { chatSchema, type ErrorResponse } from "./types";

// About 50,000 tokens. Counts the whole conversation, because the model reads
// all of it again for every message.
const maxCharacters = 200_000;

export async function POST(request: Request) {
  const text = await request.text();
  if (text.length > maxCharacters) {
    return Response.json(
      {
        error: "Request too large",
        message: "This conversation is too long. Start a new one.",
      } satisfies ErrorResponse,
      { status: 413 },
    );
  }
  const input = chatSchema.safeParse(parseJson(text));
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

  const retryAfter = await limitChat(addressOf(request));
  if (retryAfter) {
    return Response.json(
      {
        error: "Too many requests",
        message: `Too many messages. Try again in ${duration(retryAfter)}.`,
      } satisfies ErrorResponse,
      { status: 429, headers: { "Retry-After": String(retryAfter) } },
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

/** Malformed JSON becomes undefined, which fails the schema. */
function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

/**
 * Vercel replaces this header with the address that connected. On a host that
 * only adds to it, a visitor can write the first part, so change this there.
 */
function addressOf(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  return forwarded?.split(",")[0].trim() || "unknown";
}

function duration(seconds: number): string {
  const minutes = Math.ceil(seconds / 60);
  if (minutes < 60) return minutes === 1 ? "a minute" : `${minutes} minutes`;
  const hours = Math.ceil(minutes / 60);
  return hours === 1 ? "an hour" : `${hours} hours`;
}
