import { RequestsTable } from "@/components/requests-table";
import { Card } from "@/components/ui/card";
import { statuses, statusLabels, type WorkRequest } from "@/lib/request-model";

/** Expects requests newest first, as listRequests returns them. */
export function Overview({ requests }: { requests: WorkRequest[] }) {
  return (
    <>
      <dl className="grid gap-4 sm:grid-cols-3">
        {statuses.map((status) => (
          <Card key={status} className="gap-1 px-(--card-spacing)">
            <dt className="text-muted-foreground">{statusLabels[status]}</dt>
            <dd className="text-3xl font-semibold tabular-nums">
              {requests.filter((request) => request.status === status).length}
            </dd>
          </Card>
        ))}
      </dl>
      <h2 className="mt-10 mb-4 text-lg font-semibold tracking-tight">
        Latest requests
      </h2>
      <RequestsTable requests={requests.slice(0, 5)} />
    </>
  );
}
