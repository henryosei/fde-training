import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";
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

// Runs before first paint so a saved dark theme does not flash light.
const themeScript = `(function () {
  var media = matchMedia("(prefers-color-scheme: dark)");
  function apply() {
    var theme = null;
    try { theme = localStorage.getItem("theme"); } catch (e) {}
    var dark = theme === "dark" || (theme !== "light" && media.matches);
    document.documentElement.classList.toggle("dark", dark);
  }
  apply();
  media.addEventListener("change", apply);
  addEventListener("storage", apply);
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
            className="mx-auto flex w-full max-w-3xl items-center justify-between px-6 py-4 text-sm"
          >
            <Link href="/" className="font-semibold">
              WorkBot
            </Link>
            <Link href="/settings" className="hover:underline">
              Settings
            </Link>
          </nav>
        </header>
        {children}
      </body>
    </html>
  );
}
