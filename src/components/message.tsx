import { isTextUIPart, isToolUIPart, type UIMessage } from "ai";
import { memo } from "react";
import { Markdown } from "@/components/markdown";
import { ToolCall } from "@/components/tool-call";

/**
 * One message of a chat. Parts that are neither text nor a tool are left out.
 * Memoized because a chat renders on every piece of a reply, and only the
 * message that grows is a new object.
 */
export const Message = memo(function Message({
  message,
}: {
  message: UIMessage;
}) {
  if (message.role === "user") {
    return (
      <div className="ml-auto w-fit max-w-[80%] rounded-2xl bg-primary px-4 py-2 wrap-anywhere whitespace-pre-wrap text-primary-foreground">
        <span className="sr-only">You: </span>
        {message.parts
          .filter(isTextUIPart)
          .map(({ text }) => text)
          .join("\n")}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <span className="sr-only">WorkBot: </span>
      {message.parts.map((part, index) => {
        if (isToolUIPart(part)) {
          return <ToolCall key={part.toolCallId} part={part} />;
        }
        if (!isTextUIPart(part)) return null;
        // Parts are only ever added at the end, so an index is a stable key.
        return <Markdown key={index}>{part.text}</Markdown>;
      })}
    </div>
  );
});
