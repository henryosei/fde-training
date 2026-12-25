import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import RequestsPage from "@/app/requests/page";

test("the page links to the new request form before the list loads", () => {
  const markup = renderToStaticMarkup(
    <RequestsPage
      params={Promise.resolve({})}
      searchParams={Promise.resolve({})}
    />,
  );

  expect(markup).toContain('href="/requests/new"');
  expect(markup).toContain("Loading requests");
});
