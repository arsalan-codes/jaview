"use client";

import { Eye, EyeOff, KeyRound } from "lucide-react";
import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter, useSearchParams } from "next/navigation";
import { z } from "zod";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { resetPasswordSchema } from "@/validations/auth";

/**
 * Reset password form — consumes ?token= from the recovery email.
 */
export function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";
  const [showPassword, setShowPassword] = React.useState(false);
  const [pending, setPending] = React.useState(false);

  const form = useForm<z.infer<typeof resetPasswordSchema>>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { token, password: "" },
  });

  async function onSubmit(values: z.infer<typeof resetPasswordSchema>) {
    setPending(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const payload = await res.json();

      if (!res.ok) {
        toast.error(payload.error?.message ?? "بازیابی ناموفق بود");
        return;
      }

      toast.success("رمز عبور با موفقیت تغییر کرد");
      router.push("/login");
    } catch {
      toast.error("خطایی رخ داد. دوباره تلاش کنید.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
      <input type="hidden" {...form.register("token")} />
      <div className="space-y-2">
        <Label htmlFor="new-password">رمز عبور جدید</Label>
        <div className="relative">
          <Input
            id="new-password"
            type={showPassword ? "text" : "password"}
            dir="ltr"
            placeholder="••••••••"
            autoComplete="new-password"
            className="ps-12"
            aria-invalid={!!form.formState.errors.password}
            aria-describedby={
              form.formState.errors.password ? "password-error" : undefined
            }
            {...form.register("password")}
          />
          <button
            type="button"
            onClick={() => setShowPassword((value) => !value)}
            aria-label={showPassword ? "پنهان کردن رمز" : "نمایش رمز"}
            className="absolute end-0.5 top-1/2 flex size-11 -translate-y-1/2 items-center justify-center rounded-full text-muted transition-colors hover:bg-surface-container-high hover:text-foreground"
          >
            {showPassword ? (
              <EyeOff className="size-5" aria-hidden="true" />
            ) : (
              <Eye className="size-5" aria-hidden="true" />
            )}
          </button>
        </div>
        <p className="text-xs text-muted">حداقل ۸ کاراکتر</p>
        {form.formState.errors.password ? (
          <p id="password-error" role="alert" className="text-xs text-danger">
            {form.formState.errors.password.message}
          </p>
        ) : null}
      </div>

      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        <KeyRound className="size-4" aria-hidden="true" />
        {pending ? "در حال ذخیره..." : "ذخیره رمز جدید"}
      </Button>
    </form>
  );
}
