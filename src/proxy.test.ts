import { NextRequest } from "next/server";
import { afterEach, expect, test, vi } from "vitest";
import { proxy } from "@/proxy";

function visit() {
  return proxy(new NextRequest("http://localhost/requests/1"));
}

afterEach(() => {
  vi.unstubAllGlobals();
});

test("an id the API does not know gets a 404", async () => {
  const fetch = vi.fn(async () => new Response(null, { status: 404 }));
  vi.stubGlobal("fetch", fetch);

  expect((await visit()).status).toBe(404);
  expect(fetch).toHaveBeenCalledWith(
    new URL("http://localhost/api/requests/1"),
    { method: "HEAD" },
  );
});

test.each([
  ["knows the id", async () => new Response(null, { status: 200 })],
  ["fails", async () => new Response(null, { status: 500 })],
  ["is unreachable", async () => Promise.reject(new TypeError("fetch failed"))],
])("the page is served when the API %s", async (_, fetch) => {
  vi.stubGlobal("fetch", fetch);

  expect((await visit()).headers.get("x-middleware-next")).toBe("1");
});
