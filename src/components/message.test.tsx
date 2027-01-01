import type { UIMessage } from "ai";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { Message } from "@/components/message";

const render = (role: UIMessage["role"], ...parts: UIMessage["parts"]) =>
  renderToStaticMarkup(<Message message={{ id: "1", role, parts }} />);

const call = {
  type: "tool-calculator",
  toolCallId: "call-1",
  input: { expression: "6 * 7" },
} as const;

test("shows what a user typed as it is, not as Markdown", () => {
  const html = render("user", { type: "text", text: "**6** times 7?" });

  expect(html).toContain("**6** times 7?");
  expect(html).not.toContain("<strong>");
});

test("shows an assistant's text as Markdown around its tool calls", () => {
  const html = render(
    "assistant",
    { type: "step-start" },
    { type: "text", text: "Let me check." },
    { ...call, state: "output-available", output: "42" },
    { type: "text", text: "It is **42**." },
  );

  expect(html).toMatch(
    /Let me check\.[^]*<details[^]*calculator[^]*Done[^]*42[^]*<\/details>[^]*<strong>42<\/strong>/,
  );
  // Closed until someone clicks.
  expect(html).not.toMatch(/<details[^>]* open/);
});
