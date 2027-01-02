"use client";

import { useUIStream } from "@json-render/react";
import { useState, type SubmitEvent } from "react";
import { GeneratedUI } from "@/components/generated-ui";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { catalog } from "@/lib/catalog";
import { submitOnEnter } from "@/lib/submit-on-enter";

// Each asks only for what the model gets: see requestSummary.
const examples = [
  {
    title: "Operations dashboard",
    prompt:
      "Build an operations dashboard: the total number of requests, how many have each status, charts by team and by priority, and a table of the latest requests.",
  },
  {
    title: "Intake form",
    prompt:
      "Build an intake form for a new work request, with a title, details, the team and the priority. Only the title and the team are required.",
  },
  {
    title: "Request timeline",
    prompt:
      "Show the latest requests as a timeline, with the date, team, priority and status of each.",
  },
];

/** Builds a page from a description, and then changes it on request. */
export function Generator() {
  const [text, setText] = useState("");
  // Counts new pages. A change keeps the number, and so what someone typed.
  const [page, setPage] = useState(0);
  const { spec, isStreaming, error, send, clear } = useUIStream({
    api: "/api/generate",
    // Not before: after a failure the reader can send the same text again.
    onComplete: () => setText(""),
  });
  const built = spec !== null && Object.keys(spec.elements).length > 0;
  const finished = spec !== null && !isStreaming && !error;

  function start(prompt: string) {
    setPage((page) => page + 1);
    void send(prompt);
  }

  function onSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const prompt = text.trim();
    // Enter submits too, so a disabled button is not enough.
    if (isStreaming || !prompt) return;
    if (built) void send(prompt, { previousSpec: spec });
    else start(prompt);
  }

  return (
    <div className="grid gap-8 *:min-w-0">
      <div className="grid gap-4">
        <form onSubmit={onSubmit} className="grid gap-3">
          <label htmlFor="prompt" className="text-sm font-medium">
            {built ? "What should change?" : "What should the page show?"}
          </label>
          <Textarea
            id="prompt"
            value={text}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={submitOnEnter}
            readOnly={isStreaming}
            // As many as the API accepts.
            maxLength={4000}
            rows={3}
            placeholder={
              built
                ? "Put the chart above the table"
                : "A chart of requests by team, and the latest ones in a table"
            }
          />
          <div className="flex gap-2">
            <Button type="submit" size="lg" disabled={isStreaming}>
              {built ? "Change page" : "Build page"}
            </Button>
            {built && (
              <Button
                variant="outline"
                size="lg"
                disabled={isStreaming}
                onClick={clear}
              >
                Start over
              </Button>
            )}
          </div>
        </form>
        <ul aria-label="Examples" className="grid gap-3 md:grid-cols-3">
          {examples.map(({ title, prompt }) => (
            <li key={title}>
              <Button
                variant="outline"
                disabled={isStreaming}
                onClick={() => start(prompt)}
                className="h-full w-full flex-col items-start justify-start gap-1 p-3 text-left whitespace-normal"
              >
                {title}
                <span className="font-normal text-muted-foreground">
                  {prompt}
                </span>
              </Button>
            </li>
          ))}
        </ul>
        <p role="status" className="text-sm text-muted-foreground empty:hidden">
          {isStreaming && "Building the page…"}
        </p>
        {error && <Problem>{explain(error)}</Problem>}
        {finished && !built && (
          <Problem>
            WorkBot did not build a page from that. Try describing what it
            should show.
          </Problem>
        )}
        {finished && built && !catalog.validate(spec).success && (
          <Problem>
            Parts of this page may be missing or wrong. Ask for a change, or
            start over.
          </Problem>
        )}
      </div>
      {built && (
        <section
          aria-label="Generated page"
          // Read out once it is complete, not piece by piece.
          aria-busy={isStreaming}
          className="border-t pt-8"
        >
          <GeneratedUI key={page} spec={spec} loading={isStreaming} />
        </section>
      )}
    </div>
  );
}

function Problem({ children }: { children: string }) {
  return (
    <p role="alert" className="text-sm text-destructive">
      {children}
    </p>
  );
}

/** What the API wrote for the reader, or else a sentence of our own. */
function explain(error: Error): string {
  // A lost connection or a broken stream, and an answer that is not from us.
  const technical =
    error instanceof TypeError || error.message.startsWith("HTTP error");
  return technical
    ? "WorkBot could not build this page. Try again."
    : error.message;
}
