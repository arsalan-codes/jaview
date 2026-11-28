import { describe, expect, it } from "vitest";

import { canCreateProperty, canManageProperty, isActiveUser, isAdmin } from "@/lib/rbac";

const activeUser = { id: "u1", role: "USER" as const, status: "ACTIVE" as const };
const otherUser = { id: "u2", role: "USER" as const, status: "ACTIVE" as const };
const admin = { id: "admin1", role: "ADMIN" as const, status: "ACTIVE" as const };
const disabledAdmin = { id: "admin2", role: "ADMIN" as const, status: "DISABLED" as const };
const pendingUser = { id: "u3", role: "USER" as const, status: "PENDING" as const };

describe("isActiveUser", () => {
  it("allows only ACTIVE accounts", () => {
    expect(isActiveUser(activeUser)).toBe(true);
    expect(isActiveUser(pendingUser)).toBe(false);
    expect(isActiveUser(disabledAdmin)).toBe(false);
    expect(isActiveUser(null)).toBe(false);
  });
});

describe("isAdmin", () => {
  it("requires ACTIVE status", () => {
    expect(isAdmin(admin)).toBe(true);
    expect(isAdmin(disabledAdmin)).toBe(false);
    expect(isAdmin(pendingUser)).toBe(false);
    expect(isAdmin(activeUser)).toBe(false);
    expect(isAdmin(null)).toBe(false);
  });
});

describe("canManageProperty", () => {
  const property = { createdById: "u1", agent: null };

  it("allows the creator", () => {
    expect(canManageProperty(activeUser, property)).toBe(true);
  });

  it("denies other users", () => {
    expect(canManageProperty(otherUser, property)).toBe(false);
  });

  it("allows admins", () => {
    expect(canManageProperty(admin, property)).toBe(true);
  });

  it("allows the assigned agent", () => {
    expect(
      canManageProperty(otherUser, {
        createdById: "u1",
        agent: { userId: "u2" },
      }),
    ).toBe(true);
  });

  it("denies anonymous users", () => {
    expect(canManageProperty(null, property)).toBe(false);
  });
});

describe("canCreateProperty", () => {
  it("allows every authenticated active role", () => {
    expect(canCreateProperty(activeUser)).toBe(true);
    expect(canCreateProperty(null)).toBe(false);
  });
});
