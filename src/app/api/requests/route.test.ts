import { beforeEach, expect, test, vi } from "vitest";
import { GET, POST } from "@/app/api/requests/route";
import { query } from "@/lib/db";
import { createRequest, listRequests } from "@/lib/requests";

// connection() only works inside a request that Next.js is serving.
vi.mock("next/server", () => ({ connection: async () => {} }));

function post(body: string) {
  return POST(
    new Request("http://localhost/api/requests", { method: "POST", body }),
  );
}

beforeEach(async () => {
  await query("delete from requests");
});

test("GET returns every request, newest first", async () => {
  const first = await createRequest({ title: "First", team: "support" });
  const second = await createRequest({ title: "Second", team: "finance" });

  const response = await GET();

  expect(response.status).toBe(200);
  expect(await response.json()).toEqual(
    [second, first].map((r) => ({
      ...r,
      createdAt: r.createdAt.toISOString(),
    })),
  );
});

test("POST stores a valid request and returns it with 201", async () => {
  const response = await post(
    JSON.stringify({ title: " Refund ", team: "finance", status: "done" }),
  );
  const created = await response.json();

  expect(response.status).toBe(201);
  expect(created).toMatchObject({
    title: "Refund",
    team: "finance",
    priority: "medium",
    status: "new",
  });
  expect(await listRequests()).toMatchObject([{ id: created.id }]);
});

test("POST rejects invalid input with 400 and names each field", async () => {
  const response = await post(JSON.stringify({ title: "", team: "space" }));
  const body = await response.json();

  expect(response.status).toBe(400);
  expect(body.error).toBe("Invalid request");
  expect(body.issues).toMatchObject([
    { path: ["title"], message: "Enter a title" },
    { path: ["team"], message: "Choose a team" },
  ]);
  expect(await listRequests()).toEqual([]);
});

test("POST rejects malformed JSON with 400", async () => {
  const response = await post("{");

  expect(response.status).toBe(400);
  expect(await response.json()).toMatchObject({ error: "Invalid request" });
  expect(await listRequests()).toEqual([]);
});
