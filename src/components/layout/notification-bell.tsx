"use client";

import { Bell } from "lucide-react";
import Link from "next/link";
import * as React from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import type { NotificationType } from "@/generated/prisma/enums";
import { formatRelativeTime, toPersianDigits } from "@/lib/format";
import type { AuthUser } from "@/lib/rbac";

type Notification = {
  id: string;
  type: NotificationType;
  title: string;
  body: string | null;
  link: string | null;
  readAt: Date | string | null;
  createdAt: string;
};

/**
 * Notification bell in the header (spec §23).
 * Primary transport is SSE (/api/notifications/stream);
 * falls back to 120s polling if EventSource errors.
 */
export function NotificationBell({ user }: { user: AuthUser | null }) {
  const queryClient = useQueryClient();
  const { data } = useQuery({
    queryKey: ["notifications", "unread"],
    queryFn: async () => {
      const res = await fetch("/api/notifications?limit=10", {
        cache: "no-store",
      });
      if (!res.ok) return null;
      return (await res.json()) as {
        data: { notifications: Notification[]; unreadCount: number };
      };
    },
    enabled: Boolean(user),
    refetchInterval: 120_000,
    staleTime: 30_000,
  });

  React.useEffect(() => {
    if (!user || typeof EventSource === "undefined") return;
    const source = new EventSource("/api/notifications/stream");
    source.onmessage = () => {
      void queryClient.invalidateQueries({
        queryKey: ["notifications", "unread"],
      });
    };
    return () => source.close();
  }, [user, queryClient]);

  if (!user) return null;

  const notifications = data?.data.notifications ?? [];
  const unreadCount = data?.data.unreadCount ?? 0;

  return (
    <DropdownMenu
      trigger={
        <Button
          variant="ghost"
          size="iconSm"
          className="relative size-11 rounded-full text-white/85 hover:bg-white/10 hover:text-white focus-visible:outline-tertiary!"
          aria-label={`نوتیفیکیشن‌ها — ${unreadCount} نخوانده`}
        >
          <Bell className="size-4" aria-hidden="true" />
          {unreadCount > 0 ? (
            <span
              className="absolute -end-0.5 -top-0.5 flex size-4 items-center justify-center rounded-full bg-danger text-[10px] font-bold text-on-primary"
              aria-hidden="true"
            >
              {unreadCount > 9 ? "۹+" : toPersianDigits(unreadCount)}
            </span>
          ) : null}
        </Button>
      }
      align="end"
      className="w-80"
    >
      <DropdownMenuLabel>نوتیفیکیشن‌ها</DropdownMenuLabel>
      <DropdownMenuSeparator />
      {notifications.length === 0 ? (
        <p className="px-2 py-4 text-center text-xs text-muted">
          نوتیفیکیشنی ندارید.
        </p>
      ) : (
        notifications.map((notification) => (
          <DropdownMenuItem key={notification.id} asChild>
            <Link href={notification.link ?? "/dashboard"} className="w-full">
              <span className="flex w-full flex-col gap-0.5">
                <span
                  className={`text-xs font-medium ${
                    notification.readAt ? "text-muted" : "text-foreground"
                  }`}
                >
                  {notification.title}
                </span>
                {notification.body ? (
                  <span className="line-clamp-2 text-[11px] text-muted">
                    {notification.body}
                  </span>
                ) : null}
                <span className="text-[10px] text-muted">
                  {formatRelativeTime(notification.createdAt)}
                </span>
              </span>
            </Link>
          </DropdownMenuItem>
        ))
      )}
      {unreadCount > 0 ? (
        <>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            onSelect={() => {
              void fetch("/api/notifications", { method: "PATCH" }).then(
                () => {
                  window.location.reload();
                },
              );
            }}
          >
            علامت‌گذاری همه به‌عنوان خوانده شده
          </DropdownMenuItem>
        </>
      ) : null}
    </DropdownMenu>
  );
}
