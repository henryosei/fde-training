import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { RequestsTable } from "@/components/requests-table";
import { buttonVariants } from "@/components/ui/button";
import { requestFilterSchema } from "@/lib/request-model";
import { listRequests } from "@/lib/requests";
import { RequestFilters } from "./request-filters";

export const metadata: Metadata = {
  title: "Requests",
  description: "Every request filed with a team.",
};

export default function RequestsPage({ searchParams }: PageProps<"/requests">) {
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
          <Requests searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}

async function Requests({
  searchParams,
}: Pick<PageProps<"/requests">, "searchParams">) {
  // Without this Next.js would query the database while prerendering.
  await connection();
  const filter = requestFilterSchema.parse(await searchParams);
  return (
    <>
      <RequestFilters filter={filter} />
      <RequestsTable
        requests={await listRequests(filter)}
        filtered={Boolean(filter.team || filter.status)}
      />
    </>
  );
}
