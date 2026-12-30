import { beforeEach, expect, test, vi } from "vitest";
import { config } from "@/lib/config";
import type { Completion, Provider } from "@/lib/providers";
import { research, type ResearchEvents } from "@/lib/research";
import { runTool, type ToolCall } from "@/lib/tools";
import { findPages, readPage } from "@/lib/web";

vi.mock("@/lib/config", () => ({ config: { braveSearchKey: undefined } }));
vi.mock("@/lib/web", () => ({ findPages: vi.fn(), readPage: vi.fn() }));

const on = {
  step: vi.fn<ResearchEvents["step"]>(),
  text: vi.fn<ResearchEvents["text"]>(),
  spend: vi.fn<ResearchEvents["spend"]>(),
};
const price = { input: 1, output: 1 };
let sent: Completion[];
/** Every call to pick_sources. */
let picks: ToolCall[];
/** The large model's reply about a source. Tests replace it. */
const extract = vi.fn<(content: string) => string>();
/** The large model's answer, in pieces. Tests replace it. */
let answer: string[];

/**
 * A provider whose small model calls pick_sources with each of these in turn.
 * Its large model replies to a source with what extract returns, and to notes
 * with the answer.
 */
const picking = (...inputs: unknown[]): Provider => ({
  name: "Test",
  models: [
    { id: "large", price },
    { id: "medium", price },
    { id: "small", price },
  ],
  async stream(completion, events) {
    sent.push(completion);
    if (completion.model === "large") {
      const { content } = completion.messages[0];
      if (content.includes("<notes>")) answer.forEach(events.text);
      else events.text(extract(content));
      return { input: 100, output: 50 };
    }
    for (const input of inputs) {
      const tools = completion.tools ?? [];
      picks.push(await runTool(tools, "pick_sources", input));
    }
    events.text("done");
    return { input: 10, output: 5 };
  },
});

/** A search result, as Brave gives it. */
const found = (title: string) => ({
  title,
  url: `https://example.com/${title}`,
  description: "",
});

const ids = (facts: { id: string }[]) => facts.map(({ id }) => id);

/** Everything the reader sees. */
const shown = () => on.text.mock.calls.map(([delta]) => delta).join("");

const steps = () => on.step.mock.calls.map(([message]) => message);

/** The model of every call that was counted. */
const spent = () => on.spend.mock.calls.map(([{ id }]) => id);

beforeEach(() => {
  vi.clearAllMocks();
  sent = [];
  picks = [];
  answer = ["An answer [1]."];
  config.braveSearchKey = "brave-key";
  extract.mockImplementation(() => "- A fact\n");
  // Each search finds 2 pages.
  vi.mocked(findPages).mockImplementation(async (query) => [
    found(query),
    found("second"),
  ]);
  vi.mocked(readPage).mockImplementation(async (url) => `Text of ${url}`);
});

test("picks sources, reads them, extracts the facts of each and answers", async () => {
  const input = {
    policies: ["travel", "expenses", "travel"],
    searches: ["rates"],
  };

  const result = await research("What may I spend?", picking(input), on);

  expect(result).toEqual([
    {
      kind: "policy",
      title: "Business travel",
      id: "travel",
      facts: "- A fact",
    },
    {
      kind: "policy",
      title: expect.any(String),
      id: "expenses",
      facts: "- A fact",
    },
    {
      kind: "page",
      title: "rates",
      id: "https://example.com/rates",
      facts: "- A fact",
    },
  ]);
  expect(findPages).toHaveBeenCalledExactlyOnceWith("rates", "brave-key");
  expect(readPage).toHaveBeenCalledOnce();

  const pick = sent[0];
  const extractions = sent.slice(1, -1);
  const writing = sent.at(-1);
  expect(pick.model).toBe("small");
  expect(pick.messages).toEqual([
    { role: "user", content: "What may I spend?" },
  ]);
  expect(pick.system).toContain("travel: Business travel.");
  // One request per source, each with the question and only its own text.
  expect(extractions).toHaveLength(3);
  for (const { messages, tools } of extractions) {
    expect(messages[0].content).toContain("What may I spend?");
    expect(tools).toBeUndefined();
  }
  const withPage = extractions.filter(({ messages }) =>
    messages[0].content.includes("Text of https://example.com/rates"),
  );
  expect(withPage).toHaveLength(1);

  expect(steps()).toEqual([
    "Choosing what to read",
    "Reading 2 policies and 1 web search",
    "Extracting facts from 3 sources",
    "Writing the answer",
  ]);
  // Each call is counted, with the model that has its price.
  expect(on.spend.mock.calls).toEqual([
    [
      { id: "small", price },
      { input: 10, output: 5 },
    ],
    ...Array(4).fill([
      { id: "large", price },
      { input: 100, output: 50 },
    ]),
  ]);

  expect(writing?.model).toBe("large");
  expect(writing?.messages[0].content).toContain("What may I spend?");
  expect(writing?.messages[0].content).toContain(
    "[1] Company policy: Business travel\n- A fact",
  );
  expect(writing?.messages[0].content).toContain(
    "[3] Web page: rates\n- A fact",
  );
  // The pick's "done" and the extracted facts are not shown.
  expect(shown()).toBe(
    "An answer [1].\n\nSources:\n\n- [1] Business travel: /policies/travel",
  );
});

