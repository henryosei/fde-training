import { Button } from "@/components/ui/button";
import { statuses, statusLabels, type WorkRequest } from "@/lib/request-model";
import { changeStatus } from "./actions";

export function StatusButtons({
  request,
}: {
  request: Pick<WorkRequest, "id" | "status">;
}) {
  return (
    <div role="group" aria-label="Change status" className="flex gap-2">
      {statuses
        .filter((status) => status !== request.status)
        .map((status) => (
          <form
            key={status}
            action={changeStatus.bind(null, request.id, status)}
          >
            <Button type="submit" variant="outline">
              Mark as {statusLabels[status].toLowerCase()}
            </Button>
          </form>
        ))}
    </div>
  );
}
