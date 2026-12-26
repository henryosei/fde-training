import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Markdown from "react-markdown";
import { getPolicy, listPolicies } from "@/lib/policies";
import { teamLabels } from "@/lib/request-model";

// Without this an unknown slug shows the 404 page with status 200, because
// Next.js would send the page shell before notFound() runs.
export const ensureStatic = "navigation";

export function generateStaticParams() {
  return listPolicies().map(({ slug }) => ({ slug }));
}

export async function generateMetadata({
  params,
}: PageProps<"/policies/[slug]">): Promise<Metadata> {
  const policy = getPolicy((await params).slug);
  if (!policy) notFound();
  return { title: policy.title, description: policy.summary };
}

export default async function PolicyPage({
  params,
}: PageProps<"/policies/[slug]">) {
  const policy = getPolicy((await params).slug);
  if (!policy) notFound();

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-16">
      <Link
        href="/policies"
        className="text-sm text-muted-foreground hover:underline"
      >
        All policies
      </Link>
      <h1 className="mt-4 text-2xl font-semibold tracking-tight">
        {policy.title}
      </h1>
      <p className="mt-2 text-sm text-muted-foreground">
        {teamLabels[policy.owner]} · Updated{" "}
        <time dateTime={policy.updated}>{policy.updated}</time>
      </p>
      <article className="mt-8 max-w-2xl space-y-4 leading-relaxed [&_a]:underline [&_a]:underline-offset-4 [&_h2]:mt-8 [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:tracking-tight [&_ol]:list-decimal [&_ol]:space-y-1 [&_ol]:pl-6 [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-6">
        <Markdown>{policy.body}</Markdown>
      </article>
    </main>
  );
}
