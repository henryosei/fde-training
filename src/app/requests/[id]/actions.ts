"use server";

import { refresh } from "next/cache";
import { notFound } from "next/navigation";
import { track } from "@/lib/analytics";
import { type WorkRequest } from "@/lib/request-model";
import { updateRequest } from "@/lib/requests";

// The types are not enforced at runtime: anyone can post any arguments.
export async function changeStatus(
  id: string,
  status: WorkRequest["status"],
): Promise<void> {
  const request = await updateRequest(id, { status });
  if (!request) notFound();
  await track("request_status_changed", {
    requestId: request.id,
    team: request.team,
    status: request.status,
  });
  refresh();
}
