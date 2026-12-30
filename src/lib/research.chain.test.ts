import { afterEach, beforeEach, expect, test, vi } from "vitest";
import {
  anthropic,
  openai,
  type Completion,
  type Provider,
} from "@/lib/providers";
import { research, type ResearchEvents } from "@/lib/research";
import { runTool, type ToolCall } from "@/lib/tools";
import { findPages, readPage } from "@/lib/web";

// Runs the whole chain. The model's side is a script: one reply per call, in
// order. research.test.ts covers each step on its own.
vi.mock("@/lib/config", () => ({
  config: {
    anthropicApiKey: "test-anthropic",
    openaiApiKey: "test-openai",
    braveSearchKey: "test-brave",
  },
}));
vi.mock("@/lib/web", () => ({ findPages: vi.fn(), readPage: vi.fn() }));

const on = {
  step: vi.fn<ResearchEvents["step"]>(),
  text: vi.fn<ResearchEvents["text"]>(),
  spend: vi.fn<ResearchEvents["spend"]>(),
};
const steps = () => on.step.mock.calls.flat();
const shown = () => on.text.mock.calls.flat().join("");
const spent = () => on.spend.mock.calls.map(([{ id }]) => id);

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(findPages).mockResolvedValue([
    { title: "EU rates", url: "https://example.com/rates", description: "" },
  ]);
  vi.mocked(readPage).mockResolvedValue("Paris: 100 euros");
});

afterEach(() => vi.unstubAllGlobals());

/** A reply is text, or the plans the model sends to pick_sources in turn. */
type Reply = string | { plans: string[] };

function scripted(...script: Reply[]) {
  const calls: Completion[] = [];
  const picks: ToolCall[] = [];
  const price = { input: 1, output: 1 };
  const provider: Provider = {
    name: "Scripted",
    models: [
      { id: "large", price },
      { id: "medium", price },
      { id: "small", price },
    ],
    async stream(completion, events) {
      calls.push(completion);
      const reply = script.shift();
      if (reply === undefined) throw new Error("The script has ended");
      if (typeof reply === "string") events.text(reply);
      else {
        for (const plan of reply.plans) {
          picks.push(
            await runTool(completion.tools ?? [], "pick_sources", plan),
          );
        }
      }
      return { input: 1, output: 1 };
    },
  };
  return { provider, calls, picks };
}

const plan = JSON.stringify({ policies: ["travel"], searches: ["EU rates"] });

test("runs each step with its own model, and cites the right sources", async () => {
  const { provider, calls } = scripted(
    { plans: [plan] },
    "- Fly economy",
    "- 100 euros a day in Paris",
    "Fly economy [1]. You get 100 euros a day in Paris [2].",
  );

  await research("How do I travel to Paris?", provider, on);

  expect(steps()).toEqual([
    "Choosing what to read",
    "Reading 1 policy and 1 web search",
    "Extracting facts from 2 sources",
    "Writing the answer",
  ]);
  const models = ["small", "large", "large", "large"];
  expect(calls.map(({ model }) => model)).toEqual(models);
  expect(spent()).toEqual(models);

  // Each note has the number that the source list gives its source.
  const notes = calls[3].messages[0].content;
  expect(notes).toContain("[1] Company policy: Business travel\n- Fly economy");
  expect(notes).toContain("[2] Web page: EU rates\n- 100 euros a day in Paris");
  expect(shown()).toBe(
    [
      "Fly economy [1]. You get 100 euros a day in Paris [2].",
      "",
      "Sources:",
      "",
      "- [1] Business travel: /policies/travel",
      "- [2] EU rates: https://example.com/rates",
    ].join("\n"),
  );
});

test("a model that replies without a plan is asked once more", async () => {
  const { provider, calls } = scripted(
    "I would read the travel policy.",
    { plans: ['{"policies":["travel"]}'] },
    "- Fly economy",
    "Fly economy [1].",
  );

  await research("?", provider, on);

  expect(calls.map(({ model }) => model)).toEqual([
    "small",
    "small",
    "large",
    "large",
  ]);
  // Both tries are paid for.
  expect(spent()).toHaveLength(4);
  expect(shown()).toContain("- [1] Business travel: /policies/travel");
});

