---
name: component
description: Use when creating a new React component in this repository, or when the user types /component with a component name.
argument-hint: <name>
---

# Create a component

Requested component: `$ARGUMENTS`

If no name is given, ask for one and stop.

## Steps

1. Read `AGENTS.md` at the repository root. Its conventions win over this file.
2. Read one or two existing components near the target, and `src/components/site-header.test.tsx` for the test style.
3. Pick the path. The file is kebab-case and the export is PascalCase: `StatusPill` lives in `status-pill.tsx`.

   | Component                                         | Folder                                  |
   | ------------------------------------------------- | --------------------------------------- |
   | Used by one route the user named                  | Next to that route's `page.tsx`         |
   | Shared, or no route named                         | `src/components/`                       |
   | A stock shadcn/ui component (dialog, input, tabs) | Add it with the shadcn CLI, not by hand |

4. If the component or test file already exists, show it and ask before changing it.
5. Write the component as a named function export. Keep it a Server Component unless it needs state, effects, event handlers or browser APIs. Reuse `src/components/ui/` and theme colors.
6. Write `<file>.test.tsx` beside it: one Vitest test that renders with `renderToStaticMarkup` from `react-dom/server` and checks visible output. This needs no new packages.
7. Look for an `index.ts` or `index.tsx` that re-exports its folder, starting in the component's folder and going up to `src/`. If one exists, add the export to the nearest one in its existing style. If none exists, the project does not use barrel files: skip this step and do not create one.
8. Run both checks and fix failures in the new files:

   ```sh
   pnpm exec vitest run <test file>
   pnpm exec eslint <both files> && pnpm exec prettier --check <both files> && pnpm typecheck
   ```

## Scope

Build what the name and the user's words describe. When the name alone leaves props or content open, write the smallest version that renders, with `children` for the content, and say what is left to fill in. Do not add the component to a page unless asked.

## Report

List the files created, the barrel file updated or "no barrel file", and the result of each check.
