import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  findConversations: vi.fn(),
  queryUnread: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    conversation: { findMany: mocks.findConversations },
    $queryRaw: mocks.queryUnread,
  },
}));

import { listMyConversations } from "@/services/message.service";
import type { AuthUser } from "@/lib/rbac";

const user: AuthUser = {
  id: "user-1",
  name: "Test User",
  email: "test@example.com",
  phone: null,
  role: "USER",
  status: "ACTIVE",
  avatarUrl: null,
  agentProfileId: null,
};

const conversation = {
  id: "conversation-1",
  participants: [],
  property: null,
  messages: [],
};

describe("listMyConversations unread counts", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.findConversations.mockResolvedValue([conversation]);
  });

  it("uses messages newer than lastReadAt for the badge", async () => {
    mocks.queryUnread.mockResolvedValue([
      { conversationId: "conversation-1", unread: 2 },
    ]);

    const rows = await listMyConversations(user);

    expect(rows[0]._count.messages).toBe(2);
    const template = mocks.queryUnread.mock.calls[0][0] as TemplateStringsArray;
    expect(template.join(" ")).toContain('m."createdAt" > cp."lastReadAt"');
    expect(template.join(" ")).toContain('m."senderId" <> cp."userId"');
  });

  it("returns zero when no incoming messages are unread", async () => {
    mocks.queryUnread.mockResolvedValue([
      { conversationId: "conversation-1", unread: 0 },
    ]);

    const rows = await listMyConversations(user);

    expect(rows[0]._count.messages).toBe(0);
  });

  it("does not execute an unread aggregation when there are no conversations", async () => {
    mocks.findConversations.mockResolvedValue([]);

    await expect(listMyConversations(user)).resolves.toEqual([]);
    expect(mocks.queryUnread).not.toHaveBeenCalled();
  });
});
