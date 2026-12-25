import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getRequest } from "@/lib/requests";
import { RequestDetail } from "./request-detail";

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
  const { id } = await params;
  const request = await getRequest(id);
  // Too late to change the status code; src/proxy.ts sends the 404.
  if (!request) notFound();
  return <RequestDetail request={request} />;
}
