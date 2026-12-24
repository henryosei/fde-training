import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Admin overview",
  description: "The state of requests across teams.",
};

export default function AdminPage() {
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Overview</h1>
      <p className="mt-4 text-muted-foreground">
        Request counts will appear here.
      </p>
    </>
  );
}
