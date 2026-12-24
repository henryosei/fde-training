import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { listRequests } from "@/lib/requests";
import { Overview } from "./overview";

export const metadata: Metadata = {
  title: "Admin overview",
  description: "The state of requests across teams.",
};

export default function AdminPage() {
  return (
    <>
      <h1 className="mb-8 text-2xl font-semibold tracking-tight">Overview</h1>
      <Suspense
        fallback={
          <p className="text-sm text-muted-foreground">Loading requests…</p>
        }
      >
        <LiveOverview />
      </Suspense>
    </>
  );
}

async function LiveOverview() {
  // Without this the build would prerender the counts, which are zero then.
  await connection();
  return <Overview requests={await listRequests()} />;
}
