import { cookies } from "next/headers";
import { beforeEach, expect, test, vi } from "vitest";
import { track } from "@/lib/analytics";
import { config } from "@/lib/config";

const pending: Promise<unknown>[] = [];

// These only work inside a request that Next.js is serving.
vi.mock("next/server", () => ({
  connection: async () => {},
  after: (callback: () => Promise<unknown>) => pending.push(callback()),
}));
vi.mock("next/headers", () => ({ cookies: vi.fn(), headers: vi.fn() }));
vi.mock("@/lib/config", () => ({
  config: { posthogKey: "phc_test", posthogHost: "https://posthog.test" },
}));

const fetch = vi.fn<typeof globalThis.fetch>();

function visitor(value?: string) {
  vi.mocked(cookies).mockResolvedValue({
    get: () => (value ? { name: "visitor", value } : undefined),
  } as unknown as Awaited<ReturnType<typeof cookies>>);
}

beforeEach(() => {
  pending.length = 0;
  config.posthogKey = "phc_test";
  fetch.mockReset().mockResolvedValue(new Response());
  vi.stubGlobal("fetch", fetch);
  visitor("visitor-1");
});

test("track posts the event with the visitor's id", async () => {
  await track("request_submitted", { team: "finance" });
  await Promise.all(pending);

  const [url, init] = fetch.mock.calls[0];
  expect(String(url)).toBe("https://posthog.test/i/v0/e/");
  expect(init?.method).toBe("POST");
  expect(JSON.parse(String(init?.body))).toEqual({
    api_key: "phc_test",
    event: "request_submitted",
    distinct_id: "visitor-1",
    properties: { team: "finance", $process_person_profile: false },
  });
});

test("track uses a random id when there is no visitor cookie", async () => {
  visitor(undefined);

  await track("request_submitted");
  await Promise.all(pending);

  expect(JSON.parse(String(fetch.mock.calls[0][1]?.body)).distinct_id).toMatch(
    /^[0-9a-f-]{36}$/,
  );
});

test("track does nothing without a key", async () => {
  config.posthogKey = undefined;

  await track("request_submitted");

  expect(pending).toHaveLength(0);
  expect(fetch).not.toHaveBeenCalled();
});

test.each([
  ["is unreachable", () => Promise.reject(new TypeError("fetch failed"))],
  ["refuses", async () => new Response(null, { status: 401 })],
])("track logs and does not throw when PostHog %s", async (_, answer) => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  fetch.mockImplementation(answer);

  await track("request_submitted");
  await Promise.all(pending);

  expect(log).toHaveBeenCalledOnce();
  log.mockRestore();
});
