import { NextResponse, type NextRequest } from "next/server";

export const config = {
  // Every path but /api, /_next and the favicon.
  matcher: "/((?!api(?:/|$)|_next(?:/|$)|favicon\\.ico$).*)",
};

const oneYear = 60 * 60 * 24 * 365;

/** Runs before each request that the matcher selects. */
export async function proxy(request: NextRequest) {
  const response = (await isUnknownRequest(request))
    ? NextResponse.rewrite(new URL("/_not-found", request.nextUrl.origin), {
        status: 404,
      })
    : NextResponse.next();

  // Tells visitors apart. It does not prove who they are: anyone can send any
  // value, so never use it for access.
  if (!request.cookies.has("visitor")) {
    response.cookies.set("visitor", crypto.randomUUID(), {
      httpOnly: true,
      sameSite: "lax",
      secure: request.nextUrl.protocol === "https:",
      maxAge: oneYear,
    });
  }
  return response;
}

/**
 * True for /requests/<id> with an id that does not exist, which gets a 404
 * status. The page cannot send it: with Cache Components its static shell is
 * sent, as a 200, before it looks up the id.
 *
 * Asks the API because Proxy can run apart from the app, and only one process
 * at a time can open the embedded database.
 */
async function isUnknownRequest({ nextUrl }: NextRequest): Promise<boolean> {
  const { origin, pathname } = nextUrl;
  if (!/^\/requests\/(?!new$)[^/]+$/.test(pathname)) return false;
  const response = await fetch(new URL(`/api${pathname}`, origin), {
    method: "HEAD",
  }).catch(() => undefined);
  // On any other failure the page still decides what to show.
  return response?.status === 404;
}
