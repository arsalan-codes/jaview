import { describe, expect, it, beforeEach } from "vitest";

import { signSessionToken, verifySessionToken } from "@/lib/session-token";

describe("session-token", () => {
  beforeEach(() => {
    process.env.AUTH_SECRET = "test-secret-key-with-32-characters!!";
  });

  it("signs and verifies a token round-trip", async () => {
    const jwt = await signSessionToken("user-1", "session-1");
    const claims = await verifySessionToken(jwt);
    expect(claims).toEqual({ userId: "user-1", sessionId: "session-1" });
  });

  it("rejects tampered tokens", async () => {
    const jwt = await signSessionToken("user-1", "session-1");
    const tampered = `${jwt.slice(0, -4)}aaaa`;
    expect(await verifySessionToken(tampered)).toBeNull();
  });

  it("rejects tokens signed with a different secret", async () => {
    const jwt = await signSessionToken("user-1", "session-1");
    process.env.AUTH_SECRET = "another-secret-key-with-32-characters";
    expect(await verifySessionToken(jwt)).toBeNull();
  });
});
