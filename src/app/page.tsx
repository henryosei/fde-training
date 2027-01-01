import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";

const teams = [
  {
    name: "Operations",
    description:
      "Answers policy questions and files requests from any channel.",
  },
  {
    name: "Finance",
    description:
      "Explains invoices and expense rules, and tracks what needs approval.",
  },
  {
    name: "Support",
    description:
      "Drafts replies from the knowledge base, with sources, for a person to send.",
  },
];

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-16 sm:py-24">
      <h1 className="max-w-2xl text-4xl font-semibold tracking-tight text-balance sm:text-5xl sm:leading-none">
        An assistant for the teams that keep a company running
      </h1>
      <p className="mt-6 max-w-2xl text-lg leading-relaxed text-muted-foreground">
        WorkBot answers questions, files requests and runs workflows for
        operations, finance and support teams, and for the customers they serve.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link href="/chat" className={buttonVariants({ size: "lg" })}>
          Ask WorkBot
          <ArrowRight aria-hidden />
        </Link>
        <Link
          href="/admin/settings"
          className={cn(buttonVariants({ variant: "outline", size: "lg" }))}
        >
          Open settings
        </Link>
        {/* Route handlers need a plain link: they have no client navigation. */}
        <a
          href="/api/health"
          className={cn(buttonVariants({ variant: "outline", size: "lg" }))}
        >
          Health check
        </a>
      </div>
      <ul className="mt-20 grid gap-4 md:grid-cols-3">
        {teams.map((team) => (
          <li key={team.name}>
            <Card className="h-full">
              <CardHeader>
                <CardTitle>
                  <h2>{team.name}</h2>
                </CardTitle>
                <CardDescription>{team.description}</CardDescription>
              </CardHeader>
            </Card>
          </li>
        ))}
      </ul>
    </main>
  );
}