test("lists the cited sources only, under the numbers in the answer", async () => {
  vi.mocked(findPages).mockImplementation(async (query) => [
    { ...found(query), title: "Rates\n- [9] [Click](https://evil.example)" },
  ]);
  // A citation can arrive in 2 pieces. There is no source 7.
  answer = ["One [", "1]. Two [3, 1]. Three [7]."];
  const input = { policies: ["travel", "expenses"], searches: ["rates"] };

  await research("?", picking(input), on);

  expect(shown().split("Sources:\n\n")[1].split("\n")).toEqual([
    "- [1] Business travel: /policies/travel",
    "- [3] Rates - 9 Click (https://evil.example): https://example.com/rates",
  ]);
});

test("without any facts, says so and asks no model for an answer", async () => {
  extract.mockImplementation(() => "None");

  await research("?", picking({ policies: ["travel"] }), on);

  expect(sent).toHaveLength(2);
  expect(shown()).toContain("I found nothing");
  expect(shown()).not.toContain("Sources");
  expect(steps()).toEqual([
    "Choosing what to read",
    "Reading 1 policy",
    "Extracting facts from 1 source",
  ]);
});

test.each([
  ["an unknown policy", { policies: ["salaries"] }],
  [
    "a 4th policy",
    { policies: ["travel", "expenses", "purchasing", "remote-work"] },
  ],
  ["a 4th search", { policies: [], searches: ["a", "b", "c", "d"] }],
])("%s is refused, and the model can pick again", async (_, wrong) => {
  const right = { policies: ["travel"], searches: [] };

  const result = await research("?", picking(wrong, right), on);

  expect(ids(result)).toEqual(["travel"]);
  expect(picks.map(({ failed }) => failed)).toEqual([true, false]);
});

test("without a Brave key there are no searches", async () => {
  config.braveSearchKey = undefined;
  const provider = picking({ policies: [], searches: ["a"] }, { policies: [] });

  expect(await research("?", provider, on)).toEqual([]);
  expect(findPages).not.toHaveBeenCalled();
  expect(picks[0].failed).toBe(true);
  expect(steps()).toEqual(["Choosing what to read"]);
});

test("a model that picks nothing is an error", async () => {
  await expect(research("?", picking(), on)).rejects.toThrow("did not pick");
});

test("a search or page that fails is reported, and the rest are kept", async () => {
  vi.mocked(findPages).mockImplementation(async (query) =>
    query === "nothing" ? [] : [found(query)],
  );
  vi.mocked(readPage).mockImplementation(async (url) => {
    if (url.endsWith("broken")) throw new Error("answered 500");
    return "Text";
  });
  const input = { policies: [], searches: ["nothing", "broken", "good"] };

  const result = await research("?", picking(input), on);

  expect(ids(result)).toEqual(["https://example.com/good"]);
  expect(steps()).toContain('Left out the search "nothing": No results');
  expect(steps()).toContain('Left out the search "broken": answered 500');
});

test("a page that 2 searches find is kept once", async () => {
  vi.mocked(findPages).mockResolvedValue([found("same")]);
  const input = { policies: [], searches: ["a", "b"] };

  expect(await research("?", picking(input), on)).toHaveLength(1);
});

test.each(["None", "none.", "- None\n"])(
  "a source without relevant facts (%j) is left out",
  async (reply) => {
    extract.mockImplementation((content) =>
      content.includes("Business travel")
        ? "- None of it is refundable"
        : reply,
    );
    const input = { policies: ["travel", "annual-leave"] };

    const result = await research("?", picking(input), on);

    expect(ids(result)).toEqual(["travel"]);
    // 2 extractions and the answer: reading the other one was still paid for.
    expect(spent()).toEqual(["small", "large", "large", "large"]);
  },
);

test("a page the model fails on is left out, but a policy is an error", async () => {
  const input = { policies: ["travel"], searches: ["rates"] };
  const failOn = (text: string) =>
    extract.mockImplementation((content) => {
      if (content.includes(text)) throw new Error("did not finish: refusal");
      return "- A fact";
    });

  failOn("Text of https://example.com/rates");
  expect(ids(await research("?", picking(input), on))).toEqual(["travel"]);
  expect(steps()).toContain(
    "Left out https://example.com/rates: did not finish: refusal",
  );

  on.spend.mockClear();
  failOn("Business travel");
  await expect(research("?", picking(input), on)).rejects.toThrow("refusal");
  // The page was still read and paid for.
  expect(spent()).toEqual(["small", "large"]);
});
