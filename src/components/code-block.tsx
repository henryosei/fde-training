"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";

const labels = { idle: "Copy", copied: "Copied", failed: "Copy failed" };

/** Preformatted text with a button that copies it, without its markup. */
export function CodeBlock({ children }: { children: ReactNode }) {
  const pre = useRef<HTMLPreElement>(null);
  const [state, setState] = useState<keyof typeof labels>("idle");

  useEffect(() => {
    if (state === "idle") return;
    const timer = setTimeout(() => setState("idle"), 2000);
    return () => clearTimeout(timer);
  }, [state]);

  async function copy() {
    try {
      // Fails without permission, and on a page that is not served over HTTPS.
      await navigator.clipboard.writeText(pre.current?.textContent ?? "");
      setState("copied");
    } catch {
      setState("failed");
    }
  }

  return (
    <div className="overflow-hidden rounded-lg bg-muted">
      <div className="flex justify-end px-2 pt-2">
        <Button variant="ghost" size="xs" onClick={copy}>
          <span aria-live="polite">{labels[state]}</span>
        </Button>
      </div>
      <pre ref={pre} className="overflow-x-auto px-4 pb-4 font-mono text-sm">
        {children}
      </pre>
    </div>
  );
}
