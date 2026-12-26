import { beforeAll, expect, test } from "vitest";
import { query } from "@/lib/db";
import { schema } from "@/lib/schema";

// Starts the database, so that no test waits for it.
beforeAll(async () => {
  await query("select 1");
});

const insert = `insert into requests (id, title, details, team, priority, status)
  values ($1, $2, '', 'finance', 'low', 'new') returning *`;

test("query binds params and returns rows as objects", async () => {
  const title = "'); drop table requests; --";

  const [row] = await query(insert, ["db-test-1", title]);

  expect(row).toMatchObject({ id: "db-test-1", title, status: "new" });
  expect(row.created_at).toBeInstanceOf(Date);
  expect(
    await query("select title from requests where id = $1", ["db-test-1"]),
  ).toEqual([{ title }]);
});

test("query returns an empty list when no row matches", async () => {
  expect(await query("select * from requests where id = $1", ["none"])).toEqual(
    [],
  );
});

test("query returns a bigint as a string", async () => {
  expect(await query("select 9007199254740993::int8 as n")).toEqual([
    { n: "9007199254740993" },
  ]);
});

test("query rejects several statements", async () => {
  await expect(query("select 1; select 2")).rejects.toThrow(
    "multiple commands",
  );
});

test("the schema can run again without losing data", async () => {
  await query(insert, ["db-test-2", "Keep me"]);

  for (const statement of schema) await query(statement);

  expect(
    await query("select title from requests where id = $1", ["db-test-2"]),
  ).toEqual([{ title: "Keep me" }]);
});
