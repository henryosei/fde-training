import type { z } from "zod";

export type ErrorResponse = { error: string; issues?: z.core.$ZodIssue[] };
