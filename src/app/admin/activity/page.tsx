import type { Metadata } from "next";

import { getSessionUser } from "@/lib/auth";
import { listActivityLogs } from "@/services/admin.service";
import { Card } from "@/components/ui/card";
import { Pagination } from "@/components/search/pagination";
import { toPersianDigits, formatJalaliDateTime } from "@/lib/format";
import { activityActionLabel, targetTypeLabel } from "@/config/catalog";
import { z } from "zod";

export const metadata: Metadata = {
  title: "لاگ فعالیت‌ها",
};

/**
 * /admin/activity — audit log (spec §49).
 */

const searchParamsSchema = z.object({
  action: z.string().max(60).optional(),
  page: z.coerce.number().int().min(1).default(1),
});

export default async function AdminActivityPage({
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

  const result = await listActivityLogs(user, {
    page: query.page,
    limit: 30,
    action: query.action,
  });

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-extrabold text-foreground sm:text-2xl">
          لاگ فعالیت‌ها
        </h1>
        <p className="mt-1 text-sm text-muted">
          {toPersianDigits(result.total)} رویداد ثبت‌شده
        </p>
      </div>

      <Card className="overflow-hidden shadow-card">
        <table className="w-full caption-bottom text-sm">
          <thead>
            <tr className="border-b border-border-soft">
              <th className="h-11 bg-surface-container-low px-3 text-start align-middle text-xs font-bold text-muted">
                بازیگر
              </th>
              <th className="h-11 bg-surface-container-low px-3 text-start align-middle text-xs font-bold text-muted">
                عملیات
              </th>
              <th className="h-11 bg-surface-container-low px-3 text-start align-middle text-xs font-bold text-muted">
                هدف
              </th>
              <th className="h-11 bg-surface-container-low px-3 text-start align-middle text-xs font-bold text-muted">
                IP
              </th>
              <th className="h-11 bg-surface-container-low px-3 text-start align-middle text-xs font-bold text-muted">
                زمان
              </th>
            </tr>
          </thead>
          <tbody>
            {result.items.map((log) => (
              <tr
                key={log.id}
                className="border-b border-border-soft last:border-0"
              >
                <td className="p-3">
                  <div className="leading-tight">
                    <p className="text-sm font-bold text-foreground">
                      {log.actor?.name ?? "سیستم"}
                    </p>
                    <p className="text-[10px] text-muted" dir="ltr">
                      {log.actor?.email ?? ""}
                    </p>
                  </div>
                </td>
                <td className="p-3">
                  <code
                    className="rounded bg-primary-container px-1.5 py-0.5 text-[11px] font-bold text-primary"
                    title={log.action}
                  >
                    {activityActionLabel(log.action)}
                  </code>
                </td>
                <td className="p-3 text-xs text-muted">
                  {targetTypeLabel(log.targetType)}
                  {log.targetId ? ` · ${log.targetId.slice(0, 8)}…` : ""}
                </td>
                <td className="p-3 text-[11px] text-muted" dir="ltr">
                  {log.ip ?? "—"}
                </td>
                <td className="p-3 whitespace-nowrap text-[11px] text-muted">
                  {formatJalaliDateTime(log.createdAt)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      {result.totalPages > 1 ? (
        <Pagination
          page={result.page}
          totalPages={result.totalPages}
          baseUrl="/admin/activity"
        />
      ) : null}
    </div>
  );
}
