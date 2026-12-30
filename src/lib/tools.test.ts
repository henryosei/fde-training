import { describe, expect, expectTypeOf, test, vi } from "vitest";
import { z } from "zod";
import { runTool, tool, type Tool } from "@/lib/tools";

const repeat = tool({
  name: "repeat",
  description: "Repeat a word.",
  inputSchema: z.object({ word: z.string(), times: z.number().default(2) }),
  async run(input) {
    // Checked by tsc, not by Vitest. A field with a default is always there.
    expectTypeOf(input).toEqualTypeOf<{ word: string; times: number }>();
    return input.word.repeat(input.times);
  },
});

const ping = tool({
  name: "ping",
  description: "Answer pong.",
  inputSchema: z.strictObject({}),
  run: async () => "pong",
});

test("tools with different inputs share a list and run on parsed input", async () => {
  const tools: Tool[] = [repeat, ping];
  const inputs: unknown[] = [{ word: "ha" }, {}];

  const results = await Promise.all(
    tools.map(({ inputSchema, run }, i) => run(inputSchema.parse(inputs[i]))),
  );

  expect(results).toEqual(["haha", "pong"]);
});

describe("runTool", () => {
  test.each([
    ["an object, as Anthropic sends", { word: "ha" }],
    ["JSON, as OpenAI sends", '{"word":"ha"}'],
  ])("runs the tool on %s", async (_, sent) => {
    // The input stays as the model sent it, without the default.
    expect(await runTool([ping, repeat], "repeat", sent)).toEqual({
      name: "repeat",
      input: { word: "ha" },
      result: "haha",
      failed: false,
    });
  });

  test("names the tools there are when the model asks for another", async () => {
    expect(await runTool([ping, repeat], "delete_all", {})).toEqual({
      name: "delete_all",
      input: {},
      result: 'There is no tool named "delete_all". Tools: ping, repeat',
      failed: true,
    });
  });

  test.each([
    ["a missing field", {}, "word"],
    ["a wrong type", '{"word":1}', "expected string"],
    ["broken JSON", '{"word":', "not valid JSON"],
    ["no input", undefined, "Invalid input"],
  ])("explains %s and does not run the tool", async (_, sent, reason) => {
    const run = vi.spyOn(repeat, "run");

    const call = await runTool([repeat], "repeat", sent);

    expect(call.failed).toBe(true);
    expect(call.result).toContain(reason);
    expect(run).not.toHaveBeenCalled();
    run.mockRestore();
  });

  test.each([
    ["an error", new Error("Too large"), "ping failed: Too large"],
    ["an error without a message", new TypeError(), "ping failed: TypeError"],
    ["something else", "stop", "ping failed: stop"],
  ])("returns %s that the tool throws", async (_, thrown, result) => {
    // Throws at once, not through a promise.
    const broken: Tool = {
      ...ping,
      run() {
        throw thrown;
      },
    };

    expect(await runTool([broken], "ping", {})).toEqual({
      name: "ping",
      input: {},
      result,
      failed: true,
    });
  });
});
