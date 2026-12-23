import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-start justify-center gap-6 px-6 py-16">
      <h1 className="text-4xl font-semibold tracking-tight">WorkBot</h1>
      <p className="max-w-xl text-lg text-muted-foreground">
        An enterprise workflow platform, built in the open one week at a time.
      </p>
      <Link href="/settings" className={buttonVariants({ size: "lg" })}>
        Open settings
      </Link>
    </main>
  );
}
