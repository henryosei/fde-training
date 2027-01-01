# WorkBot

WorkBot is an enterprise workflow platform, built week by week in this one repository. It is a Next.js App Router app in TypeScript, styled with Tailwind CSS 4 and shadcn/ui (Base UI).

The first features are small, and each ships through its own pull request:

| Feature         | Route             | File                              |
| --------------- | ----------------- | --------------------------------- |
| Landing page    | `/`               | `src/app/page.tsx`                |
| Settings page   | `/admin/settings` | `src/app/admin/settings/page.tsx` |
| Health endpoint | `GET /api/health` | `src/app/api/health/route.ts`     |

## Commands

Use pnpm. `pnpm-lock.yaml` is the only lockfile.

| Command                             | What it does                                                                                                                                  |
| ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm install`                      | Install dependencies                                                                                                                          |
| `pnpm dev`                          | Start the dev server at http://localhost:3000                                                                                                 |
| `pnpm chat`                         | Talk to WorkBot in a terminal, with `/research <question>` and `/cost`. Stop `pnpm dev` first: only one process can use the embedded database |
| `pnpm check`                        | Run ESLint, Prettier, `tsc`, Vitest and `next build`, as CI does                                                                              |
| `pnpm lint`                         | Run ESLint only                                                                                                                               |
| `pnpm format`                       | Format every file with Prettier                                                                                                               |
| `pnpm typecheck`                    | Generate route types, then run `tsc`                                                                                                          |
| `pnpm test`                         | Run the unit tests with Vitest                                                                                                                |
| `pnpm build`                        | Build for production                                                                                                                          |
| `pnpm start`                        | Serve the production build                                                                                                                    |
| `pnpm dlx shadcn@latest add <name>` | Add a shadcn/ui component                                                                                                                     |

Claude Code setup in `.claude/`: the skills `/component`, `/api-route`, `/pre-deploy` and `/pr-review`; the reviewers `bug-hunter`, `performance-reviewer` and `security-reviewer`, which `/pr-review` runs in parallel; and a hook in `settings.json` that runs Prettier on each file changed with Edit or Write.

## Conventions

Every change must follow these.

### Where files go

- `src/app/`: routes, layouts and route handlers. A component used by only one route sits next to that route's `page.tsx`.
- `src/components/`: components shared by more than one route.
- `src/components/ui/`: shadcn/ui components. Add them with the CLI. Do not pass `--overwrite` to a component that has local edits.
- `src/lib/`: shared code that is not a component.
- `src/app/globals.css`: theme variables. Tailwind 4 has no `tailwind.config.js`.
- Import across folders with the `@/` alias, which maps to `src/`.

### Server Components by default

A Server Component renders on the server and sends no JavaScript to the browser. Every component in `src/app/` is one unless it, or a file that imports it, starts with `"use client"`.

- Add `"use client"` only for state, effects, event handlers or browser APIs.
- Put it on the smallest component that needs it, not on a page or layout.
- Fetch data in Server Components and pass the result down as props.

### One module reads `process.env`

- Only `src/lib/config.ts` may read `process.env`; everything else imports `config` from it.
- It starts with `import "server-only"`, so importing it from a Client Component fails the build. Pass a value the browser needs down as a prop, and never pass a secret.
- Validate required variables there and throw an error that names the missing one.
- List every variable in `.env.example` with a placeholder. Never commit `.env` files.

### Pull request loop

1. Branch from `main`. Keep one feature or fix per branch.
2. Make small commits with honest messages.
3. Run `pnpm check` and fix every failure. If you changed `src/lib/providers.ts`, `src/lib/research.ts`, `src/lib/chat.ts` or `src/app/api/chat/`, or upgraded a provider SDK or the AI SDK, also run `pnpm test:live`. It calls the real APIs with the keys in `.env.local` and costs money, so CI does not run it.
4. Open a pull request. GitHub Actions runs the same check.
5. Merge only when the check is green.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
