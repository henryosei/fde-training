---
name: api-route
description: Use when creating a new API route, endpoint or route handler in this repository, or when the user types /api-route with a route name.
argument-hint: <name>
---

# Create an API route

Requested route: `$ARGUMENTS`

If no name is given, ask for one and stop.

## Steps

1. Read `AGENTS.md` at the repository root, then `node_modules/next/dist/docs/app/getting-started/route-handlers.md`. They win over this file.
2. Pick the path: `src/app/api/<name>/route.ts`, in kebab-case. An operation on one item goes in `src/app/api/<name>/[id]/route.ts`. If the file exists, show it and ask before changing it.
3. Settle the methods, fields and data source from the user's words and the code in `src/lib/`. If the fields or the data source are still unknown, ask once. Do not invent a store or a database.
4. If `zod` is not in `package.json`, run `pnpm add zod`. It may already import without being listed, because another package brings it in; list it anyway.
5. Write `src/app/api/<name>/types.ts`: the Zod schemas, the request types inferred from them, and the response types. The `[id]` route imports from the same file.
6. Write the handlers. Validate every input with Zod `safeParse`: body, query string and path parameters.
7. Write `route.test.ts` beside the handler. Call the handlers directly with a `Request`, and cover success plus each error status the route can return.
8. Run the checks and fix failures in the new files:

   ```sh
   pnpm exec vitest run src/app/api/<name>
   pnpm exec eslint src/app/api/<name> && pnpm exec prettier --check src/app/api/<name> && pnpm typecheck
   ```

## Status codes

| Status | When                                                                           |
| ------ | ------------------------------------------------------------------------------ |
| 400    | Input fails its schema, or the body is not valid JSON                          |
| 404    | Input is valid but the resource does not exist                                 |
| 409    | The request conflicts with current state, such as a duplicate or stale version |

Return only the statuses the route can produce. Let unexpected errors throw: Next.js answers 500, and a catch-all would hide the bug or mislabel it as 400. Error bodies have the shape `{ error: string }`, with `issues` added for validation failures.

## Example

`createProject` and `DuplicateNameError` stand for whatever the real data source provides.

```ts
// src/app/api/projects/types.ts
import { z } from "zod";

export const createProjectSchema = z.object({
  name: z.string().trim().min(1),
});

export type CreateProjectRequest = z.infer<typeof createProjectSchema>;
export type ProjectResponse = { id: string; name: string };
export type ErrorResponse = { error: string; issues?: z.core.$ZodIssue[] };
```

```ts
// src/app/api/projects/route.ts
import { createProject, DuplicateNameError } from "@/lib/projects";
import {
  createProjectSchema,
  type ErrorResponse,
  type ProjectResponse,
} from "./types";

export async function POST(request: Request) {
  // Malformed JSON becomes undefined, which fails the schema.
  const body: unknown = await request.json().catch(() => undefined);
  const input = createProjectSchema.safeParse(body);
  if (!input.success) {
    return Response.json(
      {
        error: "Invalid request",
        issues: input.error.issues,
      } satisfies ErrorResponse,
      { status: 400 },
    );
  }

  try {
    const project = await createProject(input.data);
    return Response.json(project satisfies ProjectResponse, { status: 201 });
  } catch (error) {
    if (error instanceof DuplicateNameError) {
      return Response.json(
        { error: "Name already in use" } satisfies ErrorResponse,
        { status: 409 },
      );
    }
    throw error;
  }
}
```

In a dynamic route, type the second argument as `RouteContext<"/api/projects/[id]">`, a global that `pnpm typecheck` generates, and `await ctx.params` before validating it.

## Report

List the files created, each method with the statuses it returns, whether `zod` was added, and the result of each check. Say if the route has no authentication.
