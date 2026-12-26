// Serves the PostHog MCP server on stdio, for Claude Code and other clients:
//   node --env-file-if-exists=.env.local mcp/posthog.ts
//
// Like mcp/database.ts, Node runs this file itself, so it reads process.env
// instead of using src/lib/config.ts.
import { serveStdio } from "@modelcontextprotocol/server/stdio";
import { posthogApi, posthogServer } from "../src/mcp/posthog.ts";

const {
  POSTHOG_PROJECT_ID: projectId,
  POSTHOG_PERSONAL_KEY: key,
  POSTHOG_HOST,
} = process.env;
if (!projectId || !key) {
  // stdout carries the protocol.
  console.error("POSTHOG_PROJECT_ID and POSTHOG_PERSONAL_KEY must be set");
  process.exit(1);
}

// POSTHOG_HOST is where the app sends events, such as us.i.posthog.com.
// PostHog answers queries on the same host without the "i.".
const host = (POSTHOG_HOST || "https://us.i.posthog.com").replace(
  ".i.posthog.com",
  ".posthog.com",
);

serveStdio(() => posthogServer(posthogApi({ host, projectId, key })));
