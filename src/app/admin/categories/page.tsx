import type { Metadata } from "next";

import { getSessionUser } from "@/lib/auth";
import { listCategoriesAdmin } from "@/services/admin.service";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  CategoryActions,
  CategoryForm,
  CategoryIcon,
} from "@/components/admin/category-manager";

export const metadata: Metadata = {
  title: "مدیریت دسته‌بندی‌ها",
};

/**
 * /admin/categories (spec §47).
 */
export default async function AdminCategoriesPage() {
  const user = await getSessionUser();
  if (!user || user.role !== "ADMIN") return null;

  const categories = await listCategoriesAdmin(user);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-extrabold text-foreground sm:text-2xl">
          مدیریت دسته‌بندی‌ها
        </h1>
        <p className="mt-1 text-sm text-muted">
          دسته‌بندی‌های نمایشی در صفحه اصلی
        </p>
      </div>

      <Card className="p-5 shadow-card">
        <CategoryForm />
      </Card>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {categories.map((category) => (
          <div
            key={category.slug}
            className="flex items-center gap-3 rounded-card border border-border-soft bg-surface p-4 shadow-card"
          >
            <span className="flex size-10 items-center justify-center rounded-lg bg-secondary-container text-secondary">
              <CategoryIcon name={category.icon} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold text-foreground">
                {category.name}
              </p>
              <p className="truncate text-[11px] text-muted" dir="ltr">
                {category.slug}
              </p>
            </div>
            <Badge variant={category.isActive ? "default" : "outline"}>
              {category.isActive ? "فعال" : "غیرفعال"}
            </Badge>
            <CategoryActions slug={category.slug} />
          </div>
        ))}
      </div>
    </div>
  );
}
