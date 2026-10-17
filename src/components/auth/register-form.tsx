"use client";

import { Eye, EyeOff, UserPlus } from "lucide-react";
import Link from "next/link";
import * as React from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { z } from "zod";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { registerSchema } from "@/validations/auth";
import { Select } from "@/components/ui/select";
import { ACCOUNT_TYPES } from "@/config/catalog";

/**
 * Registration form (spec §34).
 */
export function RegisterForm() {
  const router = useRouter();
  const [showPassword, setShowPassword] = React.useState(false);
  const [pending, setPending] = React.useState(false);

  const form = useForm<z.infer<typeof registerSchema>>({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: "", email: "", phone: "", password: "", role: "USER" },
  });

  async function onSubmit(values: z.infer<typeof registerSchema>) {
    setPending(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const payload = await res.json();

      if (!res.ok) {
        const details = payload.error?.details as
          | Array<{ path: string; message: string }>
          | undefined;
        const fieldError = details?.find((d) => d.path === "email");
        toast.error(fieldError?.message ?? payload.error?.message ?? "ثبت‌نام ناموفق بود");
        return;
      }

      toast.success("حساب شما با موفقیت ساخته شد");
      router.push("/dashboard");
      router.refresh();
    } catch {
      toast.error("خطایی رخ داد. دوباره تلاش کنید.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="name">نام و نام خانوادگی</Label>
        <Input
          id="name"
          placeholder="مثلاً علی محمدی"
          autoComplete="name"
          aria-invalid={!!form.formState.errors.name}
          aria-describedby={
            form.formState.errors.name ? "name-error" : undefined
          }
          {...form.register("name")}
        />
        {form.formState.errors.name ? (
          <p id="name-error" role="alert" className="text-xs text-danger">
            {form.formState.errors.name.message}
          </p>
        ) : null}
      </div>

      <div className="space-y-2">
        <Label htmlFor="email">ایمیل</Label>
        <Input
          id="email"
          type="email"
          dir="ltr"
          placeholder="example@email.com"
          autoComplete="email"
          aria-invalid={!!form.formState.errors.email}
          aria-describedby={
            form.formState.errors.email ? "email-error" : undefined
          }
          {...form.register("email")}
        />
        {form.formState.errors.email ? (
          <p id="email-error" role="alert" className="text-xs text-danger">
            {form.formState.errors.email.message}
          </p>
        ) : null}
      </div>

      <div className="space-y-2">
        <Label htmlFor="phone">شماره موبایل (اختیاری)</Label>
        <Input
          id="phone"
          dir="ltr"
          placeholder="09xxxxxxxxx"
          inputMode="tel"
          autoComplete="tel"
          aria-invalid={!!form.formState.errors.phone}
          aria-describedby={
            form.formState.errors.phone ? "phone-error" : undefined
          }
          {...form.register("phone")}
        />
        {form.formState.errors.phone ? (
          <p id="phone-error" role="alert" className="text-xs text-danger">
            {form.formState.errors.phone.message}
          </p>
        ) : null}
      </div>

      <div className="space-y-2">
        <Label htmlFor="role">نوع حساب کاربری</Label>
        <Controller
          control={form.control}
          name="role"
          render={({ field }) => (
            <Select
              id="role"
              value={field.value ?? "USER"}
              onValueChange={field.onChange}
              options={ACCOUNT_TYPES}
              placeholder="نقش خود را انتخاب کنید"
            />
          )}
        />
        <p className="text-[11px] leading-4 text-muted">
          مشاور املاک، سرمایه‌گذار، خریدار/فروشنده، معمار، مهندس عمران یا
          نقشه‌بردار — قابل تغییر در پنل کاربری است.
        </p>
        {form.formState.errors.role ? (
          <p id="role-error" role="alert" className="text-xs text-danger">
            {form.formState.errors.role.message}
          </p>
        ) : null}
      </div>

      <div className="space-y-2">
        <Label htmlFor="password">رمز عبور</Label>
        <div className="relative">
          <Input
            id="password"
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
        <UserPlus className="size-4" aria-hidden="true" />
        {pending ? "در حال ثبت‌نام..." : "ثبت‌نام"}
      </Button>

      <p className="text-center text-xs text-muted">
        با ثبت‌نام،{" "}
        <Link href="/terms" className="text-secondary hover:underline">
          شرایط استفاده
        </Link>{" "}
        و{" "}
        <Link href="/privacy" className="text-secondary hover:underline">
          حریم خصوصی
        </Link>{" "}
        را می‌پذیرید.
      </p>
    </form>
  );
}
