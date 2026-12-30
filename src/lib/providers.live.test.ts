import { expect, test } from "vitest";
import { anthropic } from "@/lib/providers";
import { toolbox } from "@/lib/toolbox";
import type { ToolCall } from "@/lib/tools";

test("Claude answers and reports its usage", async () => {
  let reply = "";
  const tokens = await anthropic().stream(
    {
      model: "claude-haiku-5-5",
      system: "Answer in one word.",
      messages: [
        { role: "user", content: "What color is a clear daytime sky?" },
      ],
    },
    {
      text: (delta) => (reply += delta),
      tool: () => {},
    },
  );

  expect(reply.toLowerCase()).toContain("blue");
  expect(tokens.input).toBeGreaterThan(0);
  expect(tokens.output).toBeGreaterThan(0);
});

test("Claude multiplies with the calculator", async () => {
  let reply = "";
  const calls: ToolCall[] = [];
  await anthropic().stream(
    {
      model: "claude-haiku-5-5",
      messages: [{ role: "user", content: "What is 4817 times 2963?" }],
      tools: toolbox().filter(({ name }) => name === "calculator"),
    },
    {
      text: (delta) => (reply += delta),
      tool: (call) => calls.push(call),
    },
  );

  expect(calls).toContainEqual(
    expect.objectContaining({
      name: "calculator",
      result: "14272771",
      failed: false,
    }),
  );
  // The model may write 14,272,771.
  expect(reply.replace(/\D/g, "")).toContain("14272771");
});
