import { expect, test } from "vitest";
import { createSession } from "@/lib/session";

const large = { id: "large", price: { input: 4, output: 20 } };
const small = { id: "small", price: { input: 0.1, output: 0.5 } };

test("adds up the calls of each model at its own price", () => {
  const session = createSession();
  expect(session.cost()).toBe("Nothing spent yet");

  session.record(small, { input: 10_000, output: 2_000 });
  session.record(large, { input: 1_000, output: 500 });
  session.record(large, { input: 1_000, output: 500 });

  expect(session.cost()).toBe(
    [
      "small: 10,000 tokens in, 2,000 out, $0.0020",
      "large: 2,000 tokens in, 1,000 out, $0.0280",
      "Total: about $0.0300",
    ].join("\n"),
  );
});
