import { describe, expect, it } from "vitest";

import { createMapStyleFallback } from "@/lib/map3d/provider";

describe("createMapStyleFallback", () => {
  it("accepts HTTPS providers with explicit attribution", () => {
    expect(createMapStyleFallback(
      "https://tiles.example.com/style.json",
      "© Tile Provider",
    )).toEqual({
      styleUrl: "https://tiles.example.com/style.json",
      attribution: "© Tile Provider",
    });
  });

  it("accepts same-origin style paths", () => {
    expect(createMapStyleFallback("/styles/fallback.json", "© Internal Tiles")).toEqual({
      styleUrl: "/styles/fallback.json",
      attribution: "© Internal Tiles",
    });
  });

  it("requires both a URL and attribution", () => {
    expect(createMapStyleFallback("https://tiles.example.com/style.json", undefined)).toBeUndefined();
    expect(createMapStyleFallback(undefined, "© Tile Provider")).toBeUndefined();
  });

  it("rejects insecure or malformed external URLs", () => {
    expect(createMapStyleFallback("http://tiles.example.com/style.json", "© Tile Provider")).toBeUndefined();
    expect(createMapStyleFallback("javascript:alert(1)", "© Tile Provider")).toBeUndefined();
    expect(createMapStyleFallback("not a url", "© Tile Provider")).toBeUndefined();
  });
});
