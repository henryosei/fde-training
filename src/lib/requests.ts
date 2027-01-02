import { z } from "zod";
import { query } from "@/lib/db";
import {
  priorities,
  requestSchema,
  requestUpdateSchema,
  statuses,
  teams,
  workRequestSchema,
  type RequestFilter,
  type WorkRequest,
} from "@/lib/request-model";

const columns = `id, title, details, team, priority, status,
  created_at as "createdAt"`;

/** Rejects with a ZodError if a stored row is not a valid request. */
async function queryRequests(
  text: string,
  params: unknown[],
): Promise<WorkRequest[]> {
  return workRequestSchema.array().parse(await query(text, params));
}

/** Validates unknown input. Rejects with a ZodError if it is not a request. */
export async function createRequest(input: unknown): Promise<WorkRequest> {
  const { title, details, team, priority } = requestSchema.parse(input);
  const [request] = await queryRequests(
    `insert into requests (id, title, details, team, priority, status)
     values ($1, $2, $3, $4, $5, 'new')
     returning ${columns}`,
    [crypto.randomUUID(), title, details, team, priority],
  );
  return request;
}

/** Newest first. Leave a filter out to match every value. */
export async function listRequests({
  team,
  status,
}: RequestFilter = {}): Promise<WorkRequest[]> {
  return queryRequests(
    `select ${columns} from requests
     where ($1::text is null or team = $1)
       and ($2::text is null or status = $2)
     order by seq desc`,
    [team ?? null, status ?? null],
  );
}

const groupSchema = workRequestSchema
  .pick({ status: true, team: true, priority: true })
  .extend({ count: z.number() });

/**
 * How many requests there are, and the 10 latest, newest first. A status, team
 * or priority that no request has counts 0. Rejects with a ZodError if a stored
 * row is not a valid request.
 */
export async function requestSummary() {
  const [rows, latest] = await Promise.all([
    query(
      `select status, team, priority, count(*)::int as count from requests
       group by status, team, priority`,
    ),
    queryRequests(
      `select ${columns} from requests order by seq desc limit 10`,
      [],
    ),
  ]);

  const summary = {
    total: 0,
    byStatus: zeros(statuses),
    byTeam: zeros(teams),
    byPriority: zeros(priorities),
    latest,
  };
  for (const row of groupSchema.array().parse(rows)) {
    summary.total += row.count;
    summary.byStatus[row.status] += row.count;
    summary.byTeam[row.team] += row.count;
    summary.byPriority[row.priority] += row.count;
  }
  return summary;
}

function zeros<Key extends string>(keys: readonly Key[]) {
  return Object.fromEntries(keys.map((key) => [key, 0])) as Record<Key, number>;
}

export async function getRequest(id: string): Promise<WorkRequest | undefined> {
  const [request] = await queryRequests(
    `select ${columns} from requests where id = $1`,
    [id],
  );
  return request;
}

/** Returns undefined for an unknown id. Rejects invalid changes with a ZodError. */
export async function updateRequest(
  id: string,
  changes: unknown,
): Promise<WorkRequest | undefined> {
  const { status } = requestUpdateSchema.parse(changes);
  const [request] = await queryRequests(
    `update requests set status = $2 where id = $1 returning ${columns}`,
    [id, status],
  );
  return request;
}
