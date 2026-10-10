import type { Metadata } from "next";

import { getSessionUser } from "@/lib/auth";
import { EmptyState } from "@/components/ui/empty-state";
import { StartConversation } from "@/components/dashboard/start-conversation";
import { listMyConversations } from "@/services/message.service";
import { formatRelativeTime } from "@/lib/format";
import { MessageSquare } from "lucide-react";
import Link from "next/link";

export const metadata: Metadata = {
  title: "پیام‌ها",
};

/**
 * /dashboard/messages — conversation list (spec §13, §14).
 *
 * `?agent=<userId>` kicks off (or resumes) a thread with
 * that agent, then forwards to the chat page.
 */
export default async function MessagesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[]>>;
}) {
  const user = await getSessionUser();
  if (!user) return null;

  const params = await searchParams;
  const agentParam = params.agent;
  const targetUserId =
    typeof agentParam === "string" && agentParam.length > 0
      ? agentParam
      : null;

  if (targetUserId) {
    return (
      <div className="space-y-4">
        <h1 className="text-xl font-extrabold text-foreground sm:text-2xl">
          پیام‌ها
        </h1>
        <StartConversation targetUserId={targetUserId} />
      </div>
    );
  }

  const conversations = await listMyConversations(user);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-extrabold text-foreground sm:text-2xl">
          پیام‌ها
        </h1>
        <p className="mt-1 text-sm text-muted">
          گفت‌وگوهای شما با مشاوران و کاربران
        </p>
      </div>

      {conversations.length === 0 ? (
        <EmptyState
          title="هنوز پیامی دریافت نکرده‌اید"
          description="از صفحه آگهی، پیام به مشاور ارسال کنید."
          action={{ href: "/properties", label: "مشاهده آگهی‌ها" }}
        />
      ) : (
        <ul className="space-y-2">
          {conversations.map((conversation) => {
            const other = conversation.participants
              .map((p) => p.user)
              .find((u) => u.id !== user.id);
            const lastMessage = conversation.messages[0];
            return (
              <li key={conversation.id}>
                <Link
                  href={`/dashboard/messages/${conversation.id}`}
                  className="flex items-center gap-3 rounded-card border border-border-soft bg-surface p-4 shadow-card transition-shadow hover:shadow-pop"
                >
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-secondary-container text-secondary">
                    <MessageSquare className="size-5" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className="truncate text-sm font-bold text-foreground">
                        {other?.name ?? "مشاور"}
                      </span>
                      {conversation._count.messages > 0 ? (
                        <span className="flex size-5 items-center justify-center rounded-full bg-accent-600 text-[10px] font-bold text-white">
                          {conversation._count.messages}
                        </span>
                      ) : null}
                    </span>
                    {conversation.property ? (
                      <span className="block truncate text-[11px] text-muted">
                        {conversation.property.title}
                      </span>
                    ) : null}
                    {lastMessage ? (
                      <span className="block truncate text-xs text-muted">
                        {lastMessage.body}
                      </span>
                    ) : null}
                  </span>
                  {lastMessage ? (
                    <span className="shrink-0 text-[10px] text-muted">
                      {formatRelativeTime(lastMessage.createdAt)}
                    </span>
                  ) : null}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
