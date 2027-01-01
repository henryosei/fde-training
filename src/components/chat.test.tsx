import { useChat } from "@ai-sdk/react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { Chat } from "@/components/chat";

// Following the stream needs a real layout, so no test here covers it.
vi.mock("@ai-sdk/react", () => ({ useChat: vi.fn() }));

type Status = ReturnType<typeof useChat>["status"];

test.each<[Status, { dot: boolean; stop: boolean; retry: boolean }]>([
  ["ready", { dot: false, stop: false, retry: false }],
  ["submitted", { dot: true, stop: false, retry: false }],
  ["streaming", { dot: false, stop: true, retry: false }],
  ["error", { dot: false, stop: false, retry: true }],
])("a chat that is %s shows %j", (status, shown) => {
  vi.mocked(useChat).mockReturnValue({
    status,
    messages: [
      { id: "1", role: "user", parts: [{ type: "text", text: "Hello" }] },
    ],
  } as unknown as ReturnType<typeof useChat>);

  const html = renderToStaticMarkup(<Chat id="chat-1" />);

  expect(html).toContain("Hello");
  expect({
    dot: html.includes("animate-pulse"),
    stop: html.includes(">Stop<"),
    retry: html.includes(">Try again<"),
  }).toEqual(shown);
  expect(html.includes(">Send<")).toBe(!shown.stop);
});

test.each([
  [
    '{"error":"Too many requests","message":"Wait a minute."}',
    "Wait a minute.",
  ],
  ['{"error":"Invalid messages"}', "WorkBot could not answer."],
  ["Failed to fetch", "WorkBot could not answer."],
])("explains the error %s", (message, shown) => {
  vi.mocked(useChat).mockReturnValue({
    status: "error",
    error: new Error(message),
    messages: [],
  } as unknown as ReturnType<typeof useChat>);

  expect(renderToStaticMarkup(<Chat id="chat-1" />)).toContain(shown);
});
