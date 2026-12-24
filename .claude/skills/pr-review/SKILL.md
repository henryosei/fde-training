---
name: pr-review
description: Use when reviewing a pull request or the current branch in this repository, or when the user types /pr-review, with or without a pull request number.
argument-hint: "[pull request number]"
---

# Review a pull request

Requested pull request: `$ARGUMENTS`

Three agents review the same diff in parallel, each from one angle. You merge their findings into one review.

## Steps

1. Choose the diff command and the head commit:

   |                  | Number given (`<n>`)                                   | No number              |
   | ---------------- | ------------------------------------------------------ | ---------------------- |
   | **Diff command** | `gh pr diff <n>`                                       | `git diff main...HEAD` |
   | **Head commit**  | `gh pr view <n> --json title,headRefOid`               | `git rev-parse HEAD`   |
   | **Before use**   | `git fetch origin pull/<n>/head`, so files can be read | Nothing                |

   If the argument is not a number, or a `gh` or `git fetch` command fails, show the problem and stop. Do not review something else. Do not check out the branch: the user may have uncommitted work.

2. Run the diff command once with `--name-only` added. If it lists no files, say there is nothing to review and stop. Without a number, mention that uncommitted changes are not included.

3. Launch `bug-hunter`, `performance-reviewer` and `security-reviewer` in one message, so they run in parallel. Give each the same prompt, with the values filled in:

   ```text
   Review this change.
   Diff command: <diff command>
   Head commit: <full SHA>
   Run the diff command yourself.
   ```

   Do not paste the diff or add your opinion of the change.

4. Wait for all three. If one fails, retry it once. If it fails again, name the missing angle in the verdict.

5. Merge the findings:
   - Combine findings that share a root cause. Keep the highest severity and name every agent that found it.
   - Check each finding against `git show <head commit>:<path>`. Correct wrong line numbers, and drop a finding the code does not support.

6. Reply with the review below. Do not post it to GitHub or change code unless the user asks.

## Review format

Group by severity in this order, and leave out empty groups. The verdict comes last.

```markdown
# Review: <pull request title and number, or branch name>

## Critical

- **<Short title>** `path/to/file.ts:line` (<agents that found it>)
  <The problem, and what triggers it.>
  Fix: <one line>

## High

## Medium

## Low

## Verdict

**<Request changes | Approve with comments | Approve>**: <one sentence with the main reason.>
```

| Findings             | Verdict               |
| -------------------- | --------------------- |
| Any Critical or High | Request changes       |
| Only Medium or Low   | Approve with comments |
| None                 | Approve               |

With no findings, write "No findings." above the verdict. If an angle is missing, never write Approve: say the review is incomplete. If you dropped findings, list each with its reason just above the verdict.
