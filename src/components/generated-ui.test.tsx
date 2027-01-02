import { applySpecPatch, type Spec } from "@json-render/core";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, test, vi } from "vitest";
import {
  createSpecStore,
  GeneratedUI,
  handlers,
  registry,
  withoutWatch,
} from "@/components/generated-ui";
import { catalog } from "@/lib/catalog";

type Elements = Record<
  string,
  Omit<Spec["elements"][string], "props"> & { props?: Record<string, unknown> }
>;

/** Renders these elements, from the one named root. */
function render(elements: Elements, state?: Spec["state"]) {
  const spec = {
    root: "root",
    elements: Object.fromEntries(
      Object.entries(elements).map(([key, element]) => [
        key,
        { props: {}, children: [], ...element },
      ]),
    ),
    state,
  };
  expect(catalog.validate(spec).error?.issues).toBeUndefined();
  return renderToStaticMarkup(<GeneratedUI spec={spec} />);
}

/** Renders one component. */
const one = (type: string, props: Record<string, unknown>) =>
  render({ root: { type, props } });

afterEach(() => {
  vi.unstubAllGlobals();
});

test("the registry has every component in the catalog", () => {
  expect(Object.keys(registry).sort()).toEqual(
    [...catalog.componentNames].sort(),
  );
});

test("a page shows its title and what is inside its grid and card", () => {
  const html = render({
    root: { type: "Page", props: { title: "Requests" }, children: ["grid"] },
    grid: { type: "Grid", props: { columns: 3 }, children: ["card"] },
    card: { type: "Card", props: { title: "Team" }, children: ["text"] },
    text: { type: "Text", props: { text: "All good" } },
  });

  expect(html).toMatch(/<h2[^>]*>Requests<\/h2>/);
  expect(html).toContain("lg:grid-cols-3");
  expect(html).toMatch(/Team.*All good/);
});

test.each<[string, Record<string, unknown>, string[]]>([
  ["Heading", { text: "Teams", level: "3" }, ["<h4", "Teams"]],
  [
    "Metric",
    { label: "Open", value: "12", change: "+2", trend: "up" },
    ["Open", "12", "+2", 'aria-label="up"'],
  ],
  ["Progress", { label: "Done", value: 40 }, ["Done", 'aria-valuenow="40"']],
  ["Badge", { label: "Late", tone: "warning" }, ["Late", "text-amber-800"]],
  [
    "Alert",
    { title: "Failed", description: "Try again", tone: "danger" },
    ['role="alert"', "Failed", "Try again", "<svg"],
  ],
  [
    "Timeline",
    { items: [{ title: "Filed", date: "1 May" }, { title: "Closed" }] },
    ["<ol", "Filed", "1 May", "Closed"],
  ],
])("%s shows its props", (type, props, shown) => {
  const html = one(type, props);

  for (const text of shown) expect(html).toContain(text);
});

test("a table row with too few or too many cells still fits", () => {
  const html = one("Table", {
    columns: ["Title", "Team"],
    rows: [["Laptop"], ["Chair", "Operations", "Extra"]],
  });

  expect(html.match(/<td/g)).toHaveLength(4);
  expect(html).not.toContain("Extra");
});

describe("charts", () => {
  test("a bar is as long as its value, on its side of 0", () => {
    const html = one("BarChart", {
      title: "Change",
      data: [
        { label: "Finance", value: 3000 },
        { label: "Support", value: -1000 },
      ],
    });

    expect(html).toContain("left:25%;width:75%");
    expect(html).toContain("left:0%;width:25%");
    expect(html).toContain("3,000");
  });

  test("a line runs from left to right, with the highest value on top", () => {
    const html = one("LineChart", {
      title: "Requests",
      data: [
        { label: "Jan", value: 10 },
        { label: "Feb", value: 30 },
        { label: "Mar", value: 20 },
      ],
    });

    expect(html).toContain('points="0,100 50,0 100,50"');
  });

  test("slices follow each other around the circle", () => {
    const html = one("PieChart", {
      title: "Teams",
      data: [
        { label: "Finance", value: 1 },
        { label: "Support", value: 3 },
      ],
    });

    expect(html).toContain('stroke-dasharray="24.2 100"');
    expect(html).toContain('stroke-dasharray="74.2 100"');
    expect(html).toContain('stroke-dashoffset="-25"');
    expect(html).toContain("75%");
  });

  test.each(["BarChart", "LineChart", "PieChart"])(
    "a %s draws when every value is 0",
    (type) => {
      const html = one(type, {
        title: "Empty",
        data: [
          { label: "Finance", value: 0 },
          { label: "Support", value: 0 },
        ],
      });

      expect(html).toContain("Finance");
      expect(html).not.toMatch(/NaN|Infinity/);
    },
  );
});

test.each([
  ["BarChart", "data"],
  ["LineChart", "data"],
  ["PieChart", "data"],
  ["Timeline", "items"],
  ["Tabs", "labels"],
  ["Table", "rows"],
  ["Select", "options"],
])("a %s waits for %s that is not in the state yet", (type, prop) => {
  const spec = {
    root: "root",
    elements: {
      root: {
        type,
        props: {
          title: "T",
          label: "T",
          columns: ["T"],
          [prop]: { $state: "/later" },
        },
        children: [],
      },
    },
  };

  expect(renderToStaticMarkup(<GeneratedUI spec={spec} loading />)).not.toBe(
    "",
  );
});

test("tabs show the first child, under its label", () => {
  const html = render({
    root: {
      type: "Tabs",
      props: { labels: ["Open", "Done"] },
      children: ["a", "b"],
    },
    a: { type: "Text", props: { text: "First panel" } },
    b: { type: "Text", props: { text: "Second panel" } },
  });

  expect(html).toMatch(/Open.*Done.*First panel/);
  expect(html).not.toContain("Second panel");
});

