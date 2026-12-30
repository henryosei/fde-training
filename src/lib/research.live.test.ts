import { expect, test } from "vitest";
import { anthropic, type Model } from "@/lib/providers";
import { research } from "@/lib/research";

test("the chain cites the refunds policy", async () => {
  const provider = anthropic();
  const small = provider.models.at(-1) ?? provider.models[0];
  const steps: string[] = [];
  const spent: Model[] = [];
  let reply = "";

  await research(
    "Who has to approve a $500 refund for a customer?",
    // As the only model it is both the first and the last, so it takes both
    // roles. That keeps the test cheap.
    { ...provider, models: [small] },
    {
      step: (message) => steps.push(message),
      text: (delta) => (reply += delta),
      spend: (model) => spent.push(model),
    },
  );

  // Shown when the test fails: a model's words differ from run to run.
  const seen = [...steps, reply].join("\n");
  const [answer, sources = ""] = reply.split("\n\nSources:\n\n");
  expect(answer, seen).toMatch(/support lead/i);
  // Only sources that the answer cites are listed.
  expect(sources, seen).toMatch(
    /^- \[\d+\] Customer refunds: \/policies\/customer-refunds$/m,
  );
  expect(new Set(spent)).toEqual(new Set([small]));
});
