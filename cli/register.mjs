// Lets Node run the app's modules without Next.js: finds @/ in src/, and
// replaces server-only, which throws outside a Next.js server build.
import { registerHooks } from "node:module";

registerHooks({
  resolve(specifier, context, next) {
    if (specifier === "server-only") {
      return next("next/dist/compiled/server-only/empty.js", context);
    }
    if (!specifier.startsWith("@/")) return next(specifier, context);
    const file = new URL(`../src/${specifier.slice(2)}.ts`, import.meta.url);
    return { url: file.href, format: "module-typescript", shortCircuit: true };
  },
});
