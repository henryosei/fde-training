import "server-only";

// The only module that reads process.env. Vercel sets the first two variables on
// its deployments; the fallbacks apply on your machine. `||` also covers "".
export const config = {
  env: process.env.VERCEL_ENV || "development",
  commit: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) || "local",
  /** Undefined turns analytics off. */
  posthogKey: process.env.POSTHOG_KEY || undefined,
  posthogHost: process.env.POSTHOG_HOST || "https://us.i.posthog.com",
  /**
   * Undefined on your machine means the embedded database. A deployment cannot
   * keep files, so there it is required. Checked on use, not on import, so
   * that pages without data still work.
   */
  get databaseUrl() {
    const url = process.env.DATABASE_URL || undefined;
    if (!url && config.env !== "development") {
      throw new Error("DATABASE_URL is not set");
    }
    return url;
  },
  /** Undefined leaves out the web_search tool. */
  braveSearchKey: process.env.BRAVE_SEARCH_API_KEY || undefined,
  /** Checked on use, so the app runs with a key for only one provider. */
  get anthropicApiKey() {
    return required("ANTHROPIC_API_KEY", process.env.ANTHROPIC_API_KEY);
  },
  get openaiApiKey() {
    return required("OPENAI_API_KEY", process.env.OPENAI_API_KEY);
  },
  /** Whose model answers in the chat. */
  get chatProvider() {
    const name = process.env.CHAT_PROVIDER || "anthropic";
    if (name !== "anthropic" && name !== "openai") {
      throw new Error('CHAT_PROVIDER must be "anthropic" or "openai"');
    }
    return name;
  },
  /** Undefined means the provider's default model. */
  get chatModel() {
    return process.env.CHAT_MODEL || undefined;
  },
};

function required(name: string, value: string | undefined) {
  if (!value) throw new Error(`${name} is not set`);
  return value;
}
