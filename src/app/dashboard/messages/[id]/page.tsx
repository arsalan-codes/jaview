import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";

import { getSessionUser } from "@/lib/auth";
import { ChatRoom } from "@/components/dashboard/chat-room";
import { prisma } from "@/lib/prisma";
import { listMessages } from "@/services/message.service";
import { ArrowRight } from "lucide-react";

export const metadata: Metadata = {
  title: "گفت‌وگو",
};

export default async function ConversationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await getSessionUser();
  if (!user) return null;

  const conversation = await prisma.conversation.findUnique({
    where: { id },
    include: {
      participants: {
        include: { user: { select: { id: true, name: true } } },
      },
      property: { select: { id: true, slug: true, title: true } },
    },
  });
  if (!conversation) notFound();
  if (!conversation.participants.some((p) => p.userId === user.id)) {
    notFound();
  }

  const messagePage = await listMessages(user, id, { limit: 100 });
  const other = conversation.participants
    .map((p) => p.user)
    .find((u) => u.id !== user.id);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <Link
          href="/dashboard/messages"
          className="text-muted hover:text-foreground"
          aria-label="بازگشت به فهرست پیام‌ها"
        >
          <ArrowRight className="size-5" aria-hidden="true" />
        </Link>
        <div>
          <h1 className="text-lg font-extrabold text-foreground">
            {other?.name ?? "گفت‌وگو"}
          </h1>
          {conversation.property ? (
            <Link
              href={`/properties/${conversation.property.slug}`}
              className="text-xs text-secondary hover:underline"
            >
              {conversation.property.title}
            </Link>
          ) : null}
        </div>
      </div>

      <ChatRoom
        conversationId={id}
        initialHasMore={messagePage.hasMore}
        currentUserId={user.id}
        initialMessages={messagePage.messages.map((message) => ({
          id: message.id,
          body: message.body,
          createdAt: message.createdAt,
          senderId: message.senderId,
          sender: message.sender,
        }))}
      />
    </div>
  );
}
