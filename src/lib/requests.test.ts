import { beforeEach, expect, test, vi } from "vitest";
import { createRequest, listRequests, type RequestInput } from "@/lib/requests";

const valid: RequestInput = {
  title: "New laptop",
  details: "The old one no longer charges.",
  team: "operations",
  priority: "high",
};

beforeEach(() => {
  globalThis.workbotRequests = undefined;
});

test("createRequest stores the request it returns", async () => {
  const created = await createRequest(valid);

  expect(created).toMatchObject(valid);
  expect(await listRequests()).toEqual([created]);
});

test("createRequest trims the title and details", async () => {
  const created = await createRequest({
    ...valid,
    title: "  New laptop ",
    details: "\n Please \n",
  });

  expect(created.title).toBe("New laptop");
  expect(created.details).toBe("Please");
});

test("createRequest fills in details, priority and status", async () => {
  const created = await createRequest({
    title: "New laptop",
    team: "operations",
  });

  expect(created).toMatchObject({
    details: "",
    priority: "medium",
    status: "new",
  });
});

test.each([
  ["title", "blank", { title: "   " }],
  ["title", "too long", { title: "a".repeat(121) }],
  ["details", "too long", { details: "a".repeat(5001) }],
  ["team", "unknown", { team: "space" }],
  ["priority", "unknown", { priority: "whenever" }],
])("createRequest rejects a %s that is %s", async (field, _, change) => {
  await expect(createRequest({ ...valid, ...change })).rejects.toMatchObject({
    issues: [{ path: [field] }],
  });
  expect(await listRequests()).toEqual([]);
});

test("listRequests returns the newest request first", async () => {
  const first = await createRequest(valid);
  const second = await createRequest(valid);

  expect(first.id).not.toBe(second.id);
  expect(await listRequests()).toEqual([second, first]);
});

test("changing the returned list does not change the stored one", async () => {
  await createRequest(valid);
  (await listRequests()).pop();

  expect(await listRequests()).toHaveLength(1);
});

test("requests survive a module reload", async () => {
  const created = await createRequest(valid);
  vi.resetModules();
  const reloaded = await import("@/lib/requests");

  expect(reloaded.listRequests).not.toBe(listRequests);
  expect(await reloaded.listRequests()).toEqual([created]);
});
