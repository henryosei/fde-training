import { afterEach, beforeAll, beforeEach, expect, test, vi } from "vitest";
import { GET } from "@/app/api/health/route";
import { query } from "@/lib/db";

// connection() only works inside a request that Next.js is serving.
vi.mock("next/server", () => ({ connection: async () => {} }));
vi.mock("@/lib/db", { spy: true });

// Starts the database, so that no test waits for it.
beforeAll(async () => {
  await query("select 1");
});

beforeEach(() => {
  vi.mocked(query).mockClear();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.useRealTimers();
});

test("GET answers 200 when the database answers", async () => {
  const response = await GET();

  expect(response.status).toBe(200);
  expect(await response.json()).toMatchObject({ status: "ok", database: "ok" });
  expect(query).toHaveBeenCalledWith("select 1");
});

test("GET answers 503 without connection details when the query fails", async () => {
  vi.mocked(query).mockRejectedValueOnce(
    new Error("connect ECONNREFUSED db.internal:5432"),
  );

  const response = await GET();
  const body = await response.text();

  expect(response.status).toBe(503);
  expect(JSON.parse(body)).toMatchObject({
    status: "error",
    database: "unreachable",
  });
  expect(body).not.toContain("db.internal");
});

test("GET answers 503 when the database never answers", async () => {
  vi.useFakeTimers();
  vi.mocked(query).mockReturnValueOnce(new Promise(() => {}));

  const response = GET();
  await vi.advanceTimersByTimeAsync(5000);

  expect((await response).status).toBe(503);
});
