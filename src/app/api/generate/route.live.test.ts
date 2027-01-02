import { compileSpecStream, type Spec } from "@json-render/core";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { POST } from "@/app/api/generate/route";
import { createRequest } from "@/lib/requests";

beforeEach(() => {
  vi.stubEnv("CHAT_PROVIDER", "anthropic");
  vi.stubEnv("CHAT_MODEL", "claude-haiku-5-5");
});

afterEach(() => {
  vi.unstubAllEnvs();
});

test("Claude builds a dashboard that shows a real request", async () => {
  // Not a title a model would think of, so it can only come from the summary.
  const title = "Replace the walrus mural in room 417";
  await createRequest({ title, team: "operations", priority: "high" });

  const response = await POST(
    new Request("http://localhost/api/generate", {
      method: "POST",
      body: JSON.stringify({
        prompt:
          "Build a dashboard of our work requests: the total, how many each team has, and the titles of the latest ones.",
      }),
    }),
  );
  // Shown when the test fails: a model's answer differs from run to run.
  const body = await response.text();

  expect(response.status, body).toBe(200);
  const { root, elements } = compileSpecStream(body) as unknown as Spec;
  expect(elements[root], body).toBeDefined();
  const types = Object.values(elements).map(({ type }) => type);
  expect(
    types.some((type) => /^(Bar|Line|Pie)Chart$|^Table$/.test(type)),
    body,
  ).toBe(true);
  expect(body).toContain(title);
});
