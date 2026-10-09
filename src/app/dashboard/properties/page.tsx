import type { Metadata } from "next";
import Link from "next/link";

import { getSessionUser } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { PropertyStatusBadge } from "@/components/property/property-status-badge";
import { listUserProperties } from "@/services/property.service";
import { formatArea, formatNumber, formatPrice, formatJalaliDate } from "@/lib/format";
import { Pencil, Trash2, Clock, Eye } from "lucide-react";

export const metadata: Metadata = {
  title: "آگهی‌های من",
};

/**
 * /dashboard/properties — user's listings (spec §33).
 */
export default async function DashboardPropertiesPage() {
  const user = await getSessionUser();
  if (!user) return null;

  const properties = await listUserProperties(user);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-foreground sm:text-2xl">
            آگهی‌های من
          </h1>
          <p className="mt-1 text-sm text-muted">
            {formatNumber(properties.length)} آگهی ثبت‌شده
          </p>
        </div>
        <Button asChild>
          <Link href="/dashboard/properties/new">ثبت آگهی جدید</Link>
        </Button>
      </div>

      {properties.length === 0 ? (
        <EmptyState
          title="آگهی‌ای ثبت نشده است"
          description="با ثبت اولین آگهی، ملک خود را در معرض دید هزاران خریدار قرار دهید."
          action={{
            href: "/dashboard/properties/new",
            label: "ثبت آگهی جدید",
          }}
        />
      ) : (
        <div dir="ltr" className="overflow-x-auto rounded-card border border-border-soft bg-surface shadow-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>آگهی</TableHead>
                <TableHead>وضعیت</TableHead>
                <TableHead>قیمت</TableHead>
                <TableHead>متراژ</TableHead>
                <TableHead>بازدید</TableHead>
                <TableHead>تاریخ</TableHead>
                <TableHead className="text-left">عملیات</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {properties.map((property) => (
                <TableRow key={property.id}>
                  <TableCell>
                    <Link
                      href={`/dashboard/properties/${property.slug}/edit`}
                      className="line-clamp-1 font-medium text-secondary hover:underline"
                    >
                      {property.title}
                    </Link>
                    {property.city ? (
                      <p className="text-[11px] text-muted">
                        {property.district
                          ? `${property.district}، `
                          : ""}
                        {property.city}
                      </p>
                    ) : null}
                  </TableCell>
                  <TableCell>
                    <PropertyStatusBadge status={property.status} />
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    {formatPrice(property.price)}
                  </TableCell>
                  <TableCell>{formatArea(property.area)}</TableCell>
                  <TableCell>
                    <span className="inline-flex items-center gap-1">
                      <Eye className="size-3.5 text-muted" aria-hidden="true" />
                      {formatNumber(property.viewCount)}
                    </span>
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    {formatJalaliDate(property.createdAt)}
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-1">
                      <Button
                        asChild
                        variant="ghost"
                        size="iconSm"
                        aria-label="ویرایش"
                      >
                        <Link
                          href={`/dashboard/properties/${property.slug}/edit`}
                        >
                          <Pencil className="size-4" aria-hidden="true" />
                        </Link>
                      </Button>
                      <Button
                        asChild
                        variant="ghost"
                        size="iconSm"
                        aria-label="حذف"
                        className="text-danger hover:bg-danger-container"
                      >
                        <Link
                          href={`/dashboard/properties/${property.slug}/delete`}
                        >
                          <Trash2 className="size-4" aria-hidden="true" />
                        </Link>
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <p className="flex items-center gap-1.5 text-xs text-muted">
        <Clock className="size-3.5" aria-hidden="true" />
        آگهی‌ها ۹۰ روز فعال می‌مانند و از داشبورد قابل تمدید هستند.
      </p>
    </div>
  );
}
