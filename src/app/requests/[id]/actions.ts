"use server";

import { refresh } from "next/cache";
import { notFound } from "next/navigation";
import { updateRequestStatus, type WorkRequest } from "@/lib/requests";

// The types are not enforced at runtime: anyone can post any arguments.
export async function changeStatus(
  id: string,
  status: WorkRequest["status"],
): Promise<void> {
  if (!(await updateRequestStatus(id, status))) notFound();
  refresh();
}
