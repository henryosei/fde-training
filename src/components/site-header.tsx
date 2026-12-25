import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export function SiteHeader() {
  return (
    <header className="border-b">
      <nav
        aria-label="Main"
        className="mx-auto flex h-14 w-full max-w-5xl items-center justify-between px-6"
      >
        <Link href="/" className="font-semibold tracking-tight">
          WorkBot
        </Link>
        <div className="flex gap-1">
          <Link
            href="/requests"
            className={buttonVariants({ variant: "ghost", size: "sm" })}
          >
            Requests
          </Link>
          <Link
            href="/policies"
            className={buttonVariants({ variant: "ghost", size: "sm" })}
          >
            Policies
          </Link>
          <Link
            href="/admin/settings"
            className={buttonVariants({ variant: "ghost", size: "sm" })}
          >
            Settings
          </Link>
        </div>{" "}
      </nav>
    </header>
  );
}
