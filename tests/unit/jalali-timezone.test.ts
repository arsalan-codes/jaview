import { afterEach, describe, expect, it } from "vitest";

import {
  formatJalaliDate,
  formatJalaliDateTime,
  formatJalaliShort,
  formatJalaliYear,
} from "@/lib/format";

/**
 * Server (Vercel = UTC) and browser (users = +03:30) must render the
 * same date text or React aborts hydration (#418). Dates are pinned to
 * Asia/Tehran: an instant whose UTC and Tehran calendar days differ
 * must format as the Tehran day no matter the process timezone.
 */
const EVENING_UTC = "2026-11-12T21:00:00.000Z";
// 2026-11-12T21:00Z = جمعه ۲۲ آبان ۱۴۰۵، ساعت ۰۰:۳۰ در تهران
// (the UTC calendar day, ۲۱ آبان, must never win)
const TEHRAN = {
  date: "۲۲ آبان ۱۴۰۵",
  short: "۱۴۰۵/۰۸/۲۲",
  withTime: "ساعت ۰۰:۳۰",
};

describe("Jalali dates pinned to Asia/Tehran", () => {
  const ORIGINAL_TZ = process.env.TZ;

  afterEach(() => {
    if (ORIGINAL_TZ === undefined) delete process.env.TZ;
    else process.env.TZ = ORIGINAL_TZ;
  });

  function expectStable() {
    const asTehran = (() => {
      process.env.TZ = "Asia/Tehran";
      return {
        date: formatJalaliDate(EVENING_UTC),
        short: formatJalaliShort(EVENING_UTC),
        withTime: formatJalaliDateTime(EVENING_UTC),
        year: formatJalaliYear(new Date(EVENING_UTC)),
      };
    })();
    const asUtc = (() => {
      process.env.TZ = "UTC";
      return {
        date: formatJalaliDate(EVENING_UTC),
        short: formatJalaliShort(EVENING_UTC),
        withTime: formatJalaliDateTime(EVENING_UTC),
        year: formatJalaliYear(new Date(EVENING_UTC)),
      };
    })();
    // The runtime that disagrees with Tehran on this instant — the
    // whole point: formatting must not drift with process TZ.
    expect(asUtc.date).toBe(asTehran.date);
    expect(asUtc.short).toBe(asTehran.short);
    expect(asUtc.withTime).toBe(asTehran.withTime);
    expect(asUtc.year).toBe(asTehran.year);
    return asTehran;
  }

  it("formats the Tehran calendar day, never the runtime's UTC day", () => {
    const result = expectStable();
    expect(result.date).toBe(TEHRAN.date);
  });

  it("short form stays the Tehran day across timezones", () => {
    const result = expectStable();
    expect(result.short).toBe(TEHRAN.short);
  });

  it("clock time is Tehran's 00:30 for 21:00 UTC", () => {
    const result = expectStable();
    expect(result.withTime).toContain(TEHRAN.withTime);
  });
});
