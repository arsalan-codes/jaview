import type { Metadata } from "next";

import { getSessionUser } from "@/lib/auth";
import { PropertyForm } from "@/components/dashboard/property-form";
import { findFullRegionTree } from "@/repositories/region.repo";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = {
  title: "ثبت آگهی جدید",
};

/**
 * /dashboard/properties/new — multi-step listing form (spec §15).
 */
export default async function NewPropertyPage() {
  const user = await getSessionUser();
  if (!user) return null;

  const [regions, amenities] = await Promise.all([
    findFullRegionTree(),
    prisma.amenity.findMany({
      where: { isActive: true },
      select: { id: true, name: true, icon: true },
      orderBy: { name: "asc" },
    }),
  ]);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-extrabold text-foreground sm:text-2xl">
          ثبت آگهی جدید
        </h1>
        <p className="mt-1 text-sm text-muted">
          اطلاعات ملک خود را در ۶ مرحله ساده تکمیل کنید. آگهی پس از
          بررسی تیم ما منتشر می‌شود.
        </p>
      </div>

      <PropertyForm regions={regions} amenities={amenities} />
    </div>
  );
}
