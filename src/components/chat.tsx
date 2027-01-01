"use client";

import { useChat } from "@ai-sdk/react";
import type { UIMessage } from "ai";
import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  type KeyboardEvent,
  type SubmitEvent,
} from "react";
import { Message } from "@/components/message";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

/**
 * A conversation with WorkBot. Fills its parent, which has to set a height. Give
 * it the id as its key too: the first messages count only when it mounts.
 */
export function Chat({
  id,
  initialMessages,
  onSave,
}: {
  id: string;
  initialMessages?: UIMessage[];
  /**
   * Gets all messages when a question is sent and when its reply ends. Without
   * it the conversation is gone when the reader leaves.
   */
  onSave?: (messages: UIMessage[]) => void;
}) {
  const { messages, status, error, sendMessage, regenerate, stop } = useChat({
    id,
    messages: initialMessages,
    // Also after a stop, a failure, or leaving for another conversation.
    onFinish: ({ messages }) => onSave?.(messages),
    // Milliseconds. Otherwise each word renders the Markdown again.
    throttle: 50,
  });
  const list = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const following = useRef(true);
  const busy = status === "submitted" || status === "streaming";

  useLayoutEffect(() => {
    if (following.current && list.current) {
      list.current.scrollTop = list.current.scrollHeight;
    }
  }, [messages, status]);

  // So that a reload during the reply does not lose the question.
  const saveQuestion = useEffectEvent(() => onSave?.(messages));
  useEffect(() => {
    if (status === "submitted") saveQuestion();
  }, [status]);

  // Decided when the reader scrolls. Once text has arrived it is too late: the
  // list has grown, so its end is out of view for everyone. One pixel is for
  // rounding. More would pull back a reader who scrolls up slowly.
  function onScroll() {
    const { scrollHeight, scrollTop, clientHeight } = list.current!;
    following.current = scrollHeight - scrollTop - clientHeight <= 1;
  }

  function onSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = input.current!.value.trim();
    // Enter submits too, so a disabled button is not enough.
    if (busy || !text) return;
    following.current = true;
    void sendMessage({ text });
    event.currentTarget.reset();
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    // While composing, as in Japanese, Enter accepts a suggestion.
    if (
      event.key === "Enter" &&
      !event.shiftKey &&
      !event.nativeEvent.isComposing
    ) {
      event.preventDefault();
      event.currentTarget.form?.requestSubmit();
    }
  }

  return (
    <div className="flex h-full min-h-0 flex-col gap-4">
      <div
        ref={list}
        onScroll={onScroll}
        role="log"
        aria-label="Conversation"
        // Read out once it is complete, not word by word.
        aria-busy={busy}
        // Lets the keyboard scroll it.
        tabIndex={0}
        className="min-h-0 flex-1 space-y-6 overflow-y-auto"
      >
        {messages.map((message) => (
          <Message key={message.id} message={message} />
        ))}
        {status === "submitted" && (
          <div role="status">
            <span className="sr-only">Waiting for WorkBot</span>
            <span className="block size-3 animate-pulse rounded-full bg-foreground" />
          </div>
        )}
        {status === "error" && (
          <div role="alert" className="flex items-center gap-3 text-sm">
            <p className="text-destructive">{explain(error)}</p>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void regenerate()}
            >
              Try again
            </Button>
          </div>
        )}
      </div>
      <form onSubmit={onSubmit} className="flex items-end gap-2">
        <Textarea
          ref={input}
          aria-label="Message"
          placeholder="Ask WorkBot"
          rows={1}
          onKeyDown={onKeyDown}
          className="max-h-40 min-h-10 resize-none"
        />
        {/* The keys keep React from turning Stop into Send during a click,
            which would then submit the form. */}
        {status === "streaming" ? (
          <Button
            key="stop"
            variant="outline"
            size="lg"
            onClick={() => {
              void stop();
              // The button goes away, and the focus with it.
              input.current?.focus();
            }}
          >
            Stop
          </Button>
        ) : (
          <Button key="send" type="submit" size="lg" disabled={busy}>
            Send
          </Button>
        )}
      </form>
    </div>
  );
}

/** What the API wrote for the reader, if anything. The SDK keeps its JSON. */
function explain(error: Error | undefined): string {
  try {
    const { message } = JSON.parse(error?.message ?? "");
    if (typeof message === "string") return message;
  } catch {
    // Not from the API, such as a lost connection.
  }
  return "WorkBot could not answer.";
}
