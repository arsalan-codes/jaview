"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Loader2, Save } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { agentProfileSchema, type AgentProfileFormInput, type AgentProfileInput } from "@/validations/agent";
import { useRouter } from "next/navigation";

type AgentInitial = AgentProfileInput & { isVerified: boolean };

export function AgentProfileForm({ initial }: { initial: AgentInitial }) {
  const router = useRouter();
  const [pending, setPending] = React.useState(false);
  const form = useForm<AgentProfileFormInput, unknown, AgentProfileInput>({
    resolver: zodResolver(agentProfileSchema),
    defaultValues: {
      officeName: initial.officeName,
      officeAddress: initial.officeAddress,
      licenseNumber: initial.licenseNumber,
      whatsapp: initial.whatsapp,
      website: initial.website,
      bio: initial.bio,
    },
  });

  async function onSubmit(values: AgentProfileInput) {
    setPending(true);
    try {
      const response = await fetch("/api/agents/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const payload = await response.json();
      if (!response.ok) {
        toast.error(payload.error?.message ?? "ذخیره پروفایل مشاور ناموفق بود.");
        return;
      }
      toast.success("اطلاعات مشاور ذخیره شد.");
      router.refresh();
    } catch {
      toast.error("ارتباط با سرور برقرار نشد.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
      <div>
        <h2 className="text-base font-extrabold text-foreground">پروفایل مشاور املاک</h2>
        <p className="mt-1 text-xs leading-6 text-muted">
          برای نمایش در فهرست مشاوران، اطلاعات دفتر و شماره مجوز را تکمیل کنید.
        </p>
        <p className={initial.isVerified ? "mt-2 text-xs font-semibold text-success" : "mt-2 text-xs font-semibold text-warning"}>
          {initial.isVerified
            ? "پروفایل شما توسط مدیریت تأیید شده است."
            : "پروفایل شما هنوز تأیید نشده و در فهرست عمومی نمایش داده نمی‌شود."}
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="agent-office">نام دفتر</Label>
          <Input id="agent-office" {...form.register("officeName")} />
          {form.formState.errors.officeName ? <p className="text-xs text-danger">{form.formState.errors.officeName.message}</p> : null}
        </div>
        <div className="space-y-2">
          <Label htmlFor="agent-license">شماره مجوز صنفی</Label>
          <Input id="agent-license" {...form.register("licenseNumber")} />
          {form.formState.errors.licenseNumber ? <p className="text-xs text-danger">{form.formState.errors.licenseNumber.message}</p> : null}
        </div>
        <div className="space-y-2 sm:col-span-2">
          <Label htmlFor="agent-address">نشانی دفتر</Label>
          <Input id="agent-address" {...form.register("officeAddress")} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="agent-whatsapp">شماره واتس‌اپ</Label>
          <Input id="agent-whatsapp" dir="ltr" {...form.register("whatsapp")} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="agent-website">وب‌سایت (اختیاری)</Label>
          <Input id="agent-website" dir="ltr" placeholder="https://" {...form.register("website")} />
          {form.formState.errors.website ? <p className="text-xs text-danger">{form.formState.errors.website.message}</p> : null}
        </div>
        <div className="space-y-2 sm:col-span-2">
          <Label htmlFor="agent-bio">معرفی مشاور</Label>
          <Textarea id="agent-bio" rows={4} {...form.register("bio")} />
          {form.formState.errors.bio ? <p className="text-xs text-danger">{form.formState.errors.bio.message}</p> : null}
        </div>
      </div>

      <p className="text-[11px] leading-5 text-muted">
        تغییر شماره مجوز، تأیید قبلی را لغو می‌کند و پروفایل باید دوباره توسط مدیریت بررسی شود.
      </p>
      <Button type="submit" disabled={pending}>
        {pending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Save className="size-4" aria-hidden="true" />}
        ذخیره اطلاعات مشاور
      </Button>
    </form>
  );
}
