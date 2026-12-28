import { expect, test } from "vitest";
import { anthropic } from "@/lib/providers";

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
    (text) => (reply += text),
  );

  expect(reply.toLowerCase()).toContain("blue");
  expect(tokens.input).toBeGreaterThan(0);
  expect(tokens.output).toBeGreaterThan(0);
});
