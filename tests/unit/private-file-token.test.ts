import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  createPrivateFileToken,
  createPrivateFileUrl,
  verifyPrivateFileToken,
} from "@/lib/private-file-token";

const key = "2026/1790000000000-private.glb";

describe("private model file token", () => {
  const originalAuthSecret = process.env.AUTH_SECRET;
  const originalFileSecret = process.env.FILE_PROXY_SECRET;

  beforeEach(() => {
    process.env.AUTH_SECRET = "test-secret-with-at-least-32-characters";
    delete process.env.FILE_PROXY_SECRET;
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-01T12:00:00.000Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
    if (originalAuthSecret === undefined) delete process.env.AUTH_SECRET;
    else process.env.AUTH_SECRET = originalAuthSecret;
    if (originalFileSecret === undefined) delete process.env.FILE_PROXY_SECRET;
    else process.env.FILE_PROXY_SECRET = originalFileSecret;
  });

  it("binds a token to the exact key and owner", () => {
    const token = createPrivateFileToken(key, "owner-1");
    expect(verifyPrivateFileToken(token, key)?.ownerId).toBe("owner-1");
    expect(verifyPrivateFileToken(token, "2026/1790000000000-other.glb")).toBeNull();
    expect(createPrivateFileUrl(key, "owner-1")).toContain("/api/files/");
    expect(createPrivateFileUrl(key, "owner-1")).toContain("?token=");
  });

  it("rejects tampered, malformed and oversized tokens", () => {
    const token = createPrivateFileToken(key, "owner-1");
    expect(verifyPrivateFileToken(`${token.slice(0, -1)}x`, key)).toBeNull();
    expect(verifyPrivateFileToken("not-a-token", key)).toBeNull();
    expect(verifyPrivateFileToken("x".repeat(2_049), key)).toBeNull();
    expect(verifyPrivateFileToken(null, key)).toBeNull();
  });

  it("expires after one hour", () => {
    const token = createPrivateFileToken(key, "owner-1");
    vi.advanceTimersByTime(60 * 60 * 1000);
    expect(verifyPrivateFileToken(token, key)).toBeNull();
  });

  it("rejects invalid keys and missing signing secrets", () => {
    expect(() => createPrivateFileToken("../secret.glb", "owner-1")).toThrow(
      /invalid storage key/,
    );
    delete process.env.AUTH_SECRET;
    expect(() => createPrivateFileToken(key, "owner-1")).toThrow(
      /FILE_PROXY_SECRET|AUTH_SECRET/,
    );
  });

  it("uses a dedicated FILE_PROXY_SECRET when configured", () => {
    const oldToken = createPrivateFileToken(key, "owner-1");
    process.env.FILE_PROXY_SECRET = "different-file-secret-with-32-chars";
    expect(verifyPrivateFileToken(oldToken, key)).toBeNull();
    const newToken = createPrivateFileToken(key, "owner-1");
    expect(verifyPrivateFileToken(newToken, key)?.ownerId).toBe("owner-1");
  });
});
