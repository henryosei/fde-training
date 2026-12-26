import { connection } from "next/server";
import { requestSchema } from "@/lib/request-model";
import { createRequest, listRequests } from "@/lib/requests";
import type { ErrorResponse } from "./types";

export async function GET() {
  // Without this the build would query the database and keep that list.
  await connection();
  return Response.json(await listRequests());
}

export async function POST(request: Request) {
  // Malformed JSON becomes undefined, which fails the schema.
  const body: unknown = await request.json().catch(() => undefined);
  const input = requestSchema.safeParse(body);
  if (!input.success) {
    return Response.json(
      {
        error: "Invalid request",
        issues: input.error.issues,
      } satisfies ErrorResponse,
      { status: 400 },
    );
  }
  return Response.json(await createRequest(input.data), { status: 201 });
}
