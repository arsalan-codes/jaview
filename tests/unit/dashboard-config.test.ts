import { describe, expect, it } from "vitest";

import {
  dashboardGroupFor,
  dashboardNavFor,
  ROLE_LABELS,
} from "@/config/dashboard";

describe("dashboardNavFor", () => {
  it("keeps the property workflow for roles that can create listings", () => {
    for (const role of ["USER", "AGENT", "ADMIN"] as const) {
      const hrefs = dashboardNavFor(role).map((item) => item.href);
      expect(hrefs).toContain("/dashboard/properties/new");
      expect(hrefs).toContain("/dashboard/properties");
    }
  });

  it("never offers the listing workflow to roles that cannot create listings", () => {
    for (const role of [
      "INVESTOR",
      "ARCHITECT",
      "CIVIL_ENGINEER",
      "SURVEYOR",
    ] as const) {
      const hrefs = dashboardNavFor(role).map((item) => item.href);
      expect(hrefs).not.toContain("/dashboard/properties/new");
      expect(hrefs).not.toContain("/dashboard/properties");
      expect(hrefs).toContain("/dashboard/messages");
    }
  });

  it("gives specialists the 3D-model workspace", () => {
    for (const role of ["ARCHITECT", "CIVIL_ENGINEER", "SURVEYOR"] as const) {
      const hrefs = dashboardNavFor(role).map((item) => item.href);
      expect(hrefs).toContain("/dashboard/models");
    }
  });

  it("gives investors a discovery-oriented nav", () => {
    const hrefs = dashboardNavFor("INVESTOR").map((item) => item.href);
    expect(hrefs).toContain("/properties");
    expect(hrefs).not.toContain("/dashboard/models");
  });

  it("labels every account role", () => {
    for (const role of [
      "ADMIN",
      "AGENT",
      "USER",
      "INVESTOR",
      "ARCHITECT",
      "CIVIL_ENGINEER",
      "SURVEYOR",
    ] as const) {
      expect(ROLE_LABELS[role]).toBeTruthy();
    }
  });

  it("maps roles to dashboard groups", () => {
    expect(dashboardGroupFor("ADMIN")).toBe("agent");
    expect(dashboardGroupFor("AGENT")).toBe("agent");
    expect(dashboardGroupFor("USER")).toBe("seller");
    expect(dashboardGroupFor("INVESTOR")).toBe("investor");
    expect(dashboardGroupFor("ARCHITECT")).toBe("specialist");
    expect(dashboardGroupFor("CIVIL_ENGINEER")).toBe("specialist");
    expect(dashboardGroupFor("SURVEYOR")).toBe("specialist");
  });
});
