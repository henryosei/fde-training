import { connection } from "next/server";
import { config } from "@/lib/config";
import { query } from "@/lib/db";

const timeoutMs = 5000;

export async function GET() {
  // Without this the response is prerendered at build time and proves nothing.
  await connection();
  const reachable = await databaseAnswers();
  return Response.json(
    {
      status: reachable ? "ok" : "error",
      database: reachable ? "ok" : "unreachable",
      commit: config.commit,
    },
    {
      status: reachable ? 200 : 503,
      headers: { "Cache-Control": "no-store" },
    },
  );
}

async function databaseAnswers(): Promise<boolean> {
  let timer: NodeJS.Timeout | undefined;
  try {
    // A host that drops packets never answers, so a failed query is not enough.
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(
        () => reject(new Error(`No answer in ${timeoutMs} ms`)),
        timeoutMs,
      );
    });
    await Promise.race([query("select 1"), timeout]);
    return true;
  } catch (error) {
    // Only in the server's log: the message can name the host and the user.
    console.error("Health check: database unreachable", error);
    return false;
  } finally {
    clearTimeout(timer);
  }
}
