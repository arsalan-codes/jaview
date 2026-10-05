import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { getSessionUser } from "@/lib/auth";
import { PropertyForm } from "@/components/dashboard/property-form";
import { findFullRegionTree } from "@/repositories/region.repo";
import { getPropertyForEdit } from "@/services/property.service";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = {
  title: "ویرایش آگهی",
};

/**
 * /dashboard/properties/[slug]/edit
 */
export default async function EditPropertyPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const user = await getSessionUser();
  if (!user) return null;

  let property;
  try {
    property = await getPropertyForEdit(user, slug);
  } catch {
    notFound();
  }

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
          ویرایش آگهی
        </h1>
        <p className="mt-1 text-sm text-muted">
          تغییرات پس از ذخیره، مجدداً برای تأیید ارسال می‌شود.
        </p>
      </div>

      <PropertyForm
        regions={regions}
        amenities={amenities}
        initialData={property}
        isEdit
        propertySlug={property.slug}
        submitLabel="ذخیره تغییرات"
      />
    </div>
  );
}
