import { z } from "zod";

// What a request is. Holds no database code, so Client Components may import
// it. The functions that store and find requests are in @/lib/requests.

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

export const workRequestSchema = requestSchema.extend({
  id: z.string(),
  status: z.enum(statuses),
  createdAt: z.date(),
});

/** A stored request. Not named Request, which is the web standard's type. */
export type WorkRequest = z.infer<typeof workRequestSchema>;

/** What may change after a request is filed. */
export const requestUpdateSchema = workRequestSchema.pick({ status: true });

/** Parses a query string's filters. An unknown or repeated value is ignored. */
export const requestFilterSchema = z.object({
  team: z.enum(teams).optional().catch(undefined),
  status: z.enum(statuses).optional().catch(undefined),
});

export type RequestFilter = z.infer<typeof requestFilterSchema>;
