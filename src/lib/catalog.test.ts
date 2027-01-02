import { describe, expect, it } from "vitest";
import { catalog } from "@/lib/catalog";

function validate(type: string, props: Record<string, unknown>) {
  return catalog.validate({
    root: "a",
    elements: { a: { type, props, children: [] } },
  }).success;
}

describe("catalog", () => {
  it("has 22 components, all in the prompt", () => {
    expect(catalog.componentNames).toHaveLength(22);
    const prompt = catalog.prompt();
    for (const name of catalog.componentNames) {
      expect(prompt).toContain(`- ${name}:`);
    }
  });

  it("accepts a valid element and rejects an unknown component", () => {
    expect(validate("Progress", { label: "Done", value: 40 })).toBe(true);
    expect(validate("Script", {})).toBe(false);
  });

  it("says when to use each component", () => {
    for (const { description } of Object.values(catalog.data.components)) {
      expect(description).toMatch(/^Use /);
    }
  });

  it("takes 2 to 4 grid columns, and the prompt says so", () => {
    const accepted = [1, 2, 3, 4, 5].filter((columns) =>
      validate("Grid", { columns }),
    );
    expect(accepted).toEqual([2, 3, 4]);
    expect(catalog.prompt()).toContain("- Grid: { columns: 2 | 3 | 4 }");
  });

  it.each(["Badge", "Alert"])("takes only a known tone for %s", (type) => {
    const text = type === "Badge" ? { label: "Late" } : { title: "Late" };
    expect(validate(type, { ...text, tone: "warning" })).toBe(true);
    expect(validate(type, { ...text, tone: "red" })).toBe(false);
    expect(validate(type, text)).toBe(false);
  });

  it("accepts an optional prop that is left out or null", () => {
    expect(validate("Card", {})).toBe(true);
    expect(validate("Card", { title: null, description: null })).toBe(true);
  });

  it("accepts a field bound to state", () => {
    expect(
      validate("Input", {
        label: "Name",
        value: { $bindState: "/name" },
        type: "text",
      }),
    ).toBe(true);
  });

  it("accepts a form that submits a request", () => {
    const field = (label: string, name: string) => ({
      type: "Input",
      props: {
        label,
        value: { $bindState: `/form/${name}` },
        type: "text",
        required: true,
      },
      children: [],
    });
    const result = catalog.validate({
      root: "form",
      elements: {
        form: {
          type: "Form",
          props: { title: "New request" },
          children: ["title", "team", "send"],
          on: {
            submit: {
              action: "submit_request",
              params: {
                title: { $state: "/form/title" },
                team: { $state: "/form/team" },
              },
            },
          },
        },
        title: field("Title", "title"),
        team: field("Team", "team"),
        send: {
          type: "Button",
          props: { label: "Send", type: "submit", variant: "primary" },
          children: [],
        },
      },
    });
    expect(result.success).toBe(true);
  });

  it("has one action, which takes what a request takes", () => {
    expect(catalog.actionNames).toEqual(["submit_request"]);
    const { params, description } = catalog.data.actions.submit_request;
    expect(catalog.prompt()).toContain(description);
    for (const field of Object.keys(params.shape)) {
      expect(description).toContain(`${field} (`);
    }
    expect(
      params.safeParse({ title: "New laptop", team: "operations" }).success,
    ).toBe(true);
    expect(params.safeParse({ title: "", team: "legal" }).success).toBe(false);
  });
});
