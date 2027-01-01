import type { Metadata } from "next";
import { io } from "next/cache";
import { Suspense } from "react";
import { Chat } from "@/components/chat";

export const metadata: Metadata = {
  title: "Assistant",
  description: "Ask WorkBot from the admin console.",
};

export default function AssistantPage() {
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Assistant</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        This conversation is not kept when you leave the page.
      </p>
      <div className="mt-8 h-[32rem] rounded-xl border p-4">
        <Suspense
          fallback={
            <p className="text-sm text-muted-foreground">Loading assistant…</p>
          }
        >
          <NewChat />
        </Suspense>
      </div>
    </>
  );
}

async function NewChat() {
  // Without this the build would make one id and give it to every visitor.
  await io();
  return <Chat id={crypto.randomUUID()} />;
}
