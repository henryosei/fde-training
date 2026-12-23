import { connection } from "next/server";
import { config } from "@/lib/config";

export async function GET() {
  // Without this the response is prerendered at build time and proves nothing.
  await connection();
  return Response.json(
    { status: "ok", commit: config.commit },
    { headers: { "Cache-Control": "no-store" } },
  );
}
