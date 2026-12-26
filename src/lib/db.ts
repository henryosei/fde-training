import { mkdir } from "node:fs/promises";
import postgres from "postgres";
import { config } from "@/lib/config";
import { schema } from "@/lib/schema";

type Row = Record<string, unknown>;
type Query = (text: string, params: unknown[]) => Promise<Row[]>;

declare global {
  var workbotDb: Promise<Query> | undefined;
}

/**
 * Runs one SQL statement and returns its rows. Pass values as params, for $1
 * to $n, and never put them in the text. A bigint column, such as count(*),
 * comes back as a string.
 */
export async function query<T = Row>(
  text: string,
  params: unknown[] = [],
): Promise<T[]> {
  // Opened by the first query, so `next build` never opens the database. On
  // globalThis because `next dev` reloads this module on edits, and only one
  // PGlite can use a folder at a time.
  const db = (globalThis.workbotDb ??= open(config.databaseUrl).catch(
    (error) => {
      // So that the next query tries again.
      globalThis.workbotDb = undefined;
      throw error;
    },
  ));
  return (await (
    await db
  )(text, params)) as T[];
}

async function open(url: string | undefined): Promise<Query> {
  if (url && /^postgres(ql)?:\/\//.test(url)) return openPostgres(url);
  if (!url || url === "memory://") return openPglite(url);
  // Leaves out the value, which can hold a password.
  throw new Error("DATABASE_URL must start with postgres://, or be memory://");
}

async function openPostgres(url: string): Promise<Query> {
  // Without onnotice, every "already exists, skipping" goes to the console.
  const sql = postgres(url, { onnotice: () => {} });
  try {
    await sql.begin(async (tx) => {
      // Instances that start together take turns: two that run `create table
      // if not exists` at the same moment can fail. The number is arbitrary.
      await tx`select pg_advisory_xact_lock(7239001)`;
      for (const statement of schema) await tx.unsafe(statement);
    });
  } catch (error) {
    await sql.end({ timeout: 0 });
    throw error;
  }
  // simple: false makes Postgres reject text that holds several statements.
  return async (text, params) => [
    ...(await sql.unsafe(text, params as never[], { simple: false })),
  ];
}

async function openPglite(url = ".data/pg"): Promise<Query> {
  // Loaded here because a deployment that uses Postgres never needs it.
  const { PGlite, types } = await import("@electric-sql/pglite");
  if (url !== "memory://") await mkdir(url, { recursive: true });
  const db = await PGlite.create(url, {
    // As postgres.js does. The default is a number or a BigInt, by size.
    parsers: { [types.INT8]: (value) => value },
  });
  for (const statement of schema) await db.exec(statement);
  return async (text, params) => (await db.query<Row>(text, params)).rows;
}
