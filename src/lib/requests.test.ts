import { beforeEach, expect, test, vi } from "vitest";
import { query } from "@/lib/db";
import { requestFilterSchema, type RequestInput } from "@/lib/request-model";
import {
  createRequest,
  getRequest,
  listRequests,
  requestSummary,
  updateRequest,
} from "@/lib/requests";

const valid: RequestInput = {
  title: "New laptop",
  details: "The old one no longer charges.",
  team: "operations",
  priority: "high",
};

beforeEach(async () => {
  await query("delete from requests");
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

test("requestSummary counts requests by status, team and priority", async () => {
  await createRequest(valid);
  await createRequest({ ...valid, priority: "low" });
  const done = await createRequest({ ...valid, team: "finance" });
  await updateRequest(done.id, { status: "done" });

  expect(await requestSummary()).toEqual({
    total: 3,
    byStatus: { new: 2, "in-progress": 0, done: 1 },
    byTeam: { operations: 2, finance: 1, support: 0 },
    byPriority: { low: 1, medium: 0, high: 2, urgent: 0 },
    latest: await listRequests(),
  });
});

test("requestSummary returns only the 10 latest requests", async () => {
  for (let i = 0; i < 11; i++) await createRequest(valid);

  const { total, latest } = await requestSummary();

  expect(total).toBe(11);
  expect(latest).toEqual((await listRequests()).slice(0, 10));
});

test("requestSummary counts 0 when there are no requests", async () => {
  expect(await requestSummary()).toMatchObject({
    total: 0,
    byStatus: { new: 0, "in-progress": 0, done: 0 },
    latest: [],
  });
});

test("getRequest finds a request by id", async () => {
  const created = await createRequest(valid);
  await createRequest(valid);

  expect(await getRequest(created.id)).toEqual(created);
  expect(await getRequest("unknown")).toBeUndefined();
});

test("updateRequest changes only the status of that request", async () => {
  const created = await createRequest(valid);
  const other = await createRequest(valid);

  const updated = await updateRequest(created.id, {
    status: "done",
    title: "Ignored",
  });

  expect(updated).toEqual({ ...created, status: "done" });
  expect(await listRequests()).toEqual([other, updated]);
  expect(await updateRequest("unknown", { status: "done" })).toBeUndefined();
});

test("updateRequest rejects an unknown status", async () => {
  const created = await createRequest(valid);

  await expect(
    updateRequest(created.id, { status: "archived" }),
  ).rejects.toMatchObject({ issues: [{ path: ["status"] }] });
  expect(await getRequest(created.id)).toEqual(created);
});

test("a stored row that is not a valid request is rejected", async () => {
  const { id } = await createRequest(valid);
  await query("update requests set team = 'space' where id = $1", [id]);

  await expect(getRequest(id)).rejects.toMatchObject({
    issues: [{ path: [0, "team"] }],
  });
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

test("listRequests returns only requests that match every filter", async () => {
  const finance = await createRequest({ ...valid, team: "finance" });
  const operations = await createRequest(valid);
  const done = await createRequest(valid);
  await updateRequest(done.id, { status: "done" });

  expect(await listRequests({ team: "finance" })).toEqual([finance]);
  expect(await listRequests({ status: "new" })).toEqual([operations, finance]);
  expect(await listRequests({ team: "operations", status: "new" })).toEqual([
    operations,
  ]);
  expect(await listRequests({ team: "support" })).toEqual([]);
});

test.each([
  [
    "known values",
    { team: "finance", status: "done" },
    { team: "finance", status: "done" },
  ],
  [
    "an unknown value beside a known one",
    { team: "space", status: "done" },
    { status: "done" },
  ],
  ["a repeated value", { team: ["finance", "support"] }, {}],
  ["an unknown key", { page: "2" }, {}],
  ["an empty value", { team: "" }, {}],
])("requestFilterSchema parses %s", (_, query, filter) => {
  expect(requestFilterSchema.parse(query)).toEqual(filter);
});
