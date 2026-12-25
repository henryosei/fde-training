import { expect, test } from "vitest";
import { getPolicy, listPolicies, parsePolicy } from "@/lib/policies";

const source = `---
title: Expenses
summary: "Claims: what to file"
owner: finance
updated: 2026-11-09
---

## Limits

---

Text
`;

test("parsePolicy splits the front matter from the body", () => {
  expect(parsePolicy("expenses", source)).toEqual({
    slug: "expenses",
    title: "Expenses",
    summary: "Claims: what to file",
    owner: "finance",
    updated: "2026-11-09",
    body: "## Limits\n\n---\n\nText",
  });
});

test.each([
  ["no front matter", "## Limits"],
  ["a missing title", source.replace("title: Expenses\n", "")],
  ["an unknown owner", source.replace("finance", "space")],
  ["an invalid date", source.replace("2026-11-09", "2026-13-09")],
])("parsePolicy names the file with %s", (_, invalid) => {
  expect(() => parsePolicy("expenses", invalid)).toThrow("expenses.md");
});

test("listPolicies returns the 8 policies by title", () => {
  const titles = listPolicies().map((policy) => policy.title);

  expect(titles).toHaveLength(8);
  expect(titles).toEqual(titles.toSorted());
});

test.each(["unknown", "../../README", "expenses.md", ""])(
  "getPolicy finds nothing for %j",
  (slug) => {
    expect(getPolicy(slug)).toBeUndefined();
  },
);
