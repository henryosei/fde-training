import { PGlite } from "@electric-sql/pglite";
import { Client, InMemoryTransport } from "@modelcontextprotocol/client";
import { afterAll, beforeAll, expect, test } from "vitest";
import { query } from "@/lib/db";
import type { WorkRequest } from "@/lib/request-model";
import { createRequest } from "@/lib/requests";
import { databaseServer } from "@/mcp/database";

let client: Client;
let request: WorkRequest;

/** Connects a client to a server in this process, with no network or stdio. */
async function connect(server: ReturnType<typeof databaseServer>) {
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  const connected = new Client({ name: "test", version: "0.0.0" });
  await server.connect(serverSide);
  await connected.connect(clientSide);
  return connected;
}

async function call(
  name: string,
  args: Record<string, unknown> = {},
  caller = client,
) {
  const { content, isError } = await caller.callTool({ name, arguments: args });
  const [block] = content;
  if (block.type !== "text") throw new Error("Expected text");
  return isError ? { error: block.text } : JSON.parse(block.text);
}

beforeAll(async () => {
  request = await createRequest({ title: "New laptop", team: "operations" });
  await query('create table "odd ""name" (id int)');
  client = await connect(databaseServer(query));
});

afterAll(() => client.close());

test("the server offers 3 tools and the tables resource", async () => {
  const { tools } = await client.listTools();
  const { resources } = await client.listResources();

  expect(tools.map((tool) => tool.name).sort()).toEqual([
    "describe-table",
    "query",
    "schema",
  ]);
  expect(resources).toMatchObject([{ name: "tables", uri: "db://tables" }]);
});

test("query finds the created request by a param", async () => {
  expect(
    await call("query", {
      sql: "select id, title, team, status from requests where id = $1",
      params: [request.id],
    }),
  ).toEqual({
    rows: [
      {
        id: request.id,
        title: "New laptop",
        team: "operations",
        status: "new",
      },
    ],
    truncated: false,
  });
});

test("query returns at most 100 rows and says that it cut the rest", async () => {
  const all = await call("query", { sql: "select generate_series(1, 101) n" });
  const exact = await call("query", {
    sql: "select generate_series(1, 100) n",
  });

  expect(all.rows).toHaveLength(100);
  expect(all.truncated).toBe(true);
  expect(exact.rows).toHaveLength(100);
  expect(exact.truncated).toBe(false);
});

test.each([
  ["several statements", "select 1; select 2", "multiple commands"],
  ["invalid SQL", "select nope from requests", "nope"],
])("query reports %s as an error", async (_, sql, message) => {
  expect((await call("query", { sql })).error).toContain(message);
});

test("schema returns columns and constraints", async () => {
  const { columns, constraints } = await call("schema");

  expect(columns).toContainEqual({
    table: "requests",
    column: "title",
    type: "text",
    nullable: false,
    default: null,
  });
  expect(constraints).toContainEqual({
    table: "requests",
    name: "requests_pkey",
    definition: "PRIMARY KEY (id)",
  });
});

test("describe-table counts and samples the created request", async () => {
  const { columns, rowCount, sample } = await call("describe-table", {
    table: "requests",
  });

  expect(columns[0]).toMatchObject({ column: "id", type: "text" });
  expect(rowCount).toBe(1);
  expect(sample).toMatchObject([{ id: request.id, title: "New laptop" }]);
});

test("describe-table samples at most 5 rows", async () => {
  await query("create table many as select generate_series(1, 6) n");

  const { rowCount, sample } = await call("describe-table", { table: "many" });
  await query("drop table many");

  expect(rowCount).toBe(6);
  expect(sample).toHaveLength(5);
});

test("describe-table quotes the name and rejects an unknown one", async () => {
  expect(await call("describe-table", { table: 'odd "name' })).toMatchObject({
    rowCount: 0,
    sample: [],
  });
  expect(
    (await call("describe-table", { table: "requests; drop table requests" }))
      .error,
  ).toContain("No table named");
});

test("db://tables lists the current tables", async () => {
  const { contents } = await client.readResource({ uri: "db://tables" });
  const [content] = contents;

  expect("text" in content && JSON.parse(content.text)).toEqual([
    { name: "notes", type: "BASE TABLE" },
    { name: 'odd "name', type: "BASE TABLE" },
    { name: "rate_limits", type: "BASE TABLE" },
    { name: "requests", type: "BASE TABLE" },
  ]);
});

// Separate, because query from @/lib/db can write.
test("a read-only database refuses a write from the query tool", async () => {
  const db = await PGlite.create("memory://");
  await db.exec("create table notes as select 1 as id");
  const reader = await connect(
    databaseServer((text, params) =>
      db.transaction(async (tx) => {
        await tx.exec("set transaction read only");
        return (await tx.query<Record<string, unknown>>(text, params)).rows;
      }),
    ),
  );

  const { error } = await call("query", { sql: "delete from notes" }, reader);
  const { rows } = await call("query", { sql: "select id from notes" }, reader);
  await reader.close();
  await db.close();

  expect(error).toContain("read-only transaction");
  expect(rows).toEqual([{ id: 1 }]);
}, 30_000);
