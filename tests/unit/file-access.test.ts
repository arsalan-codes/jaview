import { describe, expect, it } from "vitest";

import { canReadModelFile } from "@/lib/file-access";

describe("private model file access", () => {
  it("allows anonymous reads only when a model is linked to a published property", () => {
    expect(canReadModelFile({
      ownerId: "owner-1",
      published: true,
      signedOwnerId: null,
      user: null,
    })).toBe(true);
  });

  it("allows a valid owner-bound signed URL for an unpublished model", () => {
    expect(canReadModelFile({
      ownerId: "owner-1",
      published: false,
      signedOwnerId: "owner-1",
      user: null,
    })).toBe(true);
  });

  it("allows the owner or an administrator session", () => {
    expect(canReadModelFile({
      ownerId: "owner-1",
      published: false,
      signedOwnerId: null,
      user: { id: "owner-1", role: "USER" },
    })).toBe(true);
    expect(canReadModelFile({
      ownerId: "owner-1",
      published: false,
      signedOwnerId: null,
      user: { id: "admin-1", role: "ADMIN" },
    })).toBe(true);
  });

  it("rejects an unrelated user and a token issued to another owner", () => {
    expect(canReadModelFile({
      ownerId: "owner-1",
      published: false,
      signedOwnerId: "owner-2",
      user: { id: "visitor-1", role: "USER" },
    })).toBe(false);
  });
});
