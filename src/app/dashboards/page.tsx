import type { Metadata } from "next";
import { Generator } from "@/components/generator";

export const metadata: Metadata = {
  title: "Dashboards",
  description: "Describe a page of work requests, and WorkBot builds it.",
};

export default function DashboardsPage() {
  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-16">
      <h1 className="text-2xl font-semibold tracking-tight">Dashboards</h1>
      <p className="mt-2 mb-8 text-muted-foreground">
        Describe a page of work requests, and WorkBot builds it.
      </p>
      <Generator />
    </main>
  );
}
