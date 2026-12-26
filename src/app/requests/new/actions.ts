"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { requestSchema } from "@/lib/request-model";
import { createRequest } from "@/lib/requests";

const fields = ["title", "details", "team", "priority"] as const;
type Field = (typeof fields)[number];

export type FormState = {
  values: Record<Field, string>;
  errors: Partial<Record<Field, string[]>>;
};

export async function submitRequest(
  _previous: FormState | null,
  formData: FormData,
): Promise<FormState> {
  const values = Object.fromEntries(
    fields.map((field) => [field, String(formData.get(field) ?? "")]),
  ) as Record<Field, string>;

  const result = requestSchema.safeParse(values);
  if (!result.success) {
    return { values, errors: z.flattenError(result.error).fieldErrors };
  }

  await createRequest(result.data);
  redirect("/requests");
}
