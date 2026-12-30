import type { Completion, Model, Tokens } from "@/lib/providers";

/** One conversation, and what it has spent on each model. */
export function createSession() {
  const messages: Completion["messages"] = [];
  const totals = new Map<Model, Tokens>();
  return {
    messages,
    /** Counts a finished call, from the chat or from research. */
    record(model: Model, usage: Tokens) {
      const { input, output } = totals.get(model) ?? { input: 0, output: 0 };
      totals.set(model, {
        input: input + usage.input,
        output: output + usage.output,
      });
    },
    /** A line per model, then the total. An estimate: see the prices. */
    cost(): string {
      if (!totals.size) return "Nothing spent yet";
      let total = 0;
      const lines = [...totals].map(([{ id, price }, { input, output }]) => {
        const spent = (input * price.input + output * price.output) / 1_000_000;
        total += spent;
        return `${id}: ${count(input)} tokens in, ${count(output)} out, ${dollars(spent)}`;
      });
      return [...lines, `Total: about ${dollars(total)}`].join("\n");
    },
  };
}

const count = (tokens: number) => tokens.toLocaleString("en-US");
// 4 decimals, because one small call costs less than a cent.
const dollars = (amount: number) => `$${amount.toFixed(4)}`;
