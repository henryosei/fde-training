import { beforeEach, expect, test, vi } from "vitest";
import { config } from "@/lib/config";
import { saveNote } from "@/lib/notes";
import { toolbox } from "@/lib/toolbox";
import { readPage, searchWeb } from "@/lib/web";

// Each implementation has its own test. This one covers how they are offered.
vi.mock("@/lib/config", () => ({ config: { braveSearchKey: undefined } }));
vi.mock("@/lib/notes", () => ({ saveNote: vi.fn(async () => "note-1") }));
vi.mock("@/lib/web", () => ({
  readPage: vi.fn(async () => "A page"),
  searchWeb: vi.fn(async () => "Results"),
}));

beforeEach(() => {
  vi.clearAllMocks();
  config.braveSearchKey = "brave-key";
});

/** Parses the input first, as the tool loop does. */
async function run(name: string, input: unknown) {
  const tool = toolbox().find((tool) => tool.name === name)!;
  return tool.run(tool.inputSchema.parse(input));
}

test("web_search is there only with a key", () => {
  const names = () => toolbox().map(({ name }) => name);

  expect(names()).toEqual([
    "calculator",
    "read_url",
    "save_note",
    "web_search",
  ]);
  config.braveSearchKey = undefined;
  expect(names()).toEqual(["calculator", "read_url", "save_note"]);
});

test("each tool runs its implementation", async () => {
  expect(await run("calculator", { expression: "(120 + 80) * 0.15" })).toBe(
    "30",
  );
  expect(await run("read_url", { url: "https://page.test" })).toBe("A page");
  expect(readPage).toHaveBeenCalledWith("https://page.test");
  expect(await run("save_note", { text: " Call Ada " })).toBe(
    "Saved note note-1",
  );
  expect(saveNote).toHaveBeenCalledWith("Call Ada");
  expect(await run("web_search", { query: "VAT" })).toBe("Results");
  expect(searchWeb).toHaveBeenCalledWith("VAT", "brave-key");
});

test.each([
  ["read_url", { url: "file:///etc/passwd" }],
  ["save_note", { text: "  " }],
  ["web_search", { query: "" }],
])("%s rejects %j", async (name, input) => {
  await expect(run(name, input)).rejects.toThrow();
});
