# WorkBot site

The public landing page for WorkBot: one page, at `/`, that tells a visitor what the product is. It is the `workbot-site` package in this pnpm workspace. The conventions in the root `AGENTS.md` apply here too.

## What it is

- One sentence that says what WorkBot is, then exactly three capabilities: requests, policies and the team console.
- Static. It renders at build time and is the same for every visitor.
- A description of features that exist. Before you add or change a claim, find the feature in the product's code in the root `src/`.

## What it is not

- Not the product. Requests, policies, admin and settings live in the root app.
- Not connected to the product. It does not import from the root `src/`, call its API or read its data. `@/` here maps to `site/src/`.
- Not a place for accounts, forms, a database, secrets or route handlers.
- Not a blog, docs site or roadmap. Do not list planned features.
- Not a user of the product's shadcn/ui components or theme. Its few colors are in `src/app/globals.css`.

## Commands

Run these from the repository root. `pnpm install` there installs both apps.

| Command                            | What it does                                    |
| ---------------------------------- | ----------------------------------------------- |
| `pnpm --filter workbot-site dev`   | Start the site at http://localhost:3001         |
| `pnpm --filter workbot-site check` | Run ESLint, `tsc` and `next build` for the site |
| `pnpm check`                       | Check the root app, then the site               |

Root Prettier formats this folder.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
