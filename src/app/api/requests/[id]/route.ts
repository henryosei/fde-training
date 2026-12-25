import { getRequest } from "@/lib/requests";
import type { ErrorResponse } from "../types";

export async function GET(
  _request: Request,
  { params }: RouteContext<"/api/requests/[id]">,
) {
  const { id } = await params;
  const request = await getRequest(id);
  if (!request) {
    return Response.json(
      { error: "Request not found" } satisfies ErrorResponse,
      { status: 404 },
    );
  }
  return Response.json(request);
}
