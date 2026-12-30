import { z } from "zod";

/** Something a model can call. */
export type Tool<Schema extends z.ZodObject = z.ZodObject> = {
  name: string;
  /** Says when to call the tool, not only what it does: a model chooses by it. */
  description: string;
  inputSchema: Schema;
  /**
   * Resolves with text for the model to read. It does not check its input:
   * parse what the model sent with inputSchema first.
   */
  // A method, not a property that holds a function: TypeScript then lets tools
  // with different inputs share one Tool[].
  run(input: z.output<Schema>): Promise<string>;
};

/** The JSON Schema for what a model sends: a field with a default is optional. */
export function inputJsonSchema({ inputSchema }: Tool) {
  return {
    ...z.toJSONSchema(inputSchema, { io: "input" }),
    type: "object" as const,
  };
}

/** One call a model made, once it has finished. */
export type ToolCall = {
  /** The name the model gave, which may not be a tool's. */
  name: string;
  /** What the model sent, which may not fit the tool's schema. */
  input: unknown;
  /** The text the model reads: what the tool returned, or why it failed. */
  result: string;
  failed: boolean;
};

/** Returns the tool as it is. Its use is to type run's input from the schema. */
export function tool<Schema extends z.ZodObject>(
  definition: Tool<Schema>,
): Tool<Schema> {
  return definition;
}

/**
 * Runs the tool a model asked for. Never rejects: an unknown tool, invalid
 * input or a failure comes back as a failed call, whose result tells the model
 * what went wrong, so it can correct itself.
 *
 * Takes the input as the provider sends it: Anthropic an object, OpenAI JSON.
 */
export async function runTool(
  tools: Tool[],
  name: string,
  sent: unknown,
): Promise<ToolCall> {
  let input = sent;
  const failure = (result: string) => ({ name, input, result, failed: true });

  try {
    // An input is always an object, so a string is JSON not parsed yet.
    if (typeof sent === "string") input = JSON.parse(sent);
  } catch {
    return failure("The input is not valid JSON");
  }
  const tool = tools.find((tool) => tool.name === name);
  if (!tool) {
    const names = tools.map(({ name }) => name).join(", ") || "none";
    return failure(`There is no tool named "${name}". Tools: ${names}`);
  }
  try {
    const parsed = await tool.inputSchema.safeParseAsync(input);
    if (!parsed.success) {
      return failure(`Invalid input:\n${z.prettifyError(parsed.error)}`);
    }
    const result = await tool.run(parsed.data);
    return { name, input, result, failed: false };
  } catch (error) {
    // Some errors have no message, such as a refused connection's.
    const reason = error instanceof Error ? error.message || error.name : error;
    return failure(`${name} failed: ${reason}`);
  }
}
