import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export function SiteHeader() {
  return (
    <header className="border-b">
      <nav
        aria-label="Main"
        className="mx-auto flex h-14 w-full max-w-5xl items-center justify-between px-6 max-[22rem]:px-4"
      >
        <Link href="/" className="font-semibold tracking-tight">
          WorkBot
        </Link>
        {/* Tighter on a phone, so that the links fit on one line at 320px. */}
        <div className="flex sm:gap-1 max-sm:[&_a]:px-1.5 max-[22rem]:[&_a]:px-1">
          <Link
            href="/chat"
            className={buttonVariants({ variant: "ghost", size: "sm" })}
          >
            Chat
          </Link>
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
