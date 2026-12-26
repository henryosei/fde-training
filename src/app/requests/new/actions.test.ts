import { beforeEach, expect, test } from "vitest";
import { submitRequest } from "@/app/requests/new/actions";
import { query } from "@/lib/db";
import { listRequests } from "@/lib/requests";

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
});

test("a valid request is saved and redirects to the list", async () => {
  await expect(submitRequest(null, form(valid))).rejects.toMatchObject({
    digest: expect.stringMatching(/^NEXT_REDIRECT;.*;\/requests;/),
  });
  expect(await listRequests()).toMatchObject([valid]);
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
});

test("a rejected form keeps what the user typed", async () => {
  const state = await submitRequest(null, form({ ...valid, title: "" }));

  expect(state.values).toEqual({ ...valid, title: "" });
});
