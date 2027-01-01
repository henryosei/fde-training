import type { ToolUIPart } from "ai";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { ToolCall } from "@/components/tool-call";

const call = { type: "tool-calculator", toolCallId: "call-1" } as const;
const input = { expression: "6 * 7" };
const approval = { id: "approval-1" };

test.each<[string, string[], ToolUIPart]>([
  ["Preparing…", [], { ...call, state: "input-streaming" }],
  [
    "Running…",
    ["Input", "6 * 7"],
    { ...call, state: "input-available", input },
  ],
  [
    "Waiting for approval",
    ["Input", "6 * 7"],
    { ...call, state: "approval-requested", input, approval },
  ],
  [
    "Approval answered",
    ["Input", "6 * 7"],
    {
      ...call,
      state: "approval-responded",
      input,
      approval: { ...approval, approved: true },
    },
  ],
  [
    "Not allowed",
    ["Input", "6 * 7"],
    {
      ...call,
      state: "output-denied",
      input,
      approval: { ...approval, approved: false },
    },
  ],
  [
    "Done",
    ["Output", "42"],
    { ...call, state: "output-available", input, output: "42" },
  ],
  [
    "Failed",
    ["Error", "Too large"],
    { ...call, state: "output-error", input, errorText: "Too large" },
  ],
])("a call labeled %s shows %j", (label, shown, part) => {
  const html = renderToStaticMarkup(<ToolCall part={part} />);
  const [summary, content] = html.split("</summary>");

  expect(summary).toContain("calculator");
  expect(summary).toContain(label);
  // Only the texts, so that the input is not there next to an output.
  expect(content.split(/<[^>]*>/).filter(Boolean)).toEqual(
    shown.map((text) =>
      text === "6 * 7" ? expect.stringContaining(text) : text,
    ),
  );
});
