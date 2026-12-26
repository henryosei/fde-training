"use server";

import { refresh } from "next/cache";
import { notFound } from "next/navigation";
import { type WorkRequest } from "@/lib/request-model";
import { updateRequest } from "@/lib/requests";

// The types are not enforced at runtime: anyone can post any arguments.
export async function changeStatus(
  id: string,
  status: WorkRequest["status"],
): Promise<void> {
  if (!(await updateRequest(id, { status }))) notFound();
  refresh();
}
