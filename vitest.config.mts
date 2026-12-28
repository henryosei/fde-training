import { fileURLToPath, URL } from "node:url";
import { configDefaults, defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      // The real one throws outside a Next.js server build.
      "server-only": fileURLToPath(
        new URL(
          "./node_modules/next/dist/compiled/server-only/empty.js",
          import.meta.url,
        ),
      ),
    },
  },
  test: {
    // These call real providers. See vitest.live.config.ts.
    exclude: [...configDefaults.exclude, "src/**/*.live.test.ts"],
    env: { DATABASE_URL: "memory://" },
    // Each file starts its own database, in a hook. Many at once are slow.
    hookTimeout: 30_000,
  },
});
