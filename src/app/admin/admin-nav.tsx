"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { buttonVariants } from "@/components/ui/button";

// Add a link here with each new page under /admin.
const links = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/assistant", label: "Assistant" },
  { href: "/admin/settings", label: "Settings" },
];

export function AdminNav() {
  const pathname = usePathname();

  return (
    <nav aria-label="Admin" className="flex flex-wrap gap-1 md:flex-col">
      {links.map(({ href, label }) => {
        const current = pathname === href;
        return (
          <Link
            key={href}
            href={href}
            aria-current={current ? "page" : undefined}
            className={buttonVariants({
              variant: current ? "secondary" : "ghost",
              className: "justify-start",
            })}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
