import type { UIMessage } from "ai";

// The chats of this browser, newest first. Made for useSyncExternalStore.

export type Conversation = {
  id: string;
  title: string;
  messages: UIMessage[];
};

const key = "workbot:conversations";
const maxTitle = 60;
const listeners = new Set<() => void>();
const none: Conversation[] = [];

// The last text read and what it holds. React needs the same list back for as
// long as nothing changes.
let cache = { text: "", conversations: none };

/** Calls back after every change, in this tab or another. */
export function subscribe(listener: () => void): () => void {
  // The browser sends this event only to the other tabs.
  const onStorage = (event: StorageEvent) => {
    // The key is null when everything is cleared.
    if (event.key === key || event.key === null) listener();
  };
  listeners.add(listener);
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** Empty if nothing is stored, or nothing this version can read. */
export function getConversations(): Conversation[] {
  const text = read();
  if (text !== cache.text) cache = { text, conversations: parse(text) };
  return cache.conversations;
}

/** For the server, which has no localStorage, and for hydration. */
export const getServerConversations = () => none;

/**
 * Replaces what is stored. False if the browser refuses, because its storage is
 * full or turned off. What was stored before is then still there.
 */
export function saveConversations(conversations: Conversation[]): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(conversations));
  } catch {
    return false;
  }
  listeners.forEach((listener) => listener());
  return true;
}

/**
 * Returns the list with this conversation first, new or with its new messages.
 * The title comes from the first question and then stays.
 */
export function upsert(
  conversations: Conversation[],
  { id, messages }: Pick<Conversation, "id" | "messages">,
): Conversation[] {
  const existing = conversations.find((conversation) => conversation.id === id);
  return [
    { id, title: existing?.title ?? titleOf(messages), messages },
    ...conversations.filter((conversation) => conversation !== existing),
  ];
}

function titleOf(messages: UIMessage[]): string {
  const question = messages.find(({ role }) => role === "user");
  const text = (question?.parts ?? [])
    .map((part) => (part.type === "text" ? part.text : ""))
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
  // By character, because a slice of the string can cut an emoji in half.
  const characters = Array.from(text);
  if (characters.length <= maxTitle) return text || "New conversation";
  return `${characters
    .slice(0, maxTitle - 1)
    .join("")
    .trimEnd()}…`;
}

function read(): string {
  try {
    return localStorage.getItem(key) ?? "";
  } catch {
    // Storage is turned off.
    return "";
  }
}

// The messages themselves are checked by the API when they are sent.
function parse(text: string): Conversation[] {
  try {
    const stored: unknown = JSON.parse(text);
    return Array.isArray(stored) ? stored.filter(isConversation) : none;
  } catch {
    return none;
  }
}

function isConversation(value: unknown): value is Conversation {
  const { id, title, messages } = (value ?? {}) as Record<string, unknown>;
  return (
    typeof id === "string" &&
    typeof title === "string" &&
    Array.isArray(messages)
  );
}