test("a form labels its fields and fills them from the state", () => {
  const html = render(
    {
      root: {
        type: "Form",
        props: { title: "New request" },
        children: ["title", "details", "team", "urgent", "send"],
      },
      title: {
        type: "Input",
        props: {
          label: "Title",
          value: { $bindState: "/form/title" },
          type: "text",
          required: true,
        },
      },
      details: {
        type: "Textarea",
        props: { label: "Details", value: { $bindState: "/form/details" } },
      },
      team: {
        type: "Select",
        props: {
          label: "Team",
          value: { $bindState: "/form/team" },
          options: [
            { label: "Finance", value: "finance" },
            { label: "Support", value: "support" },
          ],
        },
      },
      urgent: {
        type: "Checkbox",
        props: { label: "Urgent", checked: { $bindState: "/form/urgent" } },
      },
      send: {
        type: "Button",
        props: { label: "Send", type: "submit", variant: "primary" },
      },
    },
    {
      form: { title: "Laptop", details: "Old", team: "support", urgent: true },
    },
  );

  expect(html).toMatch(/<input[^>]*value="Laptop"/);
  expect(html).toMatch(/<textarea[^>]*>Old</);
  expect(html).toMatch(/<option[^>]*value="support"[^>]*selected/);
  expect(html).toContain('aria-checked="true"');
  expect(html).toMatch(/<button[^>]*type="submit"/);
  for (const [, id] of html.matchAll(/for="([^"]+)"/g)) {
    expect(html).toContain(`id="${id}"`);
  }
});

test("withoutWatch removes only watch", () => {
  const element = {
    type: "Button",
    props: { label: "Send" },
    on: { press: { action: "submit_request" } },
  };
  const watch = { "/form/title": { action: "submit_request" } };

  const spec = withoutWatch({
    root: "a",
    elements: { a: { ...element, watch } },
  });

  expect(spec?.elements.a.watch).toBeUndefined();
  expect(spec).toEqual({ root: "a", elements: { a: element } });
});

describe("createSpecStore", () => {
  test("copies state that arrives after the first spec", () => {
    const { store, copyState } = createSpecStore(undefined);

    copyState({ form: { team: "finance" } });

    expect(store.get("/form/team")).toBe("finance");
  });

  test("sees a row that a patch adds to the same array", () => {
    const spec: Spec = { root: "", elements: {}, state: { rows: [["a"]] } };
    const { rows } = spec.state!;
    const { store, copyState } = createSpecStore(spec.state);
    const changed = vi.fn();
    store.subscribe(changed);

    applySpecPatch(spec, { op: "add", path: "/state/rows/-", value: ["b"] });
    expect(spec.state!.rows).toBe(rows);
    copyState(spec.state);

    expect(store.get("/rows")).toEqual([["a"], ["b"]]);
    expect(changed).toHaveBeenCalledOnce();
  });

  test("keeps what someone typed, until the spec changes that value", () => {
    const { store, copyState } = createSpecStore({ form: { title: "" } });
    store.set("/form/title", "Laptop");

    copyState({ form: { title: "", team: "support" } });
    expect(store.get("/form")).toEqual({ title: "Laptop", team: "support" });

    copyState({ form: { title: "New chair", team: "support" } });
    expect(store.get("/form/title")).toBe("New chair");
  });
});

describe("submit_request", () => {
  /** Runs the action and returns each submission it reports. */
  async function submit(params: Record<string, unknown>) {
    const reported: unknown[] = [];
    const { submit_request } = handlers(
      () => (update) => reported.push(update({}).submission),
      () => ({}),
    );
    await submit_request(params);
    return reported;
  }
  const request = { title: "Laptop", team: "operations" };

  test("sends the parsed request and reports that it was sent", async () => {
    const fetch = vi.fn(async () => new Response("{}", { status: 201 }));
    vi.stubGlobal("fetch", fetch);

    // As a form leaves them: spaces around the title, and two empty fields.
    const values = {
      ...request,
      title: " Laptop ",
      details: null,
      priority: "",
    };
    expect(await submit(values)).toEqual([
      { status: "sending" },
      { status: "sent" },
    ]);
    expect(fetch).toHaveBeenCalledExactlyOnceWith(
      "/api/requests",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({
          title: "Laptop",
          details: "",
          team: "operations",
          priority: "medium",
        }),
      }),
    );
  });

  test.each([
    ["nothing", {}, "Enter a title. Choose a team"],
    ["a blank title", { ...request, title: "  " }, "Enter a title"],
    ["an unknown team", { ...request, team: "legal" }, "Choose a team"],
  ])("reports %s without sending it", async (_, values, message) => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);

    expect((await submit(values)).at(-1)).toEqual({
      status: "failed",
      message,
    });
    expect(fetch).not.toHaveBeenCalled();
  });

  test.each([
    [
      "what the server says is wrong",
      async () =>
        Response.json(
          { error: "Invalid request", issues: [{ message: "Enter a title" }] },
          { status: 400 },
        ),
      "Enter a title",
    ],
    [
      "a server error",
      async () => new Response("Oops", { status: 500 }),
      "Something went wrong. Try again.",
    ],
    [
      "a lost connection",
      async () => {
        throw new TypeError("Failed to fetch");
      },
      "Could not reach the server. Try again.",
    ],
  ])("reports %s", async (_, fetch, message) => {
    vi.stubGlobal("fetch", fetch);

    expect((await submit(request)).at(-1)).toEqual({
      status: "failed",
      message,
    });
  });
});
