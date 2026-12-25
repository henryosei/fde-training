import type { Metadata } from "next";
import Link from "next/link";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { listPolicies } from "@/lib/policies";

export const metadata: Metadata = {
  title: "Policies",
  description: "Every company policy.",
};

export default function PoliciesPage() {
  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-16">
      <h1 className="text-2xl font-semibold tracking-tight">Policies</h1>
      <ul className="mt-8 grid gap-4 md:grid-cols-2">
        {listPolicies().map((policy) => (
          <li key={policy.slug}>
            <Card className="h-full">
              <CardHeader>
                <CardTitle>
                  <h2>
                    <Link
                      href={`/policies/${policy.slug}`}
                      className="underline-offset-4 hover:underline"
                    >
                      {policy.title}
                    </Link>
                  </h2>
                </CardTitle>
                <CardDescription>{policy.summary}</CardDescription>
              </CardHeader>
            </Card>
          </li>
        ))}
      </ul>
    </main>
  );
}
