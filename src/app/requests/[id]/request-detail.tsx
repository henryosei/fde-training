import {
  PriorityBadge,
  StatusBadge,
  TeamBadge,
} from "@/components/request-badges";
import type { WorkRequest } from "@/lib/request-model";

// A fixed time zone, because the server does not know the reader's.
const dateFormat = new Intl.DateTimeFormat("en", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "UTC",
});

export function RequestDetail({ request }: { request: WorkRequest }) {
  return (
    <article>
      <h1 className="text-2xl font-semibold tracking-tight wrap-anywhere">
        {request.title}
      </h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Filed{" "}
        <time dateTime={request.createdAt.toISOString()}>
          {dateFormat.format(request.createdAt)} UTC
        </time>
      </p>
      <dl className="mt-6 flex flex-wrap gap-x-10 gap-y-4 text-sm">
        <div>
          <dt className="mb-1 text-muted-foreground">Team</dt>
          <dd>
            <TeamBadge team={request.team} />
          </dd>
        </div>
        <div>
          <dt className="mb-1 text-muted-foreground">Priority</dt>
          <dd>
            <PriorityBadge priority={request.priority} />
          </dd>
        </div>
        <div>
          <dt className="mb-1 text-muted-foreground">Status</dt>
          <dd>
            <StatusBadge status={request.status} />
          </dd>
        </div>
      </dl>
      <h2 className="mt-10 text-lg font-semibold tracking-tight">Details</h2>
      {request.details ? (
        <p className="mt-2 wrap-anywhere whitespace-pre-wrap">
          {request.details}
        </p>
      ) : (
        <p className="mt-2 text-muted-foreground">No details given.</p>
      )}
    </article>
  );
}
