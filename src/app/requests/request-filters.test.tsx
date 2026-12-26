import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { RequestFilters } from "@/app/requests/request-filters";
import type { RequestFilter } from "@/lib/request-model";

function links(filter: RequestFilter) {
  const markup = renderToStaticMarkup(<RequestFilters filter={filter} />);
  return [...markup.matchAll(/<a([^>]*)>([^<]*)</g)].map(
    ([, attributes, label]) => ({
      label,
      href: attributes.match(/href="([^"]*)"/)?.[1].replaceAll("&amp;", "&"),
      active: attributes.includes('aria-current="true"'),
    }),
  );
}

function activeLabels(filter: RequestFilter) {
  return links(filter)
    .filter(({ active }) => active)
    .map(({ label }) => label);
}

test("the active link in each row is marked", () => {
  expect(activeLabels({})).toEqual(["All", "All"]);
  expect(activeLabels({ team: "finance" })).toEqual(["Finance", "All"]);
  expect(activeLabels({ team: "finance", status: "done" })).toEqual([
    "Finance",
    "Done",
  ]);
});

test("a link changes its own filter and keeps the other", () => {
  const hrefs = links({ team: "finance", status: "done" }).map(
    ({ href }) => href,
  );

  expect(hrefs).toEqual([
    "/requests?status=done",
    "/requests?team=operations&status=done",
    "/requests?team=finance&status=done",
    "/requests?team=support&status=done",
    "/requests?team=finance",
    "/requests?team=finance&status=new",
    "/requests?team=finance&status=in-progress",
    "/requests?team=finance&status=done",
  ]);
});
