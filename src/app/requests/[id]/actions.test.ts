import { refresh } from "next/cache";
import { beforeEach, expect, test, vi } from "vitest";
import { changeStatus } from "@/app/requests/[id]/actions";
import { track } from "@/lib/analytics";
import { query } from "@/lib/db";
import { createRequest, getRequest } from "@/lib/requests";

// refresh throws outside a real Server Action request.
vi.mock("next/cache", () => ({ refresh: vi.fn() }));
vi.mock("@/lib/analytics", () => ({ track: vi.fn() }));

beforeEach(async () => {
  await query("delete from requests");
  vi.mocked(refresh).mockClear();
  vi.mocked(track).mockClear();
});

test("a valid change updates only that request and refreshes the page", async () => {
  const request = await createRequest({ title: "Laptop", team: "operations" });
  const other = await createRequest({ title: "Refund", team: "finance" });

  await changeStatus(request.id, "done");

  expect(await getRequest(request.id)).toEqual({ ...request, status: "done" });
  expect(await getRequest(other.id)).toEqual(other);
  expect(refresh).toHaveBeenCalledOnce();
  expect(vi.mocked(track).mock.calls).toEqual([
    [
      "request_status_changed",
      { requestId: request.id, team: "operations", status: "done" },
    ],
  ]);
});

test("an unknown id is rejected as not found", async () => {
  await expect(changeStatus("nope", "done")).rejects.toMatchObject({
    digest: "NEXT_HTTP_ERROR_FALLBACK;404",
  });
  expect(refresh).not.toHaveBeenCalled();
  expect(track).not.toHaveBeenCalled();
});

test("an unknown status is rejected and nothing changes", async () => {
  const request = await createRequest({ title: "Laptop", team: "operations" });

  await expect(
    // @ts-expect-error a crafted POST can send any status
    changeStatus(request.id, "archived"),
  ).rejects.toThrow();
  expect(await getRequest(request.id)).toEqual(request);
  expect(refresh).not.toHaveBeenCalled();
  expect(track).not.toHaveBeenCalled();
});
