import { describe, expect, it } from "vitest";

import {
  DEMO_AGENT_EMAILS,
  DEMO_SHARED_ACCOUNT_EMAILS,
  isDemoAccount,
} from "@/config/demo";

describe("isDemoAccount", () => {
  it("recognises the seeded agents", () => {
    for (const email of DEMO_AGENT_EMAILS) {
      expect(isDemoAccount(email)).toBe(true);
    }
  });

  it("recognises the shared demo logins", () => {
    for (const email of DEMO_SHARED_ACCOUNT_EMAILS) {
      expect(isDemoAccount(email)).toBe(true);
    }
  });

  it("ignores case and surrounding whitespace", () => {
    expect(isDemoAccount("  Sara@Malekano.IR ")).toBe(true);
  });

  it("never flags a real account", () => {
    expect(isDemoAccount("owner@example.com")).toBe(false);
    expect(isDemoAccount("user5@example.com")).toBe(false);
    expect(isDemoAccount("sara@jaview.ir")).toBe(false);
    expect(isDemoAccount(null)).toBe(false);
    expect(isDemoAccount(undefined)).toBe(false);
    expect(isDemoAccount("")).toBe(false);
  });
});
