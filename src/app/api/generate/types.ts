import { z } from "zod";

/**
 * The shape of json-render's Spec. It does not check elements against the
 * catalog, so that someone can still change an interface that was stopped
 * halfway. Loose, because an element can also have on, visible and more.
 */
const specSchema = z.object({
  /** Empty, with no elements, until there is an interface. */
  root: z.string(),
  elements: z.record(
    z.string(),
    z.looseObject({
      type: z.string().min(1),
      props: z.record(z.string(), z.unknown()),
      children: z.array(z.string()).optional(),
    }),
  ),
  state: z.record(z.string(), z.unknown()).optional(),
});

export const generateSchema = z.object({
  prompt: z
    .string()
    .trim()
    .min(1, "Enter a prompt")
    .max(4000, "Use at most 4000 characters"),
  /** The interface to change. Without it, the model starts a new one. */
  currentSpec: specSchema.optional(),
});

export type GenerateRequest = z.input<typeof generateSchema>;

export type ErrorResponse = {
  error: string;
  issues?: z.core.$ZodIssue[];
  /** Written for the reader, when there is something they can do. */
  message?: string;
};
