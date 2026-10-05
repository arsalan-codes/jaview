"use client";

import * as React from "react";
import { toast } from "sonner";
import { Loader2, Save } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

/**
 * /admin/settings — system settings form (spec §50).
 */

type Settings = Record<string, string>;

const FIELDS: Array<{
  key: string;
  label: string;
  hint?: string;
  type?: "text" | "number" | "textarea";
}> = [
  {
    key: "site_name",
    label: "نام سایت",
    hint: "در عنوان صفحات و ایمیل‌ها نمایش داده می‌شود.",
  },
  {
    key: "site_tagline",
    label: "شعار سایت",
  },
  {
    key: "site_description",
    label: "توضیحات سایت (meta)",
    type: "textarea",
  },
  {
    key: "support_phone",
    label: "تلفن پشتیبانی",
  },
  {
    key: "support_email",
    label: "ایمیل پشتیبانی",
  },
  {
    key: "listing_duration_days",
    label: "مدت اعتبار آگهی (روز)",
    type: "number",
  },
  {
    key: "max_images_per_listing",
    label: "حداکثر تصویر برای هر آگهی",
    type: "number",
  },
  {
    key: "maintenance_mode",
    label: "حالت تعمیرات (true/false)",
  },
];

export function SettingsForm({ settings }: { settings: Settings }) {
  const [pending, setPending] = React.useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    try {
      const formData = new FormData(event.currentTarget);
      const payload: Record<string, string> = {};
      for (const field of FIELDS) {
        payload[field.key] = String(formData.get(field.key) ?? "");
      }

      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        toast.error("ذخیره تنظیمات ناموفق بود");
        return;
      }
      toast.success("تنظیمات ذخیره شد");
    } catch {
      toast.error("خطایی رخ داد.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {FIELDS.map((field) => (
        <div key={field.key} className="space-y-2">
          <Label htmlFor={`setting-${field.key}`}>{field.label}</Label>
          {field.type === "textarea" ? (
            <Textarea
              id={`setting-${field.key}`}
              name={field.key}
              rows={3}
              defaultValue={settings[field.key] ?? ""}
            />
          ) : (
            <Input
              id={`setting-${field.key}`}
              name={field.key}
              type={field.type === "number" ? "number" : "text"}
              defaultValue={settings[field.key] ?? ""}
            />
          )}
          {field.hint ? (
            <p className="text-[11px] text-muted">{field.hint}</p>
          ) : null}
        </div>
      ))}

      <Button type="submit" disabled={pending}>
        {pending ? (
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
        ) : (
          <Save className="size-4" aria-hidden="true" />
        )}
        ذخیره تنظیمات
      </Button>
    </form>
  );
}
