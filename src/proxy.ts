import { NextResponse, type NextRequest } from "next/server";

export const config = { matcher: "/requests/:id((?!new$)[^/]+)" };

/**
 * Answers an unknown request id with a 404 status. The page cannot: with Cache
 * Components its static shell is sent, as a 200, before it looks up the id.
 *
 * Asks the API because Proxy can run apart from the app, where the in-memory
 * requests are not visible.
 */
export async function proxy(request: NextRequest) {
  const { origin, pathname } = request.nextUrl;
  const response = await fetch(new URL(`/api${pathname}`, origin), {
    method: "HEAD",
  }).catch(() => undefined);

  // On any other failure the page still decides what to show.
  return response?.status === 404
    ? NextResponse.rewrite(new URL("/_not-found", origin), { status: 404 })
    : NextResponse.next();
}
