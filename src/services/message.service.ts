import { prisma } from "@/lib/prisma";
import { forbidden, notFound } from "@/lib/errors";
import type { AuthUser } from "@/lib/rbac";

/**
 * Messaging service (spec §13–§14).
 *
 * A conversation is uniquely identified by its two
 * participants + optional property. Unread tracking
 * uses ConversationParticipant.lastReadAt.
 */

export async function listMyConversations(user: AuthUser) {
  return prisma.conversation.findMany({
    where: { participants: { some: { userId: user.id } } },
    include: {
      participants: {
        include: { user: { select: { id: true, name: true, avatarUrl: true } } },
      },
      property: { select: { id: true, slug: true, title: true } },
      messages: {
        select: { id: true, body: true, createdAt: true, senderId: true },
        orderBy: { createdAt: "desc" },
        take: 1,
      },
      _count: {
        select: { messages: { where: { senderId: { not: user.id } } } },
      },
    },
    orderBy: { updatedAt: "desc" },
    take: 50,
  });
}

/** Get or create a 1:1 conversation (optionally about a property). */
export async function getOrCreateConversation(
  user: AuthUser,
  otherUserId: string,
  propertyId?: string | null,
) {
  if (otherUserId === user.id) {
    throw forbidden("نمی‌توانید با خودتان گفتگو کنید.");
  }

  const other = await prisma.user.findUnique({
    where: { id: otherUserId },
    select: { id: true },
  });
  if (!other) throw notFound("کاربر مقصد پیدا نشد.");

  // Find an existing 1:1 conversation between the two.
  const existing = await prisma.conversation.findFirst({
    where: {
      participants: { every: { userId: { in: [user.id, otherUserId] } } },
      AND: [
        { participants: { some: { userId: user.id } } },
        { participants: { some: { userId: otherUserId } } },
      ],
    },
    orderBy: { updatedAt: "desc" },
  });
  if (existing) return existing;

  return prisma.conversation.create({
    data: {
      propertyId: propertyId ?? null,
      participants: {
        create: [{ userId: user.id }, { userId: otherUserId }],
      },
    },
  });
}

async function assertParticipant(user: AuthUser, conversationId: string) {
  const participant = await prisma.conversationParticipant.findUnique({
    where: { conversationId_userId: { conversationId, userId: user.id } },
    select: { conversationId: true },
  });
  if (!participant) throw forbidden("شما عضوی از این گفتگو نیستید.");
}

export async function listMessages(user: AuthUser, conversationId: string) {
  await assertParticipant(user, conversationId);

  const messages = await prisma.message.findMany({
    where: { conversationId },
    include: { sender: { select: { id: true, name: true, avatarUrl: true } } },
    orderBy: { createdAt: "asc" },
    take: 200,
  });

  // Mark as read.
  await prisma.conversationParticipant
    .update({
      where: { conversationId_userId: { conversationId, userId: user.id } },
      data: { lastReadAt: new Date() },
    })
    .catch(() => undefined);

  return messages;
}

export async function sendMessage(
  user: AuthUser,
  conversationId: string,
  body: string,
) {
  if (!body.trim()) throw forbidden("متن پیام خالی است.");
  await assertParticipant(user, conversationId);

  const message = await prisma.message.create({
    data: { conversationId, senderId: user.id, body: body.trim() },
    include: { sender: { select: { id: true, name: true, avatarUrl: true } } },
  });

  await prisma.conversation.update({
    where: { id: conversationId },
    data: { updatedAt: new Date(), lastMessageAt: new Date() },
  });

  return message;
}

/** Total unread across all my conversations. */
export async function unreadCount(user: AuthUser): Promise<number> {
  const memberships = await prisma.conversationParticipant.findMany({
    where: { userId: user.id },
    select: {
      conversationId: true,
      lastReadAt: true,
    },
  });

  let total = 0;
  for (const membership of memberships) {
    total += await prisma.message.count({
      where: {
        conversationId: membership.conversationId,
        senderId: { not: user.id },
        createdAt: membership.lastReadAt
          ? { gt: membership.lastReadAt }
          : undefined,
      },
    });
  }
  return total;
}
