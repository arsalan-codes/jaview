import type { Metadata } from "next";

import { getSessionUser } from "@/lib/auth";
import { listPropertiesAdmin } from "@/services/admin.service";
import { AdminPropertiesTable } from "@/components/admin/properties-table";
import { PropertyFilters } from "@/components/admin/property-filters";
import { Card } from "@/components/ui/card";
import { Pagination } from "@/components/search/pagination";
import { z } from "zod";

export const metadata: Metadata = {
  title: "مدیریت آگهی‌ها",
};

/**
 * /admin/properties — moderation queue + all listings (spec §64).
 */

const searchParamsSchema = z.object({
  search: z.string().max(120).optional(),
  status: z
    .enum([
      "DRAFT",
      "PENDING",
      "PUBLISHED",
      "REJECTED",
      "ARCHIVED",
      "SOLD",
      "RENTED",
    ])
    .optional(),
  transactionType: z.enum(["SALE", "RENT", "MORTGAGE"]).optional(),
  propertyType: z
    .enum(["APARTMENT", "VILLA", "HOUSE", "OFFICE", "SHOP", "LAND", "COMMERCIAL"])
    .optional(),
  page: z.coerce.number().int().min(1).default(1),
});

export default async function AdminPropertiesPage({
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

  const result = await listPropertiesAdmin(user, {
    search: query.search,
    status: query.status,
    transactionType: query.transactionType,
    propertyType: query.propertyType,
    page: query.page,
    limit: 20,
  });

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-extrabold text-foreground sm:text-2xl">
          مدیریت آگهی‌ها
        </h1>
        <p className="mt-1 text-sm text-muted">
          {result.total.toLocaleString("fa-IR")} آگهی — بررسی، تأیید، رد و
          حذف
        </p>
      </div>

      <Card className="p-4 shadow-card">
        <PropertyFilters
          defaults={{
            search: query.search ?? "",
            status: query.status ?? "",
            transactionType: query.transactionType ?? "",
            propertyType: query.propertyType ?? "",
          }}
        />
      </Card>

      <AdminPropertiesTable properties={result.items} />

      {result.totalPages > 1 ? (
        <Pagination
          page={result.page}
          totalPages={result.totalPages}
          baseUrl="/admin/properties"
        />
      ) : null}
    </div>
  );
}
