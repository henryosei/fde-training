import type { ComponentProps } from "react";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  priorityLabels,
  statusLabels,
  teamLabels,
  type WorkRequest,
} from "@/lib/requests";

type BadgeVariant = ComponentProps<typeof Badge>["variant"];

const priorityVariants: Record<WorkRequest["priority"], BadgeVariant> = {
  low: "outline",
  medium: "outline",
  high: "secondary",
  urgent: "destructive",
};

const statusVariants: Record<WorkRequest["status"], BadgeVariant> = {
  new: "default",
  "in-progress": "secondary",
  done: "outline",
};

export function RequestsTable({
  requests,
  filtered = false,
}: {
  requests: WorkRequest[];
  /** Whether a filter may be why there are no requests. */
  filtered?: boolean;
}) {
  if (requests.length === 0) {
    return (
      <div className="rounded-lg border border-dashed px-6 py-16 text-center">
        <p className="font-medium">
          {filtered ? "No matching requests" : "No requests yet"}
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          {filtered
            ? "Choose another team or status to see more."
            : "Requests appear here once someone files one."}
        </p>
      </div>
    );
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Title</TableHead>
          <TableHead>Team</TableHead>
          <TableHead>Priority</TableHead>
          <TableHead>Status</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {requests.map((request) => (
          <TableRow key={request.id}>
            <TableCell className="min-w-48 font-medium wrap-anywhere whitespace-normal">
              {request.title}
            </TableCell>
            <TableCell>{teamLabels[request.team]}</TableCell>
            <TableCell>
              <Badge variant={priorityVariants[request.priority]}>
                {priorityLabels[request.priority]}
              </Badge>
            </TableCell>
            <TableCell>
              <Badge variant={statusVariants[request.status]}>
                {statusLabels[request.status]}
              </Badge>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
