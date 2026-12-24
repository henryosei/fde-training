import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import NewRequestPage from "@/app/requests/new/page";

test("the form has a label for each field and defaults to medium priority", () => {
  const markup = renderToStaticMarkup(<NewRequestPage />);

  for (const name of ["title", "details", "team", "priority"]) {
    expect(markup).toContain(`for="${name}"`);
    expect(markup).toMatch(new RegExp(`<[^>]* id="${name}"[^>]*>`));
  }
  expect(markup).toMatch(/<option[^>]*value="medium"[^>]*selected/);
});
