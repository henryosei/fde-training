import { fileURLToPath, URL } from "node:url";
import { defineConfig } from "vitest/config";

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
    env: { DATABASE_URL: "memory://" },
    // Each file starts its own database, in a hook. Many at once are slow.
    hookTimeout: 30_000,
  },
});
