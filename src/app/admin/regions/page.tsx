import type { Metadata } from "next";

import { getSessionUser } from "@/lib/auth";
import { listRegionsAdmin } from "@/services/admin.service";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export const metadata: Metadata = {
  title: "مدیریت مناطق",
};

/**
 * /admin/regions — read-only region tree (spec §48).
 *
 * Regions are seeded from the fixtures; this view lets
 * admins audit the hierarchy.
 */
export default async function AdminRegionsPage() {
  const user = await getSessionUser();
  if (!user || user.role !== "ADMIN") return null;

  const { provinces, cities, districts, neighborhoods } =
    await listRegionsAdmin(user);

  const cityCountByProvince = new Map<string, number>();
  for (const city of cities) {
    cityCountByProvince.set(
      city.provinceId,
      (cityCountByProvince.get(city.provinceId) ?? 0) + 1,
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-extrabold text-foreground sm:text-2xl">
          مدیریت مناطق
        </h1>
        <p className="mt-1 text-sm text-muted">
          سلسله‌مراتب استان → شهر → منطقه → محله
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="استان‌ها" value={provinces.length} />
        <Stat label="شهرها" value={cities.length} />
        <Stat label="منطقه / بخش" value={districts.length} />
        <Stat label="محله" value={neighborhoods.length} />
      </div>

      <div className="space-y-3">
        {provinces.map((province) => (
          <Card
            key={province.id}
            className="p-4 shadow-card"
          >
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-extrabold text-foreground">
                {province.name}
              </h2>
              <Badge variant="secondary">
                {cityCountByProvince.get(province.id) ?? 0} شهر
              </Badge>
              {province.isPopular ? (
                <Badge className="bg-secondary-container text-secondary">
                  محبوب
                </Badge>
              ) : null}
            </div>
            <ul className="mt-3 grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
              {cities
                .filter((city) => city.provinceId === province.id)
                .map((city) => (
                  <li
                    key={city.id}
                    className="flex flex-wrap items-center gap-2 rounded-lg border border-border-soft px-3 py-2 text-xs"
                  >
                    <span className="font-bold text-foreground">
                      {city.name}
                    </span>
                    {city.isPopular ? (
                      <Badge variant="secondary" className="text-[10px]">
                        محبوب
                      </Badge>
                    ) : null}
                    <span className="text-muted">
                      {districts.filter((d) => d.cityId === city.id).length}{" "}
                      منطقه
                    </span>
                  </li>
                ))}
            </ul>
          </Card>
        ))}
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <Card className="p-4 shadow-card">
      <p className="text-2xl font-extrabold text-foreground">
        {value.toLocaleString("fa-IR")}
      </p>
      <p className="mt-0.5 text-xs text-muted">{label}</p>
    </Card>
  );
}
