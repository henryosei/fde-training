import type { Metadata } from "next";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { config } from "@/lib/config";

export const metadata: Metadata = {
  title: "Settings",
  description: "Settings for this WorkBot deployment.",
};

export default function SettingsPage() {
  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-16">
      <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
      <Card className="mt-8 max-w-xl">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <h2>Deployment</h2>
            <Badge variant="secondary">{config.env}</Badge>
          </CardTitle>
          <CardDescription>
            The environment this instance runs in and the commit it serves.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <dl className="flex gap-8">
            <dt className="text-muted-foreground">Commit</dt>
            <dd className="font-mono">{config.commit}</dd>
          </dl>
        </CardContent>
      </Card>
    </main>
  );
}
