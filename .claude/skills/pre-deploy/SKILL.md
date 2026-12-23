---
name: pre-deploy
description: Use when checking whether this repository is ready to deploy, before a release or production deployment, or when the user types /pre-deploy.
allowed-tools: Bash(bash .claude/skills/pre-deploy/check.sh)
---

# Pre-deploy check

Run this from the repository root:

```sh
bash .claude/skills/pre-deploy/check.sh
```

It runs every check even when one fails, prints a summary, and exits 1 if any check failed.

## Report

Start with **PASS** or **FAIL**, taken from the script's `RESULT` line. Then give a table with one row per check: Types, Tests, console.log, Environment. Under it, list each failure with its `file:line` or variable name and the likely fix. Include any `note:` lines.

This command only reports. Offer to fix failures, and wait for the user's answer before editing. Never print the value of an environment variable.

The environment check covers this machine: the shell and the local `.env` files. Variables set only in the hosting provider are not visible to it, so say that when a variable is reported missing.
