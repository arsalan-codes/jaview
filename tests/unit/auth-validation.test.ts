import { describe, expect, it } from "vitest";

import { registerSchema } from "@/validations/auth";
import {
  ACCOUNT_TYPES,
  ACCOUNT_TYPE_VALUES,
  ROLE_VALUES,
  ROLES,
} from "@/config/catalog";

/**
 * Role pickers drive both the registration select and the admin user
 * management table — the catalog lists and the zod schema must stay in
 * lockstep, and ADMIN must never be self-assignable at registration.
 */
describe("account-type catalog", () => {
  it("offers exactly the six user-level types", () => {
    expect(ACCOUNT_TYPE_VALUES).toEqual([
      "AGENT",
      "INVESTOR",
      "USER",
      "ARCHITECT",
      "CIVIL_ENGINEER",
      "SURVEYOR",
    ]);
  });

  it("never includes ADMIN in self-registration", () => {
    expect(ACCOUNT_TYPE_VALUES.includes("ADMIN" as never)).toBe(false);
    expect(ROLES.some((r) => r.value === "ADMIN")).toBe(true);
    expect(ROLE_VALUES).toContain("ADMIN");
  });
});

describe("registerSchema role", () => {
  const base = { name: "علی محمدی", email: "ali@example.com", password: "123456789" };

  it("defaults to no role (server maps it to USER)", () => {
    const parsed = registerSchema.parse(base);
    expect(parsed.role).toBeUndefined();
  });

  it.each(ACCOUNT_TYPE_VALUES)("accepts self-registration as %s", (role) => {
    expect(registerSchema.parse({ ...base, role }).role).toBe(role);
  });

  it("rejects ADMIN self-registration", () => {
    expect(registerSchema.safeParse({ ...base, role: "ADMIN" }).success).toBe(false);
  });
});
