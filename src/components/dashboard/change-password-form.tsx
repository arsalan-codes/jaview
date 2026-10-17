"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Eye, EyeOff, KeyRound, Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { changePasswordSchema } from "@/validations/auth";

/**
 * /dashboard/settings — change password (spec §34).
 */
export function ChangePasswordForm() {
  const [showCurrent, setShowCurrent] = React.useState(false);
  const [showNew, setShowNew] = React.useState(false);
  const [pending, setPending] = React.useState(false);

  const form = useForm<z.infer<typeof changePasswordSchema>>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: {
      currentPassword: "",
      newPassword: "",
    },
  });

  async function onSubmit(values: z.infer<typeof changePasswordSchema>) {
    setPending(true);
    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const payload = await res.json();
      if (!res.ok) {
        toast.error(payload.error?.message ?? "تغییر رمز ناموفق بود");
        return;
      }
      toast.success("رمز عبور با موفقیت تغییر کرد");
      form.reset();
    } catch {
      toast.error("خطایی رخ داد.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="current-password">رمز عبور فعلی</Label>
        <div className="relative">
          <Input
            id="current-password"
            type={showCurrent ? "text" : "password"}
            dir="ltr"
            autoComplete="current-password"
            className="ps-12"
            {...form.register("currentPassword")}
          />
          <button
            type="button"
            onClick={() => setShowCurrent((v) => !v)}
            aria-label={showCurrent ? "پنهان کردن رمز" : "نمایش رمز"}
            className="absolute end-0.5 top-1/2 flex size-11 -translate-y-1/2 items-center justify-center rounded-full text-muted transition-colors hover:bg-surface-container-high hover:text-foreground"
          >
            {showCurrent ? (
              <EyeOff className="size-5" aria-hidden="true" />
            ) : (
              <Eye className="size-5" aria-hidden="true" />
            )}
          </button>
        </div>
        {form.formState.errors.currentPassword ? (
          <p className="text-xs text-danger">
            {form.formState.errors.currentPassword.message}
          </p>
        ) : null}
      </div>

      <div className="space-y-2">
        <Label htmlFor="new-password">رمز عبور جدید</Label>
        <div className="relative">
          <Input
            id="new-password"
            type={showNew ? "text" : "password"}
            dir="ltr"
            autoComplete="new-password"
            className="ps-12"
            {...form.register("newPassword")}
          />
          <button
            type="button"
            onClick={() => setShowNew((v) => !v)}
            aria-label={showNew ? "پنهان کردن رمز" : "نمایش رمز"}
            className="absolute end-0.5 top-1/2 flex size-11 -translate-y-1/2 items-center justify-center rounded-full text-muted transition-colors hover:bg-surface-container-high hover:text-foreground"
          >
            {showNew ? (
              <EyeOff className="size-5" aria-hidden="true" />
            ) : (
              <Eye className="size-5" aria-hidden="true" />
            )}
          </button>
        </div>
        {form.formState.errors.newPassword ? (
          <p className="text-xs text-danger">
            {form.formState.errors.newPassword.message}
          </p>
        ) : null}
        <p className="text-[11px] text-muted">
          رمز جدید باید حداقل ۸ کاراکتر باشد. پس از تغییر، در تمام
          دستگاه‌ها مجبور به ورود مجدد هستید.
        </p>
      </div>

      <Button type="submit" disabled={pending}>
        {pending ? (
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
        ) : (
          <KeyRound className="size-4" aria-hidden="true" />
        )}
        تغییر رمز عبور
      </Button>
    </form>
  );
}