test("a model that never sends a valid plan is an error after 2 tries", async () => {
  const { provider, calls, picks } = scripted(
    { plans: ["{policies: travel}"] },
    { plans: ["{policies: travel}"] },
  );

  await expect(research("?", provider, on)).rejects.toThrow("did not pick");

  expect(calls).toHaveLength(2);
  expect(picks[0].result).toBe("The input is not valid JSON");
  expect(steps()).toEqual(["Choosing what to read"]);
});

// The real providers, with a script in place of the network: their SDKs treat a
// broken plan differently, which a scripted provider cannot show.
const events = (list: { type: string; [field: string]: unknown }[]) =>
  new Response(
    list
      .map((data) => `event: ${data.type}\ndata: ${JSON.stringify(data)}\n\n`)
      .join(""),
    { headers: { "Content-Type": "text/event-stream" } },
  );

type Sent = { text: string } | { plan: string };

const anthropicReply = (reply: Sent) => {
  const [content_block, delta, stop_reason] =
    "plan" in reply
      ? [
          { type: "tool_use", id: "call_1", name: "pick_sources", input: {} },
          { type: "input_json_delta", partial_json: reply.plan },
          "tool_use",
        ]
      : [
          { type: "text", text: "" },
          { type: "text_delta", text: reply.text },
          "end_turn",
        ];
  const message = { type: "message", role: "assistant", content: [] };
  const usage = { input_tokens: 1, output_tokens: 1 };
  return events([
    { type: "message_start", message: { ...message, usage } },
    { type: "content_block_start", index: 0, content_block },
    { type: "content_block_delta", index: 0, delta },
    { type: "content_block_stop", index: 0 },
    { type: "message_delta", delta: { stop_reason }, usage },
    { type: "message_stop" },
  ]);
};

const openaiReply = (reply: Sent) => {
  const usage = { input_tokens: 1, output_tokens: 1 };
  const call = { type: "function_call", call_id: "call_1" };
  const output =
    "plan" in reply
      ? [{ ...call, name: "pick_sources", arguments: reply.plan }]
      : [];
  return events([
    ...("text" in reply
      ? [{ type: "response.output_text.delta", delta: reply.text }]
      : []),
    {
      type: "response.completed",
      response: { status: "completed", usage, output },
    },
  ]);
};

test.each([
  ["anthropic", anthropic, anthropicReply],
  ["openai", openai, openaiReply],
])(
  "%s: a plan that is not valid JSON is tried again",
  async (name, provider, reply) => {
    const fetchMock = vi.fn<typeof fetch>();
    vi.stubGlobal("fetch", fetchMock);
    for (const sent of [
      { plan: '{"policies": [travel]}' },
      { plan: '{"policies": ["travel"]}' },
      { text: "done" },
      { text: "- Fly economy" },
      { text: "Fly economy [1]." },
    ]) {
      fetchMock.mockResolvedValueOnce(reply(sent));
    }

    await research("How do I travel?", provider(), on);

    const { models } = provider();
    const [large, small] = [models[0].id, models.at(-1)?.id];
    const requests = fetchMock.mock.calls.map(([, init]) =>
      JSON.parse(String(init?.body)),
    );
    expect(requests.map(({ model }) => model)).toEqual([
      small,
      small,
      small,
      large,
      large,
    ]);
    // OpenAI's SDK passes the broken plan on, so its model is told what is
    // wrong. Anthropic's rejects it, so its model is asked afresh.
    if (name === "openai") {
      expect(requests[1].input.at(-1).output).toBe(
        "The input is not valid JSON",
      );
    } else {
      expect(requests[1]).toEqual(requests[0]);
    }
    expect(shown()).toContain("- [1] Business travel: /policies/travel");
  },
);

test("another failure is not tried again", async () => {
  const { provider, calls } = scripted();
  await expect(research("?", provider, on)).rejects.toThrow("script has ended");
  expect(calls).toHaveLength(1);
});
