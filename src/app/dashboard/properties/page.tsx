import type { Metadata } from "next";
import Link from "next/link";

import { getSessionUser } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PropertiesTable } from "@/components/dashboard/properties-table";
import { listUserProperties } from "@/services/property.service";
import { formatNumber, toPersianDigits } from "@/lib/format";
import { Plus } from "lucide-react";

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
            {toPersianDigits(formatNumber(properties.length))} آگهی ثبت‌شده
          </p>
        </div>
        <Button asChild>
          <Link href="/dashboard/properties/new">
            <Plus className="size-4" aria-hidden="true" />
            ثبت آگهی جدید
          </Link>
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
        <PropertiesTable properties={properties} />
      )}
    </div>
  );
}
