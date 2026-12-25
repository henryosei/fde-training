import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import PolicyPage from "@/app/policies/[slug]/page";
import PoliciesPage from "@/app/policies/page";
import { listPolicies } from "@/lib/policies";

function renderPolicy(slug: string) {
  return PolicyPage({
    params: Promise.resolve({ slug }),
    searchParams: Promise.resolve({}),
  }).then(renderToStaticMarkup);
}

test("the list links to every policy", () => {
  const markup = renderToStaticMarkup(<PoliciesPage />);

  for (const { slug, title } of listPolicies()) {
    expect(markup).toContain(`href="/policies/${slug}"`);
    expect(markup).toContain(title);
  }
});

test("a policy page renders the Markdown from its file", async () => {
  const markup = await renderPolicy("travel");

  expect(markup).toContain("Business travel</h1>");
  expect(markup).toContain("<h2>Before you book</h2>");
  expect(markup).toContain("<strong>Hotels:</strong>");
  expect(markup).toContain('<a href="/policies/expenses">');
});

test("an unknown policy is not found", async () => {
  await expect(renderPolicy("unknown")).rejects.toThrow("404");
});
