import { z } from "zod";

/**
 * What the AI SDK's own check lets through and this route does not: a system
 * message, which could replace our instructions, and a file, whose address the
 * server could be made to fetch. The SDK checks the rest of each message.
 */
export const chatSchema = z.object({
  /** The conversation's, which useChat sends with every request. */
  id: z.string().min(1),
  messages: z
    .array(
      z.looseObject({
        role: z.enum(["user", "assistant"]),
        parts: z.array(
          z.looseObject({
            type: z
              .string()
              .refine((type) => type !== "file", "Files are not supported"),
          }),
        ),
      }),
    )
    .min(1),
});

export type ErrorResponse = {
  error: string;
  issues?: z.core.$ZodIssue[];
  /** Written for the reader, when there is something they can do. */
  message?: string;
};
