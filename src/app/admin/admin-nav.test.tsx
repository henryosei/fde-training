import { usePathname } from "next/navigation";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { AdminNav } from "@/app/admin/admin-nav";

vi.mock("next/navigation", () => ({ usePathname: vi.fn() }));

function linkAt(pathname: string, href = "/admin") {
  vi.mocked(usePathname).mockReturnValue(pathname);
  const markup = renderToStaticMarkup(<AdminNav />);
  return markup.match(/<a[^>]*>/g)?.find((a) => a.includes(`href="${href}"`));
}

test("the link to the current page is marked for screen readers", () => {
  expect(linkAt("/admin")).toContain('aria-current="page"');
  expect(linkAt("/admin/assistant", "/admin/assistant")).toContain(
    'aria-current="page"',
  );
  expect(linkAt("/admin/settings", "/admin/settings")).toContain(
    'aria-current="page"',
  );
});

test("links to other pages are not marked", () => {
  expect(linkAt("/admin/settings")).toBeDefined();
  expect(linkAt("/admin/settings")).not.toContain("aria-current");
});

test("the navigation has its own name, apart from the site header's", () => {
  vi.mocked(usePathname).mockReturnValue("/admin");
  expect(renderToStaticMarkup(<AdminNav />)).toContain('aria-label="Admin"');
});
