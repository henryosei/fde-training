"use client";

import { Button } from "@/components/ui/button";

/** Replaces a page that throws. The header and footer stay. */
export default function ErrorPage({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  // Next.js logs the error on the server with the same digest.
  const digest =
    error instanceof Error && "digest" in error ? String(error.digest) : null;
  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-16 sm:py-24">
      <div role="alert">
        <h1 className="text-3xl font-semibold tracking-tight">
          This page could not load
        </h1>
        <p className="mt-4 text-muted-foreground">
          Something failed on our side. Try again in a moment.
        </p>
        {digest && (
          <p className="mt-2 text-sm text-muted-foreground">
            If it keeps failing, report error {digest}.
          </p>
        )}
      </div>
      <Button size="lg" className="mt-8" onClick={() => retry()}>
        Try again
      </Button>
    </main>
  );
}
