import type { Metadata } from "next";
import { Track } from "@/lib/analytics";
import {
  priorities,
  priorityLabels,
  teamLabels,
  teams,
} from "@/lib/request-model";
import { RequestForm } from "./request-form";

export const metadata: Metadata = {
  title: "New request",
  description: "File a request with a team.",
};

export default function NewRequestPage() {
  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-16">
      <Track path="/requests/new" event="request_form_viewed" />
      <h1 className="text-2xl font-semibold tracking-tight">New request</h1>
      <RequestForm
        teams={teams.map((value) => ({ value, label: teamLabels[value] }))}
        priorities={priorities.map((value) => ({
          value,
          label: priorityLabels[value],
        }))}
      />
    </main>
  );
}
