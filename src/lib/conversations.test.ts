import type { UIMessage } from "ai";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import {
  getConversations,
  saveConversations,
  subscribe,
  upsert,
  type Conversation,
} from "@/lib/conversations";

const key = "workbot:conversations";

const message = (role: UIMessage["role"], text: string): UIMessage => ({
  id: text,
  role,
  parts: [{ type: "text", text }],
});

const chat = (id: string): Conversation => ({
  id,
  title: `Title ${id}`,
  messages: [message("user", `Question ${id}`)],
});

let stored: Map<string, string>;
let setItem: ReturnType<typeof vi.fn<(key: string, value: string) => void>>;

/** What the browser sends when another tab changes the storage. */
const otherTab = (key: string | null) =>
  window.dispatchEvent(Object.assign(new Event("storage"), { key }));

beforeEach(() => {
  stored = new Map();
  setItem = vi.fn((key, value) => void stored.set(key, value));
  vi.stubGlobal("window", new EventTarget());
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem,
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("the store", () => {
  test("returns what was saved, and the same list until it changes", () => {
    expect(getConversations()).toEqual([]);
    expect(getConversations()).toBe(getConversations());

    expect(saveConversations([chat("a")])).toBe(true);

    const saved = getConversations();
    expect(saved).toEqual([chat("a")]);
    expect(getConversations()).toBe(saved);
  });

  test("tells subscribers about a save here and a change in another tab", () => {
    const listener = vi.fn();
    const unsubscribe = subscribe(listener);

    saveConversations([chat("a")]);
    expect(listener).toHaveBeenCalledTimes(1);

    stored.set(key, JSON.stringify([chat("b")]));
    otherTab(key);
    expect(listener).toHaveBeenCalledTimes(2);
    expect(getConversations()).toEqual([chat("b")]);

    otherTab("something-else");
    expect(listener).toHaveBeenCalledTimes(2);
    otherTab(null);
    expect(listener).toHaveBeenCalledTimes(3);

    unsubscribe();
    saveConversations([]);
    otherTab(key);
    expect(listener).toHaveBeenCalledTimes(3);
  });

  test("keeps what is there when the browser refuses to store more", () => {
    saveConversations([chat("a")]);
    const listener = vi.fn();
    const unsubscribe = subscribe(listener);
    setItem.mockImplementation(() => {
      throw new Error("QuotaExceededError");
    });

    expect(saveConversations([chat("b")])).toBe(false);

    expect(getConversations()).toEqual([chat("a")]);
    expect(listener).not.toHaveBeenCalled();
    unsubscribe();
  });

  test.each(["{", "null", '{"id":"a"}'])("reads %s as empty", (text) => {
    stored.set(key, text);
    expect(getConversations()).toEqual([]);
  });

  test("leaves out entries that are not conversations", () => {
    stored.set(key, JSON.stringify([null, { id: "x" }, chat("a")]));
    expect(getConversations()).toEqual([chat("a")]);
  });

  test("is empty when storage is turned off", () => {
    vi.stubGlobal("localStorage", {
      getItem() {
        throw new Error("SecurityError");
      },
    });
    expect(getConversations()).toEqual([]);
  });
});

describe("upsert", () => {
  test("adds a conversation at the front, titled by its first question", () => {
    const list = [chat("a")];
    const messages = [
      message("assistant", "Welcome"),
      message("user", "  How much\nleave? "),
      message("user", "And sick days?"),
    ];

    expect(upsert(list, { id: "b", messages })).toEqual([
      { id: "b", title: "How much leave?", messages },
      chat("a"),
    ]);
    expect(list).toEqual([chat("a")]);
  });

  test("moves a known one to the front and keeps its title", () => {
    const messages = [message("user", "Another question")];

    expect(
      upsert([chat("a"), chat("b"), chat("c")], { id: "b", messages }),
    ).toEqual([{ id: "b", title: "Title b", messages }, chat("a"), chat("c")]);
  });

  test("shortens a long title without cutting an emoji in half", () => {
    const title = (text: string) =>
      upsert([], { id: "a", messages: [message("user", text)] })[0].title;

    expect(title("🙂".repeat(60))).toBe("🙂".repeat(60));
    expect(title("🙂".repeat(61))).toBe(`${"🙂".repeat(59)}…`);
  });

  test("has a title even without a question", () => {
    expect(upsert([], { id: "a", messages: [] })[0].title).toBe(
      "New conversation",
    );
  });
});
