import { describe, expect, it } from "vitest";

import { parseByteRangeHeader } from "@/lib/byte-range";

describe("parseByteRangeHeader", () => {
  it("parses explicit start and end", () => {
    expect(parseByteRangeHeader("bytes=10-19", 100)).toEqual({ start: 10, end: 19 });
  });

  it("parses an open-ended range", () => {
    expect(parseByteRangeHeader("bytes=90-", 100)).toEqual({ start: 90, end: 99 });
  });

  it("parses suffix ranges", () => {
    expect(parseByteRangeHeader("bytes=-12", 100)).toEqual({ start: 88, end: 99 });
    expect(parseByteRangeHeader("bytes=-200", 100)).toEqual({ start: 0, end: 99 });
  });

  it("clamps the requested end to the object boundary", () => {
    expect(parseByteRangeHeader("bytes=90-200", 100)).toEqual({ start: 90, end: 99 });
  });

  it.each([
    ["no units", "10-20"],
    ["unsupported unit", "items=10-20"],
    ["multiple ranges", "bytes=0-1,4-5"],
    ["empty range", "bytes=-"],
    ["zero suffix", "bytes=-0"],
    ["start after end", "bytes=20-10"],
    ["start outside the file", "bytes=100-110"],
    ["negative size", "bytes=0-1"],
  ])("rejects %s", (_label, header) => {
    expect(parseByteRangeHeader(header, header === "bytes=0-1" ? 0 : 100)).toBeNull();
  });
});
