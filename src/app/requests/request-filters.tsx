import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import {
  statuses,
  statusLabels,
  teamLabels,
  teams,
  type RequestFilter,
} from "@/lib/request-model";

export function RequestFilters({ filter }: { filter: RequestFilter }) {
  return (
    <nav aria-label="Filter requests" className="mb-6 grid gap-2">
      <FilterRow
        label="Team"
        links={[
          { label: "All", filter: { ...filter, team: undefined } },
          ...teams.map((team) => ({
            label: teamLabels[team],
            filter: { ...filter, team },
          })),
        ]}
        current={filter}
      />
      <FilterRow
        label="Status"
        links={[
          { label: "All", filter: { ...filter, status: undefined } },
          ...statuses.map((status) => ({
            label: statusLabels[status],
            filter: { ...filter, status },
          })),
        ]}
        current={filter}
      />
    </nav>
  );
}

function FilterRow({
  label,
  links,
  current,
}: {
  label: string;
  links: { label: string; filter: RequestFilter }[];
  current: RequestFilter;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="flex flex-wrap items-center gap-1"
    >
      <span aria-hidden className="w-14 text-sm text-muted-foreground">
        {label}
      </span>
      {links.map((link) => {
        const href = filterHref(link.filter);
        const active = href === filterHref(current);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "true" : undefined}
            className={buttonVariants({
              variant: active ? "secondary" : "ghost",
              size: "sm",
            })}
          >
            {link.label}
          </Link>
        );
      })}
    </div>
  );
}

function filterHref({ team, status }: RequestFilter) {
  const query = new URLSearchParams({
    ...(team && { team }),
    ...(status && { status }),
  }).toString();
  return query ? `/requests?${query}` : "/requests";
}
