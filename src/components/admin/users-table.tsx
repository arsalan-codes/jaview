"use client";

import * as React from "react";
import type { Role } from "@/generated/prisma/enums";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Avatar } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import { ROLES, statusClass, USER_STATUSES } from "@/config/catalog";
import { toPersianDigits, formatJalaliDate, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { AuthUser } from "@/lib/rbac";

/**
 * Admin users table with role + status actions (spec §46).
 */

type AdminUser = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: Role;
  status: "ACTIVE" | "PENDING" | "DISABLED";
  avatarUrl: string | null;
  createdAt: Date | string;
  lastLoginAt: Date | string | null;
  listingCount: number;
  isAgent: boolean;
  agentVerified: boolean;
  agentLicenseNumber: string | null;
  agentOfficeName: string | null;
};

export function UsersTable({
  users,
  currentUser,
}: {
  users: AdminUser[];
  currentUser: AuthUser;
}) {
  const router = useRouter();
  const [pendingId, setPendingId] = React.useState<string | null>(null);

  async function mutate(id: string, action: string, extra?: Record<string, unknown>) {
    setPendingId(id);
    try {
      const res = await fetch(`/api/admin/users/${id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...extra }),
      });
      const payload = await res.json();
      if (!res.ok) {
        toast.error(payload.error?.message ?? "عملیات ناموفق بود");
        return;
      }
      toast.success("تغییرات ذخیره شد");
      router.refresh();
    } catch {
      toast.error("خطایی رخ داد.");
    } finally {
      setPendingId(null);
    }
  }

  async function remove(id: string, name: string) {
    if (!window.confirm(`آیا از حذف حساب «${name}» مطمئن هستید؟`)) return;
    setPendingId(id);
    try {
      const res = await fetch(`/api/admin/users/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const payload = await res.json();
        toast.error(payload.error?.message ?? "حذف ناموفق بود");
        return;
      }
      toast.success("حساب کاربری حذف شد");
      router.refresh();
    } catch {
      toast.error("خطایی رخ داد.");
    } finally {
      setPendingId(null);
    }
  }

  return (
    <div dir="ltr" className="overflow-x-auto rounded-card border border-border-soft bg-surface shadow-card">
      <table dir="rtl" className="w-full caption-bottom text-sm">
        <thead>
          <tr className="border-b border-border-soft">
            <th className="h-11 bg-surface-container-low px-3 text-start align-middle text-xs font-bold text-muted">
              کاربر
            </th>
            <th className="h-11 bg-surface-container-low px-3 text-start align-middle text-xs font-bold text-muted">
              نقش
            </th>
            <th className="h-11 bg-surface-container-low px-3 text-start align-middle text-xs font-bold text-muted">
              پروفایل مشاور
            </th>
            <th className="h-11 bg-surface-container-low px-3 text-start align-middle text-xs font-bold text-muted">
              وضعیت
            </th>
            <th className="h-11 bg-surface-container-low px-3 text-start align-middle text-xs font-bold text-muted">
              آگهی
            </th>
            <th className="h-11 bg-surface-container-low px-3 text-start align-middle text-xs font-bold text-muted">
              ثبت‌نام
            </th>
            <th className="h-11 bg-surface-container-low px-3 text-start align-middle text-xs font-bold text-muted">
              آخرین ورود
            </th>
            <th className="h-11 bg-surface-container-low px-3 text-end align-middle text-xs font-bold text-muted">
              عملیات
            </th>
          </tr>
        </thead>
        <tbody>
          {users.map((user) => (
            <tr
              key={user.id}
              className="border-b border-border-soft transition-colors hover:bg-surface-container-low"
            >
              <td className="p-3">
                <div className="flex items-center gap-2.5">
                  <Avatar
                    src={user.avatarUrl}
                    fallback={user.name.slice(0, 1)}
                    className="size-8 text-xs"
                  />
                  <div className="min-w-0 leading-tight">
                    <p className="truncate font-bold text-foreground">
                      {user.name}
                    </p>
                    <p className="truncate text-[11px] text-muted" dir="ltr">
                      {user.email}
                    </p>
                    {user.phone ? (
                      <p className="text-[10px] text-muted" dir="ltr">
                        {user.phone}
                      </p>
                    ) : null}
                  </div>
                </div>
              </td>
              <td className="p-3">
                <DropdownMenu
                  trigger={
                    <button
                      type="button"
                      className="cursor-pointer rounded-md border border-border-soft bg-surface px-2 py-1 text-xs font-medium text-foreground hover:bg-primary-container"
                      disabled={pendingId === user.id}
                    >
                      {ROLES.find((r) => r.value === user.role)?.label ??
                        user.role}
                    </button>
                  }
                >
                  {ROLES.map((r) => (
                    <DropdownMenuItem
                      key={r.value}
                      disabled={
                        pendingId === user.id ||
                        (user.role === "ADMIN" && currentUser.id === user.id)
                      }
                      onSelect={(event) => {
                        event.preventDefault();
                        if (r.value !== user.role) {
                          void mutate(user.id, "role", { role: r.value });
                        }
                      }}
                    >
                      {r.label}
                      {r.value === user.role ? " ✓" : ""}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenu>
              </td>
              <td className="px-3 py-2">
                {user.role === "AGENT" ? (
                  <div className="flex flex-col items-start gap-1">
                    <span className="text-[10px] text-muted">
                      {user.agentOfficeName || "دفتر ثبت نشده"}
                    </span>
                    <span className="text-[10px] text-muted" dir="ltr">
                      {user.agentLicenseNumber || "مجوز ثبت نشده"}
                    </span>
                    <span className={cn(
                      "rounded px-1.5 py-0.5 text-[10px] font-semibold",
                      user.agentVerified ? "bg-success/10 text-success" : "bg-warning/10 text-warning",
                    )}>
                      {user.agentVerified ? "تأییدشده" : "در انتظار تأیید"}
                    </span>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={
                        pendingId === user.id ||
                        (!user.agentVerified && (user.status !== "ACTIVE" || !user.agentLicenseNumber?.trim()))
                      }
                      onClick={() => void mutate(user.id, "agentVerification", {
                        verified: !user.agentVerified,
                      })}
                    >
                      {user.agentVerified ? "لغو تأیید" : "تأیید پروفایل"}
                    </Button>
                  </div>
                ) : (
                  <span className="text-xs text-muted">—</span>
                )}
              </td>
              <td className="p-3">
                <DropdownMenu
                  trigger={
                    <span
                      className={cn(
                        "inline-flex cursor-pointer items-center rounded-md px-2 py-0.5 text-xs font-medium",
                        statusClass(user.status),
                      )}
                    >
                      {USER_STATUSES.find((s) => s.value === user.status)
                        ?.label ?? user.status}
                    </span>
                  }
                >
                  {USER_STATUSES.map((s) => (
                    <DropdownMenuItem
                      key={s.value}
                      disabled={pendingId === user.id}
                      onSelect={(event) => {
                        event.preventDefault();
                        if (s.value !== user.status) {
                          void mutate(user.id, "status", { status: s.value });
                        }
                      }}
                    >
                      {s.label}
                      {s.value === user.status ? " ✓" : ""}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenu>
              </td>
              <td className="p-3 text-xs text-muted">
                {toPersianDigits(user.listingCount)}
              </td>
              <td className="p-3 whitespace-nowrap text-xs text-muted">
                {formatJalaliDate(
                  typeof user.createdAt === "string"
                    ? user.createdAt
                    : user.createdAt.toISOString(),
                )}
              </td>
              <td className="p-3 whitespace-nowrap text-xs text-muted">
                {user.lastLoginAt
                  ? formatRelative(
                      typeof user.lastLoginAt === "string"
                        ? user.lastLoginAt
                        : user.lastLoginAt.toISOString(),
                    )
                  : "—"}
              </td>
              <td className="p-3">
                <div className="flex justify-end gap-1">
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={pendingId === user.id}
                    onClick={() => void remove(user.id, user.name)}
                    className="text-danger hover:bg-danger-container"
                  >
                    {pendingId === user.id ? (
                      <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      "حذف"
                    )}
                  </Button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function formatRelative(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return "همین حالا";
  if (minutes < 60) return `${formatNumber(minutes)} دقیقه پیش`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${formatNumber(hours)} ساعت پیش`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${formatNumber(days)} روز پیش`;
  return formatJalaliDate(iso);
}
