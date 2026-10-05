"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Loader2, Save } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { profileSchema } from "@/validations/auth";
import { useSession } from "@/hooks/use-session";

/**
 * /dashboard/profile — edit name / phone / bio.
 */
export function ProfileForm({
  initial,
}: {
  initial: { name: string; phone: string | null; bio: string | null };
}) {
  const { refresh } = useSession();
  const [pending, setPending] = React.useState(false);

  const form = useForm<z.infer<typeof profileSchema>>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      name: initial.name,
      phone: initial.phone ?? "",
      bio: initial.bio ?? "",
    },
  });

  async function onSubmit(values: z.infer<typeof profileSchema>) {
    setPending(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const payload = await res.json();
      if (!res.ok) {
        toast.error(payload.error?.message ?? "ذخیره ناموفق بود");
        return;
      }
      toast.success("پروفایل با موفقیت ذخیره شد");
      await refresh();
    } catch {
      toast.error("خطایی رخ داد.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="profile-name">نام و نام خانوادگی</Label>
        <Input id="profile-name" {...form.register("name")} />
        {form.formState.errors.name ? (
          <p className="text-xs text-danger">
            {form.formState.errors.name.message}
          </p>
        ) : null}
      </div>

      <div className="space-y-2">
        <Label htmlFor="profile-phone">شماره موبایل</Label>
        <Input
          id="profile-phone"
          dir="ltr"
          inputMode="tel"
          placeholder="09xxxxxxxxx"
          {...form.register("phone")}
        />
        {form.formState.errors.phone ? (
          <p className="text-xs text-danger">
            {form.formState.errors.phone.message}
          </p>
        ) : null}
      </div>

      <div className="space-y-2">
        <Label htmlFor="profile-bio">درباره من</Label>
        <Textarea
          id="profile-bio"
          rows={4}
          {...form.register("bio")}
        />
        {form.formState.errors.bio ? (
          <p className="text-xs text-danger">
            {form.formState.errors.bio.message}
          </p>
        ) : null}
      </div>

      <Button type="submit" disabled={pending}>
        {pending ? (
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
        ) : (
          <Save className="size-4" aria-hidden="true" />
        )}
        ذخیره
      </Button>
    </form>
  );
}
