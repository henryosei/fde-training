import { cookies, headers } from "next/headers";
import { after, connection } from "next/server";
import { Suspense } from "react";
import { config } from "@/lib/config";

/**
 * Sends an event to PostHog once the response is finished, so nobody waits for
 * it. Does nothing without a POSTHOG_KEY, and never throws if PostHog fails.
 *
 * Name events in snake_case, such as request_submitted. Properties name records,
 * such as requestId and team. Leave out what people wrote, such as a title.
 *
 * Await it. In a Server Component call it inside a Suspense boundary, because
 * it reads the visitor cookie, which src/proxy.ts sets.
 */
export async function track(
  event: string,
  properties: Record<string, unknown> = {},
): Promise<void> {
  const { posthogKey, posthogHost } = config;
  if (!posthogKey) return;
  // Without this, Next.js puts what reads only cookies in a link's prefetch. A
  // click then reuses the prefetch, and the visit is never counted.
  await connection();
  // Read here: a Server Component cannot read cookies inside after(). Proxy
  // skips /api, so a caller there may have no cookie.
  const visitor =
    (await cookies()).get("visitor")?.value ?? crypto.randomUUID();

  after(async () => {
    try {
      const response = await fetch(new URL("/i/v0/e/", posthogHost), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          api_key: posthogKey,
          event,
          distinct_id: visitor,
          // The visitor is a random id, not a known person.
          properties: { ...properties, $process_person_profile: false },
        }),
        signal: AbortSignal.timeout(5000),
      });
      if (!response.ok) throw new Error(`PostHog answered ${response.status}`);
    } catch (error) {
      console.error(`Could not track ${event}`, error);
    }
  });
}

/**
 * Records a view of the page it is in, as PostHog's $pageview unless the page
 * has an event of its own. Put it in a page, not a layout, which
 * does not render again when the visitor moves between its pages.
 */
export function Track({
  path,
  event = "$pageview",
}: {
  path: string;
  event?: string;
}) {
  if (!config.posthogKey) return null;
  // The boundary keeps the rest of the page in the prerendered shell.
  return (
    <Suspense fallback={null}>
      <PageView path={path} event={event} />
    </Suspense>
  );
}

/**
 * True while a page renders again because a Server Action refreshed it, which
 * is not a new view.
 */
export async function isActionRefresh(): Promise<boolean> {
  return (await headers()).has("next-action");
}

async function PageView({ path, event }: { path: string; event: string }) {
  if (await isActionRefresh()) return null;
  // $current_url is for PostHog's reports. src/mcp/posthog.ts leaves it out.
  await track(event, { path, $current_url: path });
  return null;
}
