import { styleText } from "node:util";
import type { Events } from "@/lib/providers";
import type { ResearchEvents } from "@/lib/research";

const maxInput = 200;

/**
 * Shows an answer in a terminal as it happens, with each tool call and research
 * step dimmed on a line of its own. Without color support, such as in a pipe, nothing is dimmed.
 */
export function terminalEvents(
  write: (text: string) => void,
): Events & Pick<ResearchEvents, "step"> {
  let atLineStart = true;
  const print = (text: string) => {
    if (!text) return;
    write(text);
    atLineStart = text.endsWith("\n");
  };
  const printDimmed = (line: string) => {
    // It often comes in the middle of a line of text.
    if (!atLineStart) print("\n");
    write(styleText("dim", printable(line)));
    print("\n");
  };
  return {
    step: printDimmed,
    text: (delta) => print(printable(delta)),
    tool({ name, input, failed }) {
      const json = JSON.stringify(input) ?? "";
      const shown =
        json.length > maxInput ? `${json.slice(0, maxInput)}…` : json;
      printDimmed(`${name} ${shown}${failed ? " (failed)" : ""}`);
    },
  };
}

/**
 * Drops control characters, except line breaks and tabs. Text from a model or a
 * web page could otherwise move the cursor or rewrite what is on screen.
 */
function printable(text: string): string {
  return text.replace(/[^\P{Cc}\n\t]/gu, "");
}
