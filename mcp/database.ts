// Serves the database MCP server on stdio, for Claude Code and other clients:
//   node --env-file-if-exists=.env.local mcp/database.ts
//
// Node runs this file itself, without Next.js. So it cannot use the @/ alias or
// src/lib/config.ts, and it is the one other place that reads process.env.
import { serveStdio } from "@modelcontextprotocol/server/stdio";
import postgres from "postgres";
import { databaseServer } from "../src/mcp/database.ts";

const url = process.env.DATABASE_URL;
if (!url || !/^postgres(ql)?:\/\//.test(url)) {
  // Not the embedded database: only one process at a time can open it.
  console.error("DATABASE_URL must be set to a postgres:// URL");
  process.exit(1);
}

const sql = postgres(url, {
  // stdout carries the protocol, and postgres.js logs notices there by default.
  onnotice: (notice) => console.error(notice.message),
});

serveStdio(() =>
  databaseServer((text, params = []) =>
    // Postgres refuses writes in this transaction. A read-only default for the
    // connection would not do: a statement could switch it off.
    sql.begin("read only", async (tx) => [
      // simple: false rejects several statements, such as "commit; delete ...".
      ...(await tx.unsafe(text, params as never[], { simple: false })),
    ]),
  ),
);

// Open connections would keep the process alive after the client leaves.
process.stdin.once("close", () => void sql.end({ timeout: 5 }));
