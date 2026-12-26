import type { ComponentProps } from "react";
import { Badge } from "@/components/ui/badge";
import {
  priorityLabels,
  statusLabels,
  teamLabels,
  type WorkRequest,
} from "@/lib/request-model";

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

export function TeamBadge({ team }: Pick<WorkRequest, "team">) {
  return <Badge variant="outline">{teamLabels[team]}</Badge>;
}

export function PriorityBadge({ priority }: Pick<WorkRequest, "priority">) {
  return (
    <Badge variant={priorityVariants[priority]}>
      {priorityLabels[priority]}
    </Badge>
  );
}

export function StatusBadge({ status }: Pick<WorkRequest, "status">) {
  return <Badge variant={statusVariants[status]}>{statusLabels[status]}</Badge>;
}
