import { query } from "@/lib/db";

/** Stores a note and returns its id. */
export async function saveNote(text: string): Promise<string> {
  const id = crypto.randomUUID();
  await query("insert into notes (id, text) values ($1, $2)", [id, text]);
  return id;
}
