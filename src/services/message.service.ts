import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";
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
  const conversations = await prisma.conversation.findMany({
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
    },
    orderBy: { updatedAt: "desc" },
    take: 50,
  });

  if (conversations.length === 0) return [];

  // Count only incoming messages newer than this user's lastReadAt.
  // Counting all messages from other senders made the badge grow forever,
  // even after a conversation had already been opened and read.
  const unreadRows = await prisma.$queryRaw<
    Array<{ conversationId: string; unread: number }>
  >`
    SELECT
      cp."conversationId" AS "conversationId",
      COUNT(m."id")::int AS "unread"
    FROM "ConversationParticipant" cp
    LEFT JOIN "Message" m
      ON m."conversationId" = cp."conversationId"
      AND m."senderId" <> cp."userId"
      AND (cp."lastReadAt" IS NULL OR m."createdAt" > cp."lastReadAt")
    WHERE cp."userId" = ${user.id}
    GROUP BY cp."conversationId"
  `;

  const unreadByConversation = new Map(
    unreadRows.map((row) => [row.conversationId, row.unread]),
  );

  // Keep the existing DTO contract used by the dashboard badge.
  return conversations.map((conversation) => ({
    ...conversation,
    _count: { messages: unreadByConversation.get(conversation.id) ?? 0 },
  }));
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
      // A direct conversation about a property is a separate thread.
      // Treat null as a distinct scope to preserve general-purpose chats.
      propertyId: propertyId ?? null,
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

export type MessagePageOptions = {
  limit?: number;
  beforeId?: string;
  afterId?: string;
};

export type MessagePage = {
  messages: Prisma.MessageGetPayload<{
    include: { sender: { select: { id: true; name: true; avatarUrl: true } } };
  }>[];
  hasMore: boolean;
  nextCursor: string | null;
};

export async function listMessages(
  user: AuthUser,
  conversationId: string,
  options: MessagePageOptions = {},
): Promise<MessagePage> {
  await assertParticipant(user, conversationId);

  const limit = Math.max(1, Math.min(options.limit ?? 100, 100));
  if (options.beforeId && options.afterId) {
    throw forbidden("نشانگر صفحه‌بندی پیام نامعتبر است.");
  }

  const cursorId = options.beforeId ?? options.afterId;
  const cursor = cursorId
    ? await prisma.message.findFirst({
        where: { id: cursorId, conversationId },
        select: { id: true, createdAt: true },
      })
    : null;
  if (cursorId && !cursor) throw notFound("نشانگر پیام پیدا نشد.");

  const direction = options.afterId ? "asc" : "desc";
  const where: Prisma.MessageWhereInput = { conversationId };

  if (cursor) {
    where.OR = options.afterId
      ? [
          { createdAt: { gt: cursor.createdAt } },
          { createdAt: cursor.createdAt, id: { gt: cursor.id } },
        ]
      : [
          { createdAt: { lt: cursor.createdAt } },
          { createdAt: cursor.createdAt, id: { lt: cursor.id } },
        ];
  }

  const rows = await prisma.message.findMany({
    where,
    include: { sender: { select: { id: true, name: true, avatarUrl: true } } },
    orderBy: [{ createdAt: direction }, { id: direction }],
    take: limit + 1,
  });

  const hasMore = rows.length > limit;
  const pageRows = rows.slice(0, limit);
  const messages = options.beforeId || (!options.afterId && !cursor)
    ? pageRows.reverse()
    : pageRows;

  // Reading the latest thread (including the polling path) marks it read.
  // Fetching older history alone must not clear unread state for messages
  // the user has not yet reached.
  if (!options.beforeId) {
    await prisma.conversationParticipant
      .update({
        where: { conversationId_userId: { conversationId, userId: user.id } },
        data: { lastReadAt: new Date() },
      })
      .catch(() => undefined);
  }

  return {
    messages,
    hasMore,
    nextCursor: options.beforeId
      ? messages[0]?.id ?? null
      : messages[messages.length - 1]?.id ?? null,
  };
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
