import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { POST } from "@/app/api/chat/route";
import { anthropic } from "@/lib/providers";

beforeEach(() => {
  const { models } = anthropic();
  vi.stubEnv("CHAT_PROVIDER", "anthropic");
  // The last one is the smallest, which keeps the test cheap.
  vi.stubEnv("CHAT_MODEL", (models.at(-1) ?? models[0]).id);
});

afterEach(() => {
  vi.unstubAllEnvs();
});

test("Claude calls the calculator, and the stream shows it", async () => {
  const response = await POST(
    new Request("http://localhost/api/chat", {
      method: "POST",
      body: JSON.stringify({
        id: "live-test",
        messages: [
          {
            id: "1",
            role: "user",
            parts: [{ type: "text", text: "What is 4817 times 2963?" }],
          },
        ],
      }),
    }),
  );
  // Shown when the test fails: a model's words differ from run to run.
  const body = await response.text();
  const events: Record<string, unknown>[] = body
    .split("\n\n")
    .filter((event) => event.startsWith("data: {"))
    .map((event) => JSON.parse(event.slice("data: ".length)));

  expect(response.status, body).toBe(200);
  const call = events.find(
    ({ type, toolName }) =>
      type === "tool-input-available" && toolName === "calculator",
  );
  expect(call, body).toBeDefined();
  expect(events, body).toContainEqual(
    expect.objectContaining({
      type: "tool-output-available",
      toolCallId: call?.toolCallId,
      output: "14272771",
    }),
  );
  // The answer comes after the tool ran. The model may write 14,272,771.
  const answer = events
    .filter(({ type }) => type === "text-delta")
    .map(({ delta }) => delta)
    .join("");
  expect(answer.replace(/\D/g, ""), body).toContain("14272771");
});
