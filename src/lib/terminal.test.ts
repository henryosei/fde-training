import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { terminalEvents } from "@/lib/terminal";

let screen: string;
const on = () => terminalEvents((text) => (screen += text));
const call = { name: "calculator", input: { expression: "2+2" }, result: "4" };
const dim = (text: string) => `\x1b[2m${text}\x1b[22m`;

beforeEach(() => {
  screen = "";
  vi.stubEnv("NO_COLOR", undefined);
  vi.stubEnv("FORCE_COLOR", "1");
});

afterEach(() => vi.unstubAllEnvs());

test("a call is dimmed, with its input, on a line of its own", () => {
  const { text, tool } = on();

  text("Let me check.");
  tool({ ...call, failed: false });
  tool({ ...call, failed: true });
  text("It is 4.");

  expect(screen).toBe(
    [
      "Let me check.",
      dim('calculator {"expression":"2+2"}'),
      dim('calculator {"expression":"2+2"} (failed)'),
      "It is 4.",
    ].join("\n"),
  );
});

test("a research step is dimmed on a line of its own", () => {
  const { step, text } = on();
  step("Reading\x1b[2J");
  text("Hello");
  step("Writing");
  expect(screen).toBe(`${dim("Reading[2J")}\nHello\n${dim("Writing")}\n`);
});

test("a long input is cut", () => {
  on().tool({ ...call, input: { text: "a".repeat(5000) }, failed: false });
  expect(screen.length).toBeLessThan(250);
  expect(screen).toContain("…");
});

test("control characters never reach the terminal", () => {
  const { text, tool } = on();

  text("a\x1b[2Jb\x9b2J\r\n\tc");
  tool({ ...call, name: "x\x1b]0;title\x07", input: "\x9b2J", failed: false });

  expect(screen).toBe(`a[2Jb2J\n\tc\n${dim('x]0;title "2J"')}\n`);
});

test("nothing is dimmed without color support", () => {
  vi.stubEnv("FORCE_COLOR", undefined);
  vi.stubEnv("NO_COLOR", "1");
  on().tool({ ...call, failed: false });
  expect(screen).toBe('calculator {"expression":"2+2"}\n');
});
