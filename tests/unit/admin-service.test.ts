import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  transaction: vi.fn(),
  queryRaw: vi.fn(),
  findUniqueOrThrow: vi.fn(),
  findUnique: vi.fn(),
  count: vi.fn(),
  update: vi.fn(),
  delete: vi.fn(),
  activityCreate: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: { $transaction: mocks.transaction },
}));

vi.mock("@/lib/logger", () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

import {
  changeUserRole,
  deleteUser,
  setUserStatus,
} from "@/services/admin.service";
import type { AuthUser } from "@/lib/rbac";

const admin: AuthUser = {
  id: "admin-1",
  name: "Active Admin",
  email: "admin@example.com",
  phone: null,
  role: "ADMIN",
  status: "ACTIVE",
  avatarUrl: null,
  agentProfileId: null,
};

const target = { id: "admin-2", role: "ADMIN", status: "ACTIVE" };
const safeUser = {
  id: "admin-2",
  name: "Other Admin",
  email: "other@example.com",
  phone: null,
  role: "USER",
  status: "ACTIVE",
  avatarUrl: null,
  createdAt: new Date("2026-01-01T00:00:00.000Z"),
  lastLoginAt: null,
};

describe("active administrator roster protection", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.queryRaw.mockResolvedValue([]);
    mocks.findUniqueOrThrow.mockResolvedValue(target);
    mocks.findUnique.mockResolvedValue(target);
    mocks.count.mockResolvedValue(1);
    mocks.update.mockResolvedValue(safeUser);
    mocks.delete.mockResolvedValue({ id: target.id });
    mocks.activityCreate.mockResolvedValue({});
    mocks.transaction.mockImplementation(async (callback) => callback({
      $queryRaw: mocks.queryRaw,
      user: {
        findUniqueOrThrow: mocks.findUniqueOrThrow,
        findUnique: mocks.findUnique,
        count: mocks.count,
        update: mocks.update,
        delete: mocks.delete,
      },
      activityLog: { create: mocks.activityCreate },
    }));
  });

  it("locks the admin roster before checking or changing a role", async () => {
    mocks.count.mockResolvedValue(2);

    await changeUserRole(admin, target.id, "USER");

    expect(mocks.queryRaw).toHaveBeenCalledOnce();
    expect(mocks.queryRaw.mock.invocationCallOrder[0]).toBeLessThan(
      mocks.findUniqueOrThrow.mock.invocationCallOrder[0],
    );
    expect(mocks.findUniqueOrThrow.mock.invocationCallOrder[0]).toBeLessThan(
      mocks.count.mock.invocationCallOrder[0],
    );
    expect(mocks.count.mock.invocationCallOrder[0]).toBeLessThan(
      mocks.update.mock.invocationCallOrder[0],
    );
  });

  it("prevents demoting the final active administrator", async () => {
    await expect(changeUserRole(admin, target.id, "USER")).rejects.toThrow(
      /آخرین مدیر فعال/,
    );
    expect(mocks.update).not.toHaveBeenCalled();
    expect(mocks.activityCreate).not.toHaveBeenCalled();
  });

  it("prevents disabling the final active administrator", async () => {
    await expect(setUserStatus(admin, target.id, "DISABLED")).rejects.toThrow(
      /آخرین مدیر فعال/,
    );
    expect(mocks.update).not.toHaveBeenCalled();
    expect(mocks.activityCreate).not.toHaveBeenCalled();
  });

  it("prevents deleting the final active administrator", async () => {
    await expect(deleteUser(admin, target.id)).rejects.toThrow(
      /آخرین مدیر فعال/,
    );
    expect(mocks.delete).not.toHaveBeenCalled();
    expect(mocks.activityCreate).not.toHaveBeenCalled();
  });

  it("allows demotion when another active administrator remains", async () => {
    mocks.count.mockResolvedValue(2);

    await expect(changeUserRole(admin, target.id, "USER")).resolves.toEqual(safeUser);
    expect(mocks.update).toHaveBeenCalledOnce();
    expect(mocks.activityCreate).toHaveBeenCalledOnce();
  });

  it("allows deletion when another active administrator remains", async () => {
    mocks.count.mockResolvedValue(2);

    await expect(deleteUser(admin, target.id)).resolves.toBeUndefined();
    expect(mocks.delete).toHaveBeenCalledOnce();
    expect(mocks.activityCreate).toHaveBeenCalledOnce();
  });

  it("rejects stale disabled or pending administrator objects", async () => {
    await expect(changeUserRole(
      { ...admin, status: "DISABLED" },
      target.id,
      "USER",
    )).rejects.toThrow(/مدیر فعال/);
    await expect(setUserStatus(
      { ...admin, status: "PENDING" },
      target.id,
      "DISABLED",
    )).rejects.toThrow(/مدیر فعال/);
    expect(mocks.transaction).not.toHaveBeenCalled();
  });
});
