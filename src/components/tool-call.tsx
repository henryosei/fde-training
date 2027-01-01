import { getToolName, type DynamicToolUIPart, type ToolUIPart } from "ai";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

const text = (value: unknown) =>
  typeof value === "string" ? value : JSON.stringify(value, null, 2);

// Every state, so that tsc fails here if an SDK upgrade adds one.
const labels: Record<ToolUIPart["state"], string> = {
  "input-streaming": "Preparing…",
  "input-available": "Running…",
  "approval-requested": "Waiting for approval",
  "approval-responded": "Approval answered",
  "output-available": "Done",
  "output-error": "Failed",
  "output-denied": "Not allowed",
};

/**
 * One call to a tool: its name and state. A click opens the input while the tool
 * runs, and the output or the error once it is done.
 */
export function ToolCall({ part }: { part: ToolUIPart | DynamicToolUIPart }) {
  const failed = part.state === "output-error";
  return (
    <details className="group rounded-lg border text-sm">
      <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-2 [&::-webkit-details-marker]:hidden">
        <ChevronRight
          aria-hidden
          className="size-4 text-muted-foreground transition-transform group-open:rotate-90"
        />
        <span className="font-mono">{getToolName(part)}</span>
        <span
          className={cn(
            "ml-auto",
            failed ? "text-destructive" : "text-muted-foreground",
          )}
        >
          {labels[part.state]}
        </span>
      </summary>
      <dl className="border-t px-3 py-2">
        <Content part={part} />
      </dl>
    </details>
  );
}

function Content({ part }: { part: ToolUIPart | DynamicToolUIPart }) {
  if (part.state === "output-available") {
    return <Detail term="Output">{text(part.output)}</Detail>;
  }
  if (part.state === "output-error") {
    return <Detail term="Error">{part.errorText}</Detail>;
  }
  // Undefined until the model has sent the first of it.
  if (part.input === undefined) return null;
  return <Detail term="Input">{text(part.input)}</Detail>;
}

function Detail({ term, children }: { term: string; children: string }) {
  return (
    <div>
      <dt className="text-muted-foreground">{term}</dt>
      <dd>
        <pre className="max-h-64 overflow-auto font-mono text-xs wrap-anywhere whitespace-pre-wrap">
          {children}
        </pre>
      </dd>
    </div>
  );
}
