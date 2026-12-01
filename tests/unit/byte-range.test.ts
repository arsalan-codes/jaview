import { describe, expect, it } from "vitest";

import {
  parseByteRangeHeader,
  parseByteRangesHeader,
} from "@/lib/byte-range";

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

  it("rejects a multi-range header in the single-range compatibility helper", () => {
    expect(parseByteRangeHeader("bytes=0-1,4-5", 100)).toBeNull();
  });

  it("parses and sorts multiple explicit ranges", () => {
    expect(parseByteRangesHeader("bytes=40-49,0-9", 100)).toEqual([
      { start: 0, end: 9 },
      { start: 40, end: 49 },
    ]);
  });

  it("supports suffix and open-ended ranges in one request", () => {
    expect(parseByteRangesHeader("bytes=0-2,-2", 10)).toEqual([
      { start: 0, end: 2 },
      { start: 8, end: 9 },
    ]);
  });

  it("coalesces overlapping and adjacent ranges", () => {
    expect(parseByteRangesHeader("bytes=0-4,4-8,9-10", 20)).toEqual([
      { start: 0, end: 10 },
    ]);
  });

  it("ignores an unsatisfiable member if another range is valid", () => {
    expect(parseByteRangesHeader("bytes=0-2,100-110", 20)).toEqual([
      { start: 0, end: 2 },
    ]);
  });

  it.each([
    ["no units", "10-20"],
    ["unsupported unit", "items=10-20"],
    ["empty range", "bytes=-"],
    ["zero suffix", "bytes=-0"],
    ["start after end", "bytes=20-10"],
    ["start outside the file", "bytes=100-110"],
    ["negative size", "bytes=0-1"],
    ["too many ranges", "bytes=0-1,3-4,6-7,9-10,12-13"],
  ])("rejects %s", (_label, header) => {
    expect(parseByteRangesHeader(header, header === "bytes=0-1" ? 0 : 100)).toBeNull();
  });
});
