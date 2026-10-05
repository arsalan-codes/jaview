"use client";

import { useRouter } from "next/navigation";
import * as React from "react";
import { toast } from "sonner";
import { Save, Trash2 } from "lucide-react";
import {
  Home,
  KeyRound,
  Landmark,
  Layers,
  Castle,
  Building2,
  Briefcase,
  Store,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";

const CATEGORY_ICONS = {
  Home,
  KeyRound,
  Landmark,
  Layers,
  Castle,
  Building2,
  Briefcase,
  Store,
} as const;

export function CategoryIcon({ name }: { name: string | null }) {
  const Icon =
    CATEGORY_ICONS[name as keyof typeof CATEGORY_ICONS] ?? Home;
  return <Icon className="size-5" aria-hidden="true" />;
}

export function CategoryForm() {
  const router = useRouter();
  const [pending, setPending] = React.useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    try {
      const formData = new FormData(event.currentTarget);
      const payload = {
        slug: String(formData.get("slug") ?? ""),
        name: String(formData.get("name") ?? ""),
        icon: String(formData.get("icon") ?? "Home"),
        href: String(formData.get("href") ?? ""),
        sortOrder: Number(formData.get("sortOrder") ?? 0),
        isActive: formData.get("isActive") === "on",
      };
      const res = await fetch("/api/admin/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const response = await res.json();
      if (!res.ok) {
        toast.error(response.error?.message ?? "ذخیره ناموفق بود");
        return;
      }
      toast.success("دسته‌بندی ذخیره شد");
      router.refresh();
      event.currentTarget.reset();
    } catch {
      toast.error("خطایی رخ داد.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <h2 className="text-sm font-bold text-foreground">
        افزودن / ویرایش دسته‌بندی
      </h2>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-2">
          <label htmlFor="cat-slug" className="text-xs font-medium text-foreground">
            slug (یکتا)
          </label>
          <Input id="cat-slug" name="slug" required placeholder="villa" />
        </div>
        <div className="space-y-2">
          <label htmlFor="cat-name" className="text-xs font-medium text-foreground">
            نام نمایشی
          </label>
          <Input id="cat-name" name="name" required placeholder="ویلا" />
        </div>
        <div className="space-y-2">
          <label htmlFor="cat-icon" className="text-xs font-medium text-foreground">
            آیکون
          </label>
          <Input id="cat-icon" name="icon" placeholder="Home" />
        </div>
        <div className="space-y-2">
          <label htmlFor="cat-href" className="text-xs font-medium text-foreground">
            لینک
          </label>
          <Input id="cat-href" name="href" placeholder="/properties?type=VILLA" />
        </div>
        <div className="space-y-2">
          <label htmlFor="cat-sort" className="text-xs font-medium text-foreground">
            ترتیب نمایش
          </label>
          <Input
            id="cat-sort"
            name="sortOrder"
            type="number"
            defaultValue={0}
          />
        </div>
        <label className="flex items-center gap-2 text-sm text-foreground">
          <Switch name="isActive" defaultChecked />
          فعال
        </label>
      </div>
      <Button type="submit" size="sm" disabled={pending}>
        <Save className="size-3.5" aria-hidden="true" />
        ذخیره
      </Button>
    </form>
  );
}

export function CategoryActions({ slug }: { slug: string }) {
  const router = useRouter();
  const [pending, setPending] = React.useState(false);

  async function remove() {
    if (!window.confirm("آیا از حذف این دسته‌بندی مطمئن هستید؟")) return;
    setPending(true);
    try {
      const res = await fetch(`/api/admin/categories/${slug}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const payload = await res.json();
        toast.error(payload.error?.message ?? "حذف ناموفق بود");
        return;
      }
      toast.success("دسته‌بندی حذف شد");
      router.refresh();
    } catch {
      toast.error("خطایی رخ داد.");
    } finally {
      setPending(false);
    }
  }

  return (
    <Button
      variant="ghost"
      size="iconSm"
      onClick={() => void remove()}
      disabled={pending}
      className="text-danger hover:bg-danger-container"
      aria-label={`حذف ${slug}`}
    >
      <Trash2 className="size-4" aria-hidden="true" />
    </Button>
  );
}
