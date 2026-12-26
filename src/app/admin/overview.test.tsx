import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { Overview } from "@/app/admin/overview";
import type { WorkRequest } from "@/lib/request-model";

function request(id: number, status: WorkRequest["status"]): WorkRequest {
  return {
    id: String(id),
    title: `Request ${id}`,
    details: "",
    team: "support",
    priority: "low",
    status,
    createdAt: new Date(0),
  };
}

function counts(requests: WorkRequest[]) {
  const markup = renderToStaticMarkup(<Overview requests={requests} />);
  return [...markup.matchAll(/<dt[^>]*>(.*?)<\/dt><dd[^>]*>(.*?)<\/dd>/g)].map(
    ([, label, count]) => [label, count],
  );
}

test("each status has a card with its count, including zero", () => {
  expect(
    counts([request(1, "new"), request(2, "new"), request(3, "done")]),
  ).toEqual([
    ["New", "2"],
    ["In progress", "0"],
    ["Done", "1"],
  ]);
});

test("the 5 first requests are listed, in the given order", () => {
  const requests = [7, 6, 5, 4, 3, 2, 1].map((id) => request(id, "new"));
  const markup = renderToStaticMarkup(<Overview requests={requests} />);

  expect(markup.match(/Request \d/g)).toEqual(
    [7, 6, 5, 4, 3].map((id) => `Request ${id}`),
  );
});
