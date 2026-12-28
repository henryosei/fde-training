import { readFileSync } from "node:fs";
import { defineConfig } from "vitest/config";
import unit from "./vitest.config.mts";

// Tests that call the real providers, with the keys in .env.local. They cost
// money, so only `pnpm test:live` runs them.

// ponytail: one KEY=value per line, quotes optional. No comments after a value
// and no multiline values; use parseEnv from node:util if a key needs them.
const env: Record<string, string> = {};
const file = readFileSync(new URL(".env.local", import.meta.url), "utf8");
for (const line of file.split("\n")) {
  const match = line.match(/^\s*(?:export\s+)?(\w+)\s*=\s*(.*?)\s*$/);
  if (match) env[match[1]] = match[2].replace(/^(["'])(.*)\1$/, "$2");
}

export default defineConfig({
  resolve: unit.resolve,
  test: {
    include: ["src/**/*.live.test.ts"],
    // The unit env comes last, so a live test never touches a real database.
    env: { ...env, ...unit.test?.env },
    testTimeout: 180_000,
  },
});
