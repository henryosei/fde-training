import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { RequestsTable } from "@/components/requests-table";
import type { WorkRequest } from "@/lib/request-model";

const laptop: WorkRequest = {
  id: "1",
  title: "New laptop",
  details: "",
  team: "operations",
  priority: "urgent",
  status: "in-progress",
  createdAt: new Date(0),
};
const refund: WorkRequest = {
  ...laptop,
  id: "2",
  title: "Refund",
  team: "finance",
  priority: "low",
  status: "new",
};

test("every request is a row, in the given order", () => {
  const markup = renderToStaticMarkup(
    <RequestsTable requests={[laptop, refund]} />,
  );
  const rows = markup.match(/<tr.*?<\/tr>/g) ?? [];

  expect(rows).toHaveLength(3); // the header and two requests
  expect(rows[1]).toContain("New laptop");
  expect(rows[1]).toContain("Operations");
  expect(rows[2]).toContain("Refund");
});

test("priority and status are badges with readable labels", () => {
  const markup = renderToStaticMarkup(<RequestsTable requests={[laptop]} />);

  expect(markup).toMatch(/data-slot="badge"[^>]*>Urgent</);
  expect(markup).toMatch(/data-slot="badge"[^>]*>In progress</);
});

test("each row links to its request", () => {
  const markup = renderToStaticMarkup(
    <RequestsTable requests={[laptop, refund]} />,
  );

  expect(markup).toMatch(/href="\/requests\/1"[^>]*>New laptop</);
  expect(markup).toMatch(/href="\/requests\/2"[^>]*>Refund</);
});

test("no requests shows an empty state instead of a table", () => {
  const markup = renderToStaticMarkup(<RequestsTable requests={[]} />);

  expect(markup).toContain("No requests yet");
  expect(markup).not.toContain("<table");
});

test("the empty state says when a filter is why nothing shows", () => {
  const markup = renderToStaticMarkup(<RequestsTable requests={[]} filtered />);

  expect(markup).toContain("No matching requests");
  expect(markup).not.toContain("No requests yet");
});
