import { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

type Query = (
  text: string,
  params?: unknown[],
) => Promise<Record<string, unknown>[]>;

const maxRows = 100;
const sampleRows = 5;

/**
 * An MCP server that lets a model look at the database. It does not check what
 * a statement does, so pass a query that runs in a read-only transaction: then
 * the database itself refuses writes.
 *
 * A query that rejects becomes a tool error with the database's message, which
 * the model can read to correct its SQL.
 */
export function databaseServer(query: Query): McpServer {
  const server = new McpServer({ name: "workbot-database", version: "0.1.0" });

  const listTables = () =>
    query(
      `select table_name as name, table_type as type
       from information_schema.tables
       where table_schema = current_schema()
       order by table_name`,
    );

  const listColumns = (table: string | null) =>
    query(
      `select table_name as "table", column_name as "column",
         data_type as type, is_nullable = 'YES' as nullable,
         column_default as "default"
       from information_schema.columns
       where table_schema = current_schema()
         and ($1::text is null or table_name = $1)
       order by table_name, ordinal_position`,
      [table],
    );

  server.registerTool(
    "query",
    {
      description: `Run one SQL statement (PostgreSQL). Returns at most ${maxRows} rows, and says when there were more. Pass values as params, for $1 to $n.`,
      inputSchema: z.object({
        sql: z.string().min(1).describe("One statement"),
        params: z
          .array(z.union([z.string(), z.number(), z.boolean(), z.null()]))
          .default([])
          .describe("Values for $1 to $n"),
      }),
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ sql, params }) => {
      // ponytail: fetches every row, then cuts. Use a cursor if a large select
      // without a limit runs out of memory.
      const rows = await query(sql, params);
      return json({
        rows: rows.slice(0, maxRows),
        truncated: rows.length > maxRows,
      });
    },
  );

  server.registerTool(
    "schema",
    {
      description:
        "List the columns and constraints (keys, uniques, checks) of every table.",
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async () => {
      const [columns, constraints] = await Promise.all([
        listColumns(null),
        query(
          `select rel.relname as "table", con.conname as name,
             pg_get_constraintdef(con.oid) as definition
           from pg_constraint con
           join pg_class rel on rel.oid = con.conrelid
           join pg_namespace ns on ns.oid = rel.relnamespace
           where ns.nspname = current_schema()
           order by rel.relname, con.conname`,
        ),
      ]);
      return json({ columns, constraints });
    },
  );

  server.registerTool(
    "describe-table",
    {
      description: `Show one table's columns, its row count and ${sampleRows} sample rows.`,
      inputSchema: z.object({ table: z.string().describe("The table's name") }),
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ table }) => {
      const columns = await listColumns(table);
      if (columns.length === 0) {
        throw new Error(
          `No table named "${table}". The schema tool lists them.`,
        );
      }
      // A name cannot be a parameter. It exists, and quoting makes it safe.
      const name = `"${table.replaceAll('"', '""')}"`;
      const [[{ count }], sample] = await Promise.all([
        query(`select count(*) as count from ${name}`),
        query(`select * from ${name} limit ${sampleRows}`),
      ]);
      return json({ columns, rowCount: Number(count), sample });
    },
  );

  server.registerResource(
    "tables",
    "db://tables",
    {
      description: "The tables and views in the database.",
      mimeType: "application/json",
    },
    async (uri) => ({
      contents: [
        {
          uri: uri.href,
          mimeType: "application/json",
          text: JSON.stringify(await listTables()),
        },
      ],
    }),
  );

  return server;
}

function json(value: unknown) {
  return { content: [{ type: "text" as const, text: JSON.stringify(value) }] };
}
