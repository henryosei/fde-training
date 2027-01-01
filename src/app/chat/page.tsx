import type { Metadata } from "next";
import { Suspense } from "react";
import { Conversations } from "./conversations";

export const metadata: Metadata = {
  title: "Chat",
  description: "Ask WorkBot about policies and requests.",
};

export default function ChatPage() {
  return (
    // As high as the window below the header, which is 3.5rem and a border, so
    // that the messages scroll and not the page.
    <main className="mx-auto h-[calc(100dvh-3.5rem-1px)] w-full max-w-5xl px-6 py-6">
      <h1 className="sr-only">Chat</h1>
      <Suspense
        fallback={
          <p className="text-sm text-muted-foreground">
            Loading conversations…
          </p>
        }
      >
        <Conversations />
      </Suspense>
    </main>
  );
}
