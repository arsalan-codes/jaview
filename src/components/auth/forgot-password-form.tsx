"use client";

import { Mail, ArrowRight } from "lucide-react";
import Link from "next/link";
import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { forgotPasswordSchema } from "@/validations/auth";

/**
 * Password recovery request form.
 */
export function ForgotPasswordForm() {
  const [sent, setSent] = React.useState(false);
  const [pending, setPending] = React.useState(false);

  const form = useForm<z.infer<typeof forgotPasswordSchema>>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
  });

  async function onSubmit(values: z.infer<typeof forgotPasswordSchema>) {
    setPending(true);
    try {
      await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      setSent(true);
    } catch {
      toast.error("خطایی رخ داد. دوباره تلاش کنید.");
    } finally {
      setPending(false);
    }
  }

  if (sent) {
    return (
      <div className="text-center">
        <span className="mx-auto mb-3 flex size-12 items-center justify-center rounded-full bg-success-soft text-success">
          <Mail className="size-6" aria-hidden="true" />
        </span>
        <h2 className="text-base font-bold text-foreground">
          لینک بازیابی ارسال شد
        </h2>
        <p className="mt-2 text-sm text-muted">
          اگر ایمیل وارد‌شده در سیستم ثبت شده باشد، لینک بازیابی رمز
          عبور برای شما ارسال شد. لطفاً صندوق ورودی (و پوشه اسپم) خود
          را بررسی کنید.
        </p>
        <Link
          href="/login"
          className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-accent-600 hover:underline"
        >
          بازگشت به صفحه ورود
          <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="email">ایمیل</Label>
        <Input
          id="email"
          type="email"
          dir="ltr"
          placeholder="example@email.com"
          autoComplete="email"
          {...form.register("email")}
        />
        {form.formState.errors.email ? (
          <p className="text-xs text-danger">
            {form.formState.errors.email.message}
          </p>
        ) : null}
      </div>

      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? "در حال ارسال..." : "ارسال لینک بازیابی"}
      </Button>
    </form>
  );
}
