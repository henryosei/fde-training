import { beforeEach, expect, test } from "vitest";
import { GET } from "@/app/api/requests/[id]/route";
import { query } from "@/lib/db";
import { createRequest } from "@/lib/requests";

function get(id: string) {
  return GET(new Request(`http://localhost/api/requests/${id}`), {
    params: Promise.resolve({ id }),
  });
}

beforeEach(async () => {
  await query("delete from requests");
});

test("GET returns the request", async () => {
  const created = await createRequest({ title: "Refund", team: "finance" });

  const response = await get(created.id);

  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({
    ...created,
    createdAt: created.createdAt.toISOString(),
  });
});

test("GET answers 404 for an unknown id", async () => {
  const response = await get("unknown");

  expect(response.status).toBe(404);
  expect(await response.json()).toEqual({ error: "Request not found" });
});
