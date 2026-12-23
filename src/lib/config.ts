import "server-only";

// The only module that reads process.env. Vercel sets both variables on its
// deployments; the fallbacks apply on your machine. `||` also covers "".
export const config = {
  env: process.env.VERCEL_ENV || "development",
  commit: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) || "local",
};
