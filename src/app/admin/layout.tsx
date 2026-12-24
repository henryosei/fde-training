import { AdminNav } from "./admin-nav";

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-8 px-6 py-10 md:flex-row md:gap-12 md:py-16">
      <aside className="shrink-0 md:w-44">
        <AdminNav />
      </aside>
      {/* min-w-0 lets a wide table scroll inside the page, not widen it. */}
      <main className="min-w-0 flex-1">{children}</main>
    </div>
  );
}
