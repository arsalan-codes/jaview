import type { Metadata } from "next";

import { getSessionUser } from "@/lib/auth";
import { UsersTable } from "@/components/admin/users-table";
import { UserFilters } from "@/components/admin/user-filters";
import { listUsersAdmin } from "@/services/admin.service";
import { Card } from "@/components/ui/card";
import { Pagination } from "@/components/search/pagination";
import { z } from "zod";
import { ROLE_VALUES } from "@/config/catalog";

export const metadata: Metadata = {
  title: "مدیریت کاربران",
};

/**
 * /admin/users (spec §46).
 */

const searchParamsSchema = z.object({
  search: z.string().max(120).optional(),
  role: z.enum(ROLE_VALUES).optional(),
  status: z.enum(["ACTIVE", "PENDING", "DISABLED"]).optional(),
  page: z.coerce.number().int().min(1).default(1),
});

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[]>>;
}) {
  const user = await getSessionUser();
  if (!user || user.role !== "ADMIN") return null;

  const params = await searchParams;
  const record: Record<string, string> = {};
  for (const [key, value] of Object.entries(params)) {
    record[key] = Array.isArray(value) ? value[0] ?? "" : value;
  }
  const query = searchParamsSchema.parse(record);

  const result = await listUsersAdmin(user, {
    search: query.search,
    role: query.role,
    status: query.status,
    page: query.page,
    limit: 20,
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-foreground sm:text-2xl">
            مدیریت کاربران
          </h1>
          <p className="mt-1 text-sm text-muted">
            {result.total.toLocaleString("fa-IR")} کاربر ثبت‌شده
          </p>
        </div>
      </div>

      {/* Filters */}
      <Card className="p-4 shadow-card">
        <form
          className="flex flex-wrap items-end gap-3"
          role="search"
          aria-label="فیلتر کاربران"
        >
          <UserFilters />
        </form>
      </Card>

      <UsersTable users={result.items} currentUser={user} />

      {result.totalPages > 1 ? (
        <Pagination
          page={result.page}
          totalPages={result.totalPages}
          baseUrl="/admin/users"
        />
      ) : null}
    </div>
  );
}

