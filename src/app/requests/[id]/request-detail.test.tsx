import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import type { WorkRequest } from "@/lib/request-model";
import { RequestDetail } from "./request-detail";

const laptop: WorkRequest = {
  id: "1",
  title: "New laptop",
  details: "The old one no longer charges.",
  team: "operations",
  priority: "urgent",
  status: "in-progress",
  createdAt: new Date(0),
};

test("shows the full request, with badges for team, priority and status", () => {
  const markup = renderToStaticMarkup(<RequestDetail request={laptop} />);

  expect(markup).toMatch(/<h1[^>]*>New laptop</);
  expect(markup).toContain("The old one no longer charges.");
  expect(markup).toContain('dateTime="1970-01-01T00:00:00.000Z"');
  expect(markup).toMatch(/data-slot="badge"[^>]*>Operations</);
  expect(markup).toMatch(/data-slot="badge"[^>]*>Urgent</);
  expect(markup).toMatch(/data-slot="badge"[^>]*>In progress</);
});

test("says so when there are no details", () => {
  const markup = renderToStaticMarkup(
    <RequestDetail request={{ ...laptop, details: "" }} />,
  );

  expect(markup).toContain("No details given.");
});
