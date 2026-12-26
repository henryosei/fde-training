import { beforeEach, expect, test, vi } from "vitest";
import { submitRequest } from "@/app/requests/new/actions";
import { track } from "@/lib/analytics";
import { query } from "@/lib/db";
import { listRequests } from "@/lib/requests";

vi.mock("@/lib/analytics", () => ({ track: vi.fn() }));

const valid = {
  title: "New laptop",
  details: "The old one no longer charges.",
  team: "operations",
  priority: "high",
};

function form(fields: Record<string, string>) {
  const data = new FormData();
  for (const [name, value] of Object.entries(fields)) data.set(name, value);
  return data;
}

beforeEach(async () => {
  await query("delete from requests");
  vi.mocked(track).mockClear();
});

test("a valid request is saved and redirects to the list", async () => {
  await expect(submitRequest(null, form(valid))).rejects.toMatchObject({
    digest: expect.stringMatching(/^NEXT_REDIRECT;.*;\/requests;/),
  });
  const requests = await listRequests();
  expect(requests).toMatchObject([valid]);
  // Exactly these: a title or details must never be sent.
  expect(vi.mocked(track).mock.calls).toEqual([
    [
      "request_submitted",
      { requestId: requests[0].id, team: "operations", priority: "high" },
    ],
  ]);
});

test("every wrong field gets a readable error and nothing is saved", async () => {
  const state = await submitRequest(
    null,
    form({
      title: " ",
      details: "a".repeat(5001),
      team: "",
      priority: "whenever",
    }),
  );

  expect(state.errors).toEqual({
    title: ["Enter a title"],
    details: ["Use at most 5000 characters"],
    team: ["Choose a team"],
    priority: ["Choose a priority"],
  });
  expect(await listRequests()).toEqual([]);
  expect(track).not.toHaveBeenCalled();
});

test("a rejected form keeps what the user typed", async () => {
  const state = await submitRequest(null, form({ ...valid, title: "" }));

  expect(state.values).toEqual({ ...valid, title: "" });
});
