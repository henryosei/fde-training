import { z } from "zod";

export const teams = ["it", "hr", "finance", "operations"] as const;
export const priorities = ["low", "medium", "high", "urgent"] as const;
export const statuses = ["new", "in-progress", "done"] as const;

export const requestSchema = z.object({
  title: z.string().trim().min(1, "Enter a title").max(120),
  details: z.string().trim().max(5000).default(""),
  team: z.enum(teams),
  priority: z.enum(priorities).default("medium"),
});

/** What a caller sends: fields with a default are optional. */
export type RequestInput = z.input<typeof requestSchema>;

/** A stored request. Not named Request, which is the web standard's type. */
export type WorkRequest = z.infer<typeof requestSchema> & {
  id: string;
  status: (typeof statuses)[number];
  createdAt: Date;
};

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

/** Newest first. */
export async function listRequests(): Promise<WorkRequest[]> {
  return store().toReversed();
}
