import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { SiteHeader } from "@/components/site-header";

test("SiteHeader shows WorkBot and links to home, chat, requests, policies and settings", () => {
  const markup = renderToStaticMarkup(<SiteHeader />);

  expect(markup).toContain("WorkBot");
  expect(markup).toContain('href="/"');
  expect(markup).toContain('href="/chat"');
  expect(markup).toContain('href="/requests"');
  expect(markup).toContain('href="/policies"');
  expect(markup).toContain('href="/admin/settings"');
});
