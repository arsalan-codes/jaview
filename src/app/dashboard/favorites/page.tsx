import type { Metadata } from "next";

import { getSessionUser } from "@/lib/auth";
import { PropertyCard } from "@/components/property/property-card";
import { EmptyState } from "@/components/ui/empty-state";
import { listFavorites } from "@/services/favorite.service";
import { toPersianDigits } from "@/lib/format";

export const metadata: Metadata = {
  title: "علاقه‌مندی‌ها",
};

/**
 * /dashboard/favorites (spec §34).
 */
export default async function FavoritesPage() {
  const user = await getSessionUser();
  if (!user) return null;

  const favorites = await listFavorites(user);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-extrabold text-foreground sm:text-2xl">
          علاقه‌مندی‌ها
        </h1>
        <p className="mt-1 text-sm text-muted">
          {favorites.length > 0
            ? `${toPersianDigits(favorites.length)} آگهی ذخیره‌شده`
            : "آگهی‌هایی که ذخیره کرده‌اید"}
        </p>
      </div>

      {favorites.length === 0 ? (
        <EmptyState
          title="هنوز آگهی‌ای ذخیره نکرده‌اید"
          description="برای مقایسه و بررسی بعدی، آگهی‌ها را در علاقه‌مندی‌ها ذخیره کنید."
          action={{ href: "/properties", label: "مشاهده آگهی‌ها" }}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {favorites.map((property) => (
            <PropertyCard key={property.id} property={property} />
          ))}
        </div>
      )}
    </div>
  );
}
