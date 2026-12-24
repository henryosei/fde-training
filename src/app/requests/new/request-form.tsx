"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { submitRequest, type FormState } from "./actions";

type Option = { value: string; label: string };

// Options are props because importing them from @/lib/requests would send Zod
// and the request store to the browser.
export function RequestForm({
  teams,
  priorities,
}: {
  teams: Option[];
  priorities: Option[];
}) {
  const [state, formAction, pending] = useActionState(submitRequest, null);

  function field(name: keyof FormState["values"], initial = "") {
    const invalid = Boolean(state?.errors[name]);
    return {
      id: name,
      name,
      defaultValue: state?.values[name] ?? initial,
      "aria-invalid": invalid,
      "aria-describedby": invalid ? `${name}-error` : undefined,
    };
  }

  const team = field("team");
  const priority = field("priority", "medium");

  // noValidate: the server's messages replace the browser's one-at-a-time ones.
  return (
    <form action={formAction} noValidate className="mt-8 grid max-w-xl gap-6">
      <div className="grid gap-2">
        <label htmlFor="title" className="text-sm font-medium">
          Title
        </label>
        <Input {...field("title")} required />
        <FieldError name="title" state={state} />
      </div>
      <div className="grid gap-2">
        <label htmlFor="details" className="text-sm font-medium">
          Details{" "}
          <span className="font-normal text-muted-foreground">(optional)</span>
        </label>
        <Textarea {...field("details")} rows={6} />
        <FieldError name="details" state={state} />
      </div>
      <div className="grid gap-6 sm:grid-cols-2">
        <div className="grid content-start gap-2">
          <label htmlFor="team" className="text-sm font-medium">
            Team
          </label>
          {/* Keyed because React's reset after an action ignores a select's
              new defaultValue. */}
          <NativeSelect
            key={team.defaultValue}
            {...team}
            required
            className="w-full"
          >
            <NativeSelectOption value="">Choose a team</NativeSelectOption>
            <Options options={teams} />
          </NativeSelect>
          <FieldError name="team" state={state} />
        </div>
        <div className="grid content-start gap-2">
          <label htmlFor="priority" className="text-sm font-medium">
            Priority
          </label>
          <NativeSelect
            key={priority.defaultValue}
            {...priority}
            className="w-full"
          >
            <Options options={priorities} />
          </NativeSelect>
          <FieldError name="priority" state={state} />
        </div>
      </div>
      <Button type="submit" size="lg" disabled={pending} className="w-fit">
        {pending ? "Submitting…" : "Submit request"}
      </Button>
    </form>
  );
}

function Options({ options }: { options: Option[] }) {
  return options.map(({ value, label }) => (
    <NativeSelectOption key={value} value={value}>
      {label}
    </NativeSelectOption>
  ));
}

function FieldError({
  name,
  state,
}: {
  name: keyof FormState["errors"];
  state: FormState | null;
}) {
  const message = state?.errors[name]?.[0];
  return message ? (
    <p id={`${name}-error`} role="alert" className="text-sm text-destructive">
      {message}
    </p>
  ) : null;
}
