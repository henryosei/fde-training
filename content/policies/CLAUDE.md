# Company policies

One policy per file. `src/lib/policies.ts` reads every `.md` file in this folder except this one. The file name is the slug: `annual-leave.md` is served at `/policies/annual-leave`. Use kebab-case, and remember that renaming a file breaks links to it.

## Front matter

Every field is required. A missing or invalid field fails the build with an error that names the file.

| Field     | Value                                                                   |
| --------- | ----------------------------------------------------------------------- |
| `title`   | The policy's name in sentence case. The page shows it as the heading    |
| `summary` | One sentence that says what the policy covers. The list page shows it   |
| `owner`   | The team that answers for it: `operations`, `finance` or `support`      |
| `updated` | The date the policy last changed, as `YYYY-MM-DD`. Change it every time |

Quote a value that contains a colon followed by a space.

```markdown
---
title: Annual leave
summary: How much paid leave you get and how to book it.
owner: operations
updated: 2026-11-02
---

## Allowance

Full-time employees get 25 days of paid leave each calendar year.
```

## Writing a policy

- Start sections at `##`. The title is already the page's `#` heading.
- Write to the reader as "you", in short sentences and plain words.
- Put the rule first, then its exceptions.
- Give exact limits, deadlines and approvers: "within 30 days", not "promptly". Leave no gap or overlap between limits.
- Name the team to ask or file a request with.
- Use a numbered list for steps in order and bullets for everything else.
- Link to a related policy, as in `[expenses policy](/policies/expenses)`, instead of repeating its rules.
- Use standard Markdown only. Tables and raw HTML do not render.
- Do not invent a rule or a number. Ask the owner when one is missing.

When you add or remove a policy, update the count in `src/lib/policies.test.ts`.
