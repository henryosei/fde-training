import { expect, test } from "vitest";
import { calculate } from "@/lib/calculator";

test.each([
  ["1 + 2 * 3", 7],
  ["(1 + 2) * 3", 9],
  ["10 - 4 - 3", 3],
  ["100 / 10 / 2", 5],
  ["17 % 5", 2],
  ["2 + 20 % 7 * 3", 20],
  ["2 * 3 ^ 2", 18],
  ["2 ^ 3 ^ 2", 512],
  ["-2 ^ 2", -4],
  ["2 ^ -1", 0.5],
  ["3 - -2", 5],
  ["0.1 + 0.2", 0.3],
  [".5 * 4", 2],
  ["0 * -1", 0],
])("%s is %d", (expression, result) => {
  expect(calculate(expression)).toBe(result);
});

test.each([
  ["", "incomplete"],
  ["2 +", "incomplete"],
  ["(2 + 3", ") is missing"],
  ["2 3", 'Unexpected "3"'],
  ["1,000 + 1", 'Unexpected ","'],
  ["1.2.3", "Unexpected"],
  ["process.exit()", 'Unexpected "p"'],
  ["1 / 0", "not a finite number"],
  ["1 % 0", "not a finite number"],
  ["200 * 15%", "incomplete"],
  ["2 ^ 53", "too large to be exact"],
])("%j is rejected", (expression, message) => {
  expect(() => calculate(expression)).toThrow(message);
});
