import { describe, expect, it } from "vitest";

import {
  calculateCommission,
  calculateInstallment,
  calculatePricePerMeter,
  VAT_RATE_PERCENT,
} from "@/lib/calculators";

describe("calculateCommission", () => {
  it("applies the percentage and adds VAT on the commission", () => {
    const result = calculateCommission({ price: 6_000_000_000, percent: 1 });
    expect(result.commission).toBe(60_000_000);
    expect(result.vat).toBeCloseTo(60_000_000 * (VAT_RATE_PERCENT / 100), 6);
    expect(result.total).toBeCloseTo(
      60_000_000 * (1 + VAT_RATE_PERCENT / 100),
      6,
    );
  });

  it("keeps a zero price at zero", () => {
    expect(calculateCommission({ price: 0, percent: 1 })).toEqual({
      commission: 0,
      vat: 0,
      total: 0,
    });
  });

  it("never returns a negative commission", () => {
    const result = calculateCommission({ price: -100, percent: 1 });
    expect(result.commission).toBe(0);
    expect(result.total).toBe(0);
  });

  it("honours a custom VAT rate", () => {
    const result = calculateCommission({
      price: 1_000_000,
      percent: 2,
      vatPercent: 0,
    });
    expect(result.vat).toBe(0);
    expect(result.total).toBe(20_000);
  });
});

describe("calculatePricePerMeter", () => {
  it("divides the price by the area", () => {
    expect(calculatePricePerMeter({ price: 6_000_000_000, area: 95 })).toBe(
      6_000_000_000 / 95,
    );
  });

  it("returns null without a usable area", () => {
    expect(calculatePricePerMeter({ price: 1_000, area: 0 })).toBeNull();
    expect(calculatePricePerMeter({ price: 1_000, area: -5 })).toBeNull();
  });
});

describe("calculateInstallment", () => {
  it("splits the financed amount equally without interest", () => {
    const result = calculateInstallment({
      amount: 1_200_000_000,
      downPayment: 200_000_000,
      months: 12,
      annualRatePercent: 0,
    });
    expect(result?.monthly).toBeCloseTo(1_000_000_000 / 12, 6);
    expect(result?.financed).toBe(1_000_000_000);
    expect(result?.totalInterest).toBe(0);
    expect(result?.totalPaid).toBe(1_200_000_000);
  });

  it("charges interest on the financed part only", () => {
    const result = calculateInstallment({
      amount: 1_200_000_000,
      downPayment: 200_000_000,
      months: 12,
      annualRatePercent: 24,
    });
    expect(result).not.toBeNull();
    expect(result!.monthly).toBeGreaterThan(100_000_000 / 12);
    expect(result!.totalInterest).toBeGreaterThan(0);
    expect(result!.totalPaid).toBeCloseTo(200_000_000 + result!.monthly * 12, 4);
  });

  it("returns null for an impossible term", () => {
    expect(
      calculateInstallment({ amount: 1_000_000, months: 0 }),
    ).toBeNull();
    expect(
      calculateInstallment({ amount: 0, months: 12 }),
    ).toBeNull();
  });

  it("treats a fully paid amount as no instalments", () => {
    const result = calculateInstallment({
      amount: 1_000_000,
      downPayment: 1_000_000,
      months: 12,
    });
    expect(result?.monthly).toBe(0);
    expect(result?.totalInterest).toBe(0);
  });
});
