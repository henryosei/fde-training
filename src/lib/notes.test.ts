import { beforeAll, expect, test } from "vitest";
import { query } from "@/lib/db";
import { saveNote } from "@/lib/notes";

// Starts the database, so that no test waits for it.
beforeAll(async () => {
  await query("select 1");
});

test("saveNote stores the text under the id it returns", async () => {
  const text = "Renew the lease'); drop table notes; --";

  const id = await saveNote(text);

  expect(await query("select text from notes where id = $1", [id])).toEqual([
    { text },
  ]);
});
