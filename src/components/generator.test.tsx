import type { Spec } from "@json-render/core";
import { useUIStream } from "@json-render/react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { Generator } from "@/components/generator";

vi.mock("@json-render/react", { spy: true });

const page: Spec = {
  root: "page",
  elements: {
    page: { type: "Page", props: { title: "Requests" }, children: [] },
  },
};
const empty: Spec = { root: "", elements: {} };
const failed = "WorkBot could not build this page. Try again.";

function render(stream: Partial<ReturnType<typeof useUIStream>> = {}) {
  vi.mocked(useUIStream).mockReturnValue({
    spec: null,
    isStreaming: false,
    error: null,
    usage: null,
    rawLines: [],
    send: vi.fn(),
    clear: vi.fn(),
    ...stream,
  });
  return renderToStaticMarkup(<Generator />);
}

test("starts with a labeled field and 3 examples, and no page", () => {
  const html = render();

  expect(html).toMatch(/<label for="prompt"/);
  expect(html).toMatch(/<textarea[^>]*id="prompt"/);
  for (const title of [
    "Operations dashboard",
    "Intake form",
    "Request timeline",
  ]) {
    expect(html).toContain(title);
  }
  expect(html.match(/<li/g)).toHaveLength(3);
  expect(html).toContain("Build page");
  expect(html).not.toContain("Generated page");
  expect(html).not.toContain('role="alert"');
});

test("shows the page below the examples, and then asks for changes", () => {
  const html = render({ spec: page });

  expect(html).toMatch(/Request timeline.*Generated page.*<h2[^>]*>Requests</);
  expect(html).toContain("Change page");
  expect(html).toContain("Start over");
  expect(html).not.toContain('role="alert"');
});

test("while it streams, shows what there is and sends nothing else", () => {
  const html = render({ spec: page, isStreaming: true });

  expect(html).toContain("Building the page…");
  expect(html).toContain('aria-busy="true"');
  expect(html).toContain(">Requests<");
  // Build, start over and the 3 examples.
  expect(html.match(/<button[^>]* disabled=""/g)).toHaveLength(5);
});

test.each<[string, Parameters<typeof render>[0], string]>([
  [
    "what the API wrote",
    { error: new Error("Too many requests. Try again in a minute.") },
    "Too many requests. Try again in a minute.",
  ],
  ["a server error", { error: new Error("HTTP error: 500") }, failed],
  ["a lost connection", { error: new TypeError("Failed to fetch") }, failed],
  ["an answer without a page", { spec: empty }, "did not build a page"],
  [
    "a page that does not fit the catalog",
    {
      spec: {
        root: "page",
        elements: { page: { type: "Page", props: {}, children: [] } },
      },
    },
    "may be missing or wrong",
  ],
])("explains %s", (_, stream, shown) => {
  const html = render(stream);

  expect(html).toContain('role="alert"');
  expect(html).toContain(shown);
});
