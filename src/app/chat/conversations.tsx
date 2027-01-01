"use client";

import type { UIMessage } from "ai";
import { io } from "next/cache";
import { use, useState, useSyncExternalStore } from "react";
import { Chat } from "@/components/chat";
import { Button } from "@/components/ui/button";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import {
  getConversations,
  getServerConversations,
  saveConversations,
  subscribe,
  upsert,
} from "@/lib/conversations";
import { cn } from "@/lib/utils";

/**
 * The open chat next to the list of them: a sidebar, or a select on a phone.
 * Needs Suspense around it, because of io().
 */
export function Conversations() {
  // The build stops here, so the id below is not the same for every visitor.
  use(io());
  // The server and the browser each make one, so it must not be in the HTML.
  const [openId, setOpenId] = useState(() => crypto.randomUUID() as string);
  const [unsaved, setUnsaved] = useState(false);
  const conversations = useSyncExternalStore(
    subscribe,
    getConversations,
    getServerConversations,
  );
  const open = conversations.find(({ id }) => id === openId);

  const startNew = () => setOpenId(crypto.randomUUID());

  function save(id: string, messages: UIMessage[]) {
    // Read again, because another tab may have saved since the last render.
    const next = upsert(getConversations(), { id, messages });
    setUnsaved(!saveConversations(next));
  }

  return (
    <div className="flex h-full flex-col gap-4 md:flex-row md:gap-8">
      <div className="flex gap-2 md:hidden">
        <NativeSelect
          aria-label="Conversations"
          value={open?.id ?? ""}
          onChange={(event) => setOpenId(event.target.value)}
          className="min-w-0 flex-1"
        >
          {!open && (
            <NativeSelectOption value="">New conversation</NativeSelectOption>
          )}
          {conversations.map(({ id, title }) => (
            <NativeSelectOption key={id} value={id}>
              {title}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        <Button variant="outline" onClick={startNew}>
          New
        </Button>
      </div>
      <nav
        aria-label="Conversations"
        className="hidden w-56 shrink-0 flex-col gap-2 md:flex"
      >
        <Button variant="outline" onClick={startNew}>
          New conversation
        </Button>
        <ul className="min-h-0 flex-1 space-y-1 overflow-y-auto">
          {conversations.map(({ id, title }) => (
            <li key={id}>
              <Button
                variant="ghost"
                aria-current={id === openId || undefined}
                onClick={() => setOpenId(id)}
                className={cn(
                  "w-full justify-start",
                  id === openId && "bg-muted",
                )}
              >
                <span className="truncate">{title}</span>
              </Button>
            </li>
          ))}
        </ul>
      </nav>
      <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-2">
        {unsaved && (
          <p role="alert" className="text-sm text-destructive">
            This browser could not save the conversation. It is gone when you
            leave.
          </p>
        )}
        <div className="min-h-0 flex-1">
          <Chat
            key={openId}
            id={openId}
            initialMessages={open?.messages ?? []}
            onSave={(messages) => save(openId, messages)}
          />
        </div>
      </div>
    </div>
  );
}
