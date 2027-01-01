import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import * as store from "@/lib/conversations";
import { Conversations } from "./conversations";

// Already settled, because renderToStaticMarkup cannot wait.
vi.mock("next/cache", () => ({
  io: () => Object.assign(Promise.resolve(), { status: "fulfilled" }),
}));
vi.mock("@/lib/conversations", { spy: true });

test("lists the conversations twice, next to a new one", () => {
  const id = "00000000-0000-4000-8000-000000000000";
  vi.spyOn(crypto, "randomUUID").mockReturnValue(id);
  const list = [{ id: "a", title: "Annual leave", messages: [] }];
  vi.mocked(store.getServerConversations).mockReturnValue(list);

  const html = renderToStaticMarkup(<Conversations />);
  const [select, sidebar] = html.split("<nav");

  expect(select).toMatch(/<option[^>]*>New conversation<\/option>/);
  expect(select).toMatch(/<option[^>]*value="a"[^>]*>Annual leave<\/option>/);
  expect(sidebar).toContain("Annual leave");
  expect(sidebar).toContain('aria-label="Message"');
  // The browser makes another id, so this one would not match when it hydrates.
  expect(html).not.toContain(id);
});
