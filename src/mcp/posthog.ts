import { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

/**
 * Calls PostHog's private API and returns the parsed JSON. The path is relative
 * to the project, such as "query/". Sends a POST when there is a body, a GET
 * when not. Must reject when PostHog answers with an error.
 */
type Api = (path: string, body?: unknown) => Promise<unknown>;

const maxResults = 100;
const annotations = { readOnlyHint: true, openWorldHint: true };

const eventName = z
  .string()
  .min(1)
  .describe("Exact event name, such as request_submitted");
const time = z.iso.datetime({ offset: true });

const queryResponse = z.object({ results: z.array(z.array(z.unknown())) });
const properties = z.record(z.string(), z.unknown());
const eventRow = z.tuple([
  z.string(),
  z.string(),
  z.coerce.number(),
  // A query returns properties as JSON text.
  z.preprocess(
    (value) => (typeof value === "string" ? JSON.parse(value) : value),
    properties,
  ),
]);
const firedRow = z.tuple([z.coerce.number(), z.coerce.number()]);
const definitionsResponse = z.object({
  next: z.string().nullable(),
  results: z.array(
    z.object({ name: z.string(), last_seen_at: z.string().nullable() }),
  ),
});

/**
 * An Api for one project. The host is the private one, such as
 * https://us.posthog.com, not the us.i.posthog.com that receives events. The
 * key is a personal API key that can read queries and event definitions.
 */
export function posthogApi(options: {
  host: string;
  projectId: string;
  key: string;
}): Api {
  const project = new URL(
    `/api/projects/${encodeURIComponent(options.projectId)}/`,
    options.host,
  );
  return async (path, body) => {
    const response = await fetch(new URL(path, project), {
      method: body === undefined ? "GET" : "POST",
      headers: {
        Authorization: `Bearer ${options.key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(30_000),
    });
    if (!response.ok) {
      // The body says why, such as which scope the key lacks.
      const reason = (await response.text()).slice(0, 500);
      throw new Error(`PostHog answered ${response.status}: ${reason}`);
    }
    return response.json();
  };
}

/**
 * An MCP server that lets a model check what PostHog captured. It returns only
 * the properties this app sent, without the $ ones that belong to PostHog.
 */
export function posthogServer(api: Api): McpServer {
  const server = new McpServer({ name: "workbot-posthog", version: "0.1.0" });

  /** Runs HogQL. Input goes in values, for {name}, and never in the text. */
  async function query(text: string, values: Record<string, unknown>) {
    const response = await api("query/", {
      query: { kind: "HogQLQuery", query: text, values },
      // The default may answer from a cache, and miss an event just captured.
      refresh: "force_blocking",
    });
    return queryResponse.parse(response).results;
  }

  server.registerTool(
    "get-events",
    {
      description: `List captured events, newest first, with their properties. Returns at most ${maxResults}, and says when there were more. Leaves out PostHog's own properties, whose names start with $.`,
      inputSchema: z.object({
        event: eventName.optional(),
        visitor: z
          .string()
          .min(1)
          .optional()
          .describe("The visitor's id: PostHog's distinct_id"),
        after: time
          .optional()
          .describe("Start, such as 2026-01-31T09:00:00Z. Default: 24h ago"),
        before: time.optional().describe("End, not included. Default: no end"),
      }),
      annotations,
    },
    async ({ event, visitor, after, before }) => {
      // PostHog reads a date string in the project's timezone, so times are
      // sent and returned as Unix seconds.
      const conditions = [
        "timestamp >= fromUnixTimestamp({after})",
        before && "timestamp < fromUnixTimestamp({before})",
        event && "event = {event}",
        visitor && "distinct_id = {visitor}",
      ].filter(Boolean);
      const rows = await query(
        `select event, distinct_id, toUnixTimestamp(timestamp), properties
         from events
         where ${conditions.join(" and ")}
         order by timestamp desc
         limit ${maxResults + 1}`,
        {
          after: after
            ? Math.floor(Date.parse(after) / 1000)
            : Math.floor(Date.now() / 1000) - 24 * 60 * 60,
          ...(before && { before: Math.ceil(Date.parse(before) / 1000) }),
          ...(event && { event }),
          ...(visitor && { visitor }),
        },
      );
      const events = z.array(eventRow).parse(rows.slice(0, maxResults));
      return text(
        JSON.stringify({
          events: events.map(([name, distinctId, seconds, sent]) => ({
            event: name,
            visitor: distinctId,
            timestamp: isoTime(seconds),
            properties: withoutPosthogProperties(sent),
          })),
          truncated: rows.length > maxResults,
        }),
      );
    },
  );

  server.registerTool(
    "get-event-definitions",
    {
      description: `List the event names PostHog has seen, and when it last saw each. Returns at most ${maxResults}, and says when there were more.`,
      annotations,
    },
    async () => {
      const { next, results } = definitionsResponse.parse(
        await api(`event_definitions/?limit=${maxResults}`),
      );
      return text(
        JSON.stringify({
          definitions: results.map(({ name, last_seen_at }) => ({
            name,
            lastSeenAt: last_seen_at,
          })),
          truncated: next !== null,
        }),
      );
    },
  );

  server.registerTool(
    "check-event-fired",
    {
      description:
        "Answer in one sentence whether an event was captured in the last N minutes. PostHog can take a minute or so to show a new event, so check again before you conclude that it is missing.",
      inputSchema: z.object({
        event: eventName,
        minutes: z
          .number()
          .int()
          .min(1)
          .max(30 * 24 * 60)
          .default(10)
          .describe("How many minutes to look back"),
      }),
      annotations,
    },
    async ({ event, minutes }) => {
      const rows = await query(
        `select count(), toUnixTimestamp(max(timestamp))
         from events
         where event = {event}
           and timestamp >= now() - toIntervalMinute({minutes})`,
        { event, minutes },
      );
      const [count, latest] = firedRow.parse(rows[0]);
      const period = minutes === 1 ? "minute" : `${minutes} minutes`;
      return text(
        count > 0
          ? `Yes, ${event} was captured ${count === 1 ? "once" : `${count} times`} in the last ${period}, most recently at ${isoTime(latest)}.`
          : `No, ${event} was not captured in the last ${period}.`,
      );
    },
  );

  return server;
}

function withoutPosthogProperties(sent: z.infer<typeof properties>) {
  return Object.fromEntries(
    Object.entries(sent).filter(([name]) => !name.startsWith("$")),
  );
}

function isoTime(seconds: number) {
  return new Date(seconds * 1000).toISOString();
}

function text(value: string) {
  return { content: [{ type: "text" as const, text: value }] };
}
