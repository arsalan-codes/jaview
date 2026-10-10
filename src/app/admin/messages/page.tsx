import type { Metadata } from "next";

import { getSessionUser } from "@/lib/auth";
import { Card } from "@/components/ui/card";
import { prisma } from "@/lib/prisma";
import { formatRelativeTime, toPersianDigits } from "@/lib/format";
import Link from "next/link";

export const metadata: Metadata = {
  title: "پیام‌ها",
};

/**
 * /admin/messages — all conversations (spec §51).
 */
export default async function AdminMessagesPage() {
  const user = await getSessionUser();
  if (!user || user.role !== "ADMIN") return null;

  const conversations = await prisma.conversation.findMany({
    include: {
      participants: {
        include: { user: { select: { name: true, email: true } } },
      },
      property: { select: { id: true, slug: true, title: true } },
      messages: {
        select: { body: true, createdAt: true, sender: { select: { name: true } } },
        orderBy: { createdAt: "desc" },
        take: 1,
      },
      _count: { select: { messages: true } },
    },
    orderBy: { updatedAt: "desc" },
    take: 50,
  });

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-extrabold text-foreground sm:text-2xl">
          پیام‌ها
        </h1>
        <p className="mt-1 text-sm text-muted">
          {conversations.length.toLocaleString("fa-IR")} گفت‌وگو
        </p>
      </div>

      {conversations.length === 0 ? (
        <Card className="p-8 text-center text-sm text-muted shadow-card">
          هنوز گفت‌وگویی ثبت نشده است.
        </Card>
      ) : (
        <div className="space-y-2">
          {conversations.map((conversation) => (
            <Card
              key={conversation.id}
              className="p-4 shadow-card"
            >
              <div className="flex flex-wrap items-center gap-3">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-foreground">
                    {conversation.participants
                      .map((p) => p.user.name)
                      .join(" ↔ ")}
                  </p>
                  <p className="text-[11px] text-muted">
                    {conversation.participants
                      .map((p) => p.user.email)
                      .join(" / ")}
                  </p>
                  {conversation.property ? (
                    <Link
                      href={`/properties/${conversation.property.slug}`}
                      target="_blank"
                      className="mt-0.5 inline-block text-[11px] font-medium text-secondary hover:underline"
                    >
                      {conversation.property.title}
                    </Link>
                  ) : null}
                  {conversation.messages[0] ? (
                    <p className="mt-1 line-clamp-1 text-xs text-muted">
                      <span className="font-bold text-foreground">
                        {conversation.messages[0].sender?.name}:
                      </span>{" "}
                      {conversation.messages[0].body}
                    </p>
                  ) : null}
                </div>
                <div className="shrink-0 text-right text-[10px] text-muted">
                  <p>
                    {toPersianDigits(conversation._count.messages)} پیام
                  </p>
                  {conversation.messages[0] ? (
                    <p>
                      {formatRelativeTime(
                        conversation.messages[0].createdAt,
                      )}
                    </p>
                  ) : null}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
