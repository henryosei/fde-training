#!/usr/bin/env bash
# Reports whether the repository is ready to deploy. Changes no source files.
# Works with the bash 3.2 that macOS ships.
cd "$(dirname "$0")/../../.." || exit 1

logs=$(mktemp -d) || exit 1
trap 'rm -rf "$logs"' EXIT

# `pnpm typecheck` is `next typegen && tsc --noEmit`; tsc alone fails on a
# fresh checkout because the generated route types are missing.
pnpm typecheck >"$logs/types" 2>&1 &
types_pid=$!
pnpm exec vitest run >"$logs/tests" 2>&1 &
tests_pid=$!

failed=0
summary=""

record() { # name, exit status, output to show on failure
  if [ "$2" -eq 0 ]; then
    summary="${summary}PASS  $1"$'\n'
  else
    failed=1
    summary="${summary}FAIL  $1"$'\n'
    printf -- '--- %s\n%s\n\n' "$1" "$3"
  fi
}

wait "$types_pid"
record "Types" $? "$(cat "$logs/types")"
wait "$tests_pid"
record "Tests" $? "$(cat "$logs/tests")"

# grep exits 0 on a match, 1 on none, and 2 on an error, which must not pass.
matches=$(grep -rnE 'console\.log' src \
  --include='*.ts' --include='*.tsx' --include='*.js' --include='*.jsx' \
  --include='*.mjs' --include='*.mts' 2>&1)
[ $? -eq 1 ]
record "console.log" $? "$matches"

# An uncommented NAME= line in .env.example is required. A commented one is
# optional, which is how .env.example marks variables that have fallbacks.
is_set() {
  [ -n "$(printenv "$1")" ] && return 0
  for file in .env.production.local .env.local .env.production .env; do
    [ -f "$file" ] || continue
    # Needs a value: NAME=, NAME="" and NAME= # comment all count as unset.
    grep -qE "^[[:space:]]*(export[[:space:]]+)?$1[[:space:]]*=[[:space:]]*(\"[^\"]|'[^']|[^\"'#[:space:]])" "$file" && return 0
  done
  return 1
}

names() { # regex for what may precede NAME=
  sed -nE "s/^$1(export[[:space:]]+)?([A-Za-z_][A-Za-z0-9_]*)[[:space:]]*=.*/\2/p" .env.example
}

if [ -f .env.example ]; then
  missing=""
  required=0
  for name in $(names '[[:space:]]*'); do
    required=$((required + 1))
    is_set "$name" || missing="${missing}not set: $name"$'\n'
  done
  [ -z "$missing" ]
  record "Environment ($required required)" $? "$missing"
  for name in $(names '[[:space:]]*#[[:space:]]*'); do
    is_set "$name" || echo "note: optional variable not set: $name"
  done
else
  record "Environment" 1 ".env.example not found"
fi

printf '\n%s' "$summary"
if [ "$failed" -eq 0 ]; then echo "RESULT: PASS"; else echo "RESULT: FAIL"; fi
exit "$failed"
