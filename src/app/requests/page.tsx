import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { RequestsTable } from "@/components/requests-table";
import { buttonVariants } from "@/components/ui/button";
import { listRequests } from "@/lib/requests";

export const metadata: Metadata = {
  title: "Requests",
  description: "Every request filed with a team.",
};

export default function RequestsPage() {
  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-16">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold tracking-tight">Requests</h1>
        <Link href="/requests/new" className={buttonVariants({ size: "lg" })}>
          New request
        </Link>
      </div>
      <div className="mt-8">
        <Suspense
          fallback={
            <p className="text-sm text-muted-foreground">Loading requests…</p>
          }
        >
          <Requests />
        </Suspense>
      </div>
    </main>
  );
}

async function Requests() {
  // Without this the build would prerender the list, which is empty then.
  await connection();
  return <RequestsTable requests={await listRequests()} />;
}
