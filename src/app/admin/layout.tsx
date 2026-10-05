import { redirect } from "next/navigation";
import Link from "next/link";

import { getSessionUser } from "@/lib/auth";
import { AdminSidebar } from "@/components/admin/admin-sidebar";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { adminNav } from "@/config/site";

/**
 * Admin shell — ADMIN-only (spec §43, §44, §64).
 */
export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (user.role !== "ADMIN") redirect("/dashboard");

  return (
    <div className="flex min-h-full flex-col bg-background">
      <header className="sticky top-0 z-40 flex h-14 items-center gap-3 border-b border-border-soft bg-surface/95 px-4 backdrop-blur">
        <span className="flex size-8 items-center justify-center rounded-lg bg-primary-700 text-white">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="size-4.5"
            aria-hidden="true"
          >
            <path d="M12 3l1.9 5.8a2 2 0 0 0 1.3 1.3L21 12l-5.8 1.9a2 2 0 0 0-1.3 1.3L12 21l-1.9-5.8a2 2 0 0 0-1.3-1.3L3 12l5.8-1.9a2 2 0 0 0 1.3-1.3z" />
          </svg>
        </span>
        <span className="text-sm font-extrabold text-foreground">
          پنل مدیریت
        </span>
        <span className="hidden rounded-full bg-primary-container px-2 py-0.5 text-[10px] font-bold text-primary sm:inline">
          مدیر سیستم
        </span>
        <div className="ms-auto flex items-center gap-2">
          <ThemeToggle className="flex size-8 items-center justify-center rounded-lg text-muted transition-colors hover:bg-surface-container-high hover:text-foreground" />
          <Link
            href="/"
            className="text-xs font-medium text-secondary hover:underline"
          >
            مشاهده سایت
          </Link>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-7xl flex-1 gap-6 px-4 py-6 sm:px-6 lg:px-8">
        <AdminSidebar nav={adminNav} />
        <main className="min-w-0 flex-1">{children}</main>
      </div>
    </div>
  );
}
