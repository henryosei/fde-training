import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { isActionRefresh, track } from "@/lib/analytics";
import { getRequest } from "@/lib/requests";
import { RequestDetail } from "./request-detail";
import { StatusButtons } from "./status-buttons";

export const metadata: Metadata = { title: "Request" };

export default function RequestPage({ params }: PageProps<"/requests/[id]">) {
  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-16">
      <Link
        href="/requests"
        className="text-sm text-muted-foreground underline-offset-4 hover:underline"
      >
        All requests
      </Link>
      <div className="mt-4">
        <Suspense
          fallback={
            <p className="text-sm text-muted-foreground">Loading request…</p>
          }
        >
          <LiveRequest params={params} />
        </Suspense>
      </div>
    </main>
  );
}

async function LiveRequest({
  params,
}: Pick<PageProps<"/requests/[id]">, "params">) {
  // Without this Next caches the page per id, and a status change shows stale.
  await connection();
  const { id } = await params;
  const request = await getRequest(id);
  // Too late to change the status code; src/proxy.ts sends the 404.
  if (!request) notFound();
  if (!(await isActionRefresh())) {
    await track("request_viewed", {
      requestId: request.id,
      team: request.team,
    });
  }
  return (
    <>
      <RequestDetail request={request} />
      <div className="mt-10">
        <StatusButtons request={request} />
      </div>
    </>
  );
}
