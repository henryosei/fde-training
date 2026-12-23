import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: { default: "WorkBot", template: "%s | WorkBot" },
  description:
    "WorkBot answers questions, files requests and runs workflows for operations, finance and support teams.",
  // Next.js fills the Open Graph title and description from the page's own.
  openGraph: { siteName: "WorkBot", type: "website" },
};

// Runs before first paint so a dark OS theme does not flash light.
const themeScript = `(function () {
  var media = matchMedia("(prefers-color-scheme: dark)");
  function apply() {
    document.documentElement.classList.toggle("dark", media.matches);
  }
  apply();
  media.addEventListener("change", apply);
})()`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="flex min-h-full flex-col dark:scheme-dark">
        <header className="border-b">
          <nav
            aria-label="Main"
            className="mx-auto flex h-14 w-full max-w-5xl items-center justify-between px-6"
          >
            <Link href="/" className="font-semibold tracking-tight">
              WorkBot
            </Link>
            <Link
              href="/settings"
              className={buttonVariants({ variant: "ghost", size: "sm" })}
            >
              Settings
            </Link>
          </nav>
        </header>
        {children}
        <footer className="border-t">
          <div className="mx-auto flex w-full max-w-5xl items-center justify-between px-6 py-6 text-sm text-muted-foreground">
            <p>WorkBot</p>
            <a
              href="https://github.com/henryosei/fde-training"
              className="hover:underline"
            >
              Source on GitHub
            </a>
          </div>
        </footer>
      </body>
    </html>
  );
}
