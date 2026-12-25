import { z } from "zod";

export const teams = ["operations", "finance", "support"] as const;
export const priorities = ["low", "medium", "high", "urgent"] as const;
export const statuses = ["new", "in-progress", "done"] as const;

export const teamLabels: Record<(typeof teams)[number], string> = {
  operations: "Operations",
  finance: "Finance",
  support: "Support",
};

export const priorityLabels: Record<(typeof priorities)[number], string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
  urgent: "Urgent",
};

export const statusLabels: Record<(typeof statuses)[number], string> = {
  new: "New",
  "in-progress": "In progress",
  done: "Done",
};

export const requestSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Enter a title")
    .max(120, "Use at most 120 characters"),
  details: z
    .string()
    .trim()
    .max(5000, "Use at most 5000 characters")
    .default(""),
  team: z.enum(teams, "Choose a team"),
  priority: z.enum(priorities, "Choose a priority").default("medium"),
});

/** What a caller sends: fields with a default are optional. */
export type RequestInput = z.input<typeof requestSchema>;

/** A stored request. Not named Request, which is the web standard's type. */
export type WorkRequest = z.infer<typeof requestSchema> & {
  id: string;
  status: (typeof statuses)[number];
  createdAt: Date;
};

/** Parses a query string's filters. An unknown or repeated value is ignored. */
export const requestFilterSchema = z.object({
  team: z.enum(teams).optional().catch(undefined),
  status: z.enum(statuses).optional().catch(undefined),
});

export type RequestFilter = z.infer<typeof requestFilterSchema>;

declare global {
  var workbotRequests: WorkRequest[] | undefined;
}

// On globalThis because `next dev` reloads this module on edits, which would
// empty a module-level list. Still lost on restart, and each server instance
// has its own list, until WB-17 moves requests to Postgres.
function store() {
  return (globalThis.workbotRequests ??= []);
}

/** Validates unknown input. Rejects with a ZodError if it is not a request. */
export async function createRequest(input: unknown): Promise<WorkRequest> {
  const request: WorkRequest = {
    ...requestSchema.parse(input),
    id: crypto.randomUUID(),
    status: "new",
    createdAt: new Date(),
  };
  store().push(request);
  return request;
}

/** Newest first. Leave a filter out to match every value. */
export async function listRequests({
  team,
  status,
}: RequestFilter = {}): Promise<WorkRequest[]> {
  return store()
    .filter(
      (request) =>
        (!team || request.team === team) &&
        (!status || request.status === status),
    )
    .toReversed();
}

export async function getRequest(id: string): Promise<WorkRequest | undefined> {
  return store().find((request) => request.id === id);
}

/** Returns undefined for an unknown id. Rejects an unknown status with a ZodError. */
export async function updateRequestStatus(
  id: string,
  status: unknown,
): Promise<WorkRequest | undefined> {
  const parsed = z.enum(statuses).parse(status);
  const requests = store();
  const index = requests.findIndex((request) => request.id === id);
  if (index === -1) return undefined;
  // Replaced, not mutated, so requests already handed out do not change.
  return (requests[index] = { ...requests[index], status: parsed });
}
