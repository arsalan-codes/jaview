import { describe, expect, it } from "vitest";

import {
  FILE_PROXY_PREFIX,
  isPrivateModelKey,
  isStorableKey,
  publicStorageUrl,
  toServingUrl,
} from "@/lib/file-url";

describe("isStorableKey", () => {
  it("accepts upload keys (stamp dir / timestamp-random.ext)", () => {
    expect(isStorableKey("2026/1760000000000-ab12cd34ef.webp")).toBe(true);
    expect(isStorableKey("2025/1760000000000-XyZ-123.glb")).toBe(true);
    expect(isStorableKey("202610/1791786912706-1ow85xfa.webp")).toBe(true);
  });

  it("rejects traversal, listing probes and odd shapes", () => {
    expect(isStorableKey("../secrets.env")).toBe(false);
    expect(isStorableKey("2026/../2025/x.webp")).toBe(false);
    expect(isStorableKey("")).toBe(false);
    expect(isStorableKey("2026/")).toBe(false);
    expect(isStorableKey("photos/cat-sale.webp")).toBe(false);
    expect(isStorableKey("2026/a/b.webp")).toBe(false);
    expect(isStorableKey("2026666/1.webp")).toBe(false);
  });
});

describe("private model keys", () => {
  it("classifies GLB and glTF keys case-insensitively", () => {
    expect(isPrivateModelKey("2026/1760000000000-model.glb")).toBe(true);
    expect(isPrivateModelKey("2026/1760000000000-model.GLTF")).toBe(true);
    expect(isPrivateModelKey("2026/1760000000000-image.webp")).toBe(false);
  });
});

describe("publicStorageUrl", () => {
  it("uses the private file proxy when no public base is configured", () => {
    expect(publicStorageUrl("2026/1760000000000-ab12.webp")).toBe(
      `${FILE_PROXY_PREFIX}2026/1760000000000-ab12.webp`,
    );
  });

  it("honors a configured public CDN origin for public media", () => {
    expect(publicStorageUrl(
      "2026/1760000000000-ab12.webp",
      "https://cdn.example.com/assets/",
    )).toBe("https://cdn.example.com/assets/2026/1760000000000-ab12.webp");
  });

  it("never exposes a GLB/glTF key through a configured public CDN", () => {
    expect(publicStorageUrl(
      "2026/1760000000000-model.glb",
      "https://cdn.example.com/assets/",
    )).toBe(`${FILE_PROXY_PREFIX}2026/1760000000000-model.glb`);
    expect(publicStorageUrl(
      "2026/1760000000000-model.gltf",
      "https://cdn.example.com/assets/",
    )).toBe(`${FILE_PROXY_PREFIX}2026/1760000000000-model.gltf`);
  });

  it("encodes path segments and rejects non-HTTPS public endpoints", () => {
    expect(publicStorageUrl(
      "2026/1760000000000-ab12.webp",
      "http://cdn.example.com",
    )).toBe(`${FILE_PROXY_PREFIX}2026/1760000000000-ab12.webp`);
    expect(publicStorageUrl("../secret", "https://cdn.example.com")).toBe("");
  });
});

describe("toServingUrl", () => {
  it("passes relative paths through", () => {
    expect(toServingUrl("/uploads/2026/1.webp")).toBe("/uploads/2026/1.webp");
    expect(toServingUrl(`${FILE_PROXY_PREFIX}2026/1.webp`)).toBe(
      `${FILE_PROXY_PREFIX}2026/1.webp`,
    );
  });

  it("returns empty string for nullish", () => {
    expect(toServingUrl(null)).toBe("");
    expect(toServingUrl(undefined)).toBe("");
    expect(toServingUrl("")).toBe("");
  });

  it("rewrites the B2 friendly URL to the proxy", () => {
    expect(
      toServingUrl(
        "https://f003.backblazeb2.com/file/jaview-uploads/2026/1760000000000-ab12cd34ef.webp",
      ),
    ).toBe(`${FILE_PROXY_PREFIX}2026/1760000000000-ab12cd34ef.webp`);
  });

  it("rewrites S3 virtual-hosted and path-style URLs", () => {
    expect(
      toServingUrl(
        "https://jaview-uploads.s3.eu-central-003.amazonaws.com/2026/1760000000000-ab12cd34ef.webp",
      ),
    ).toBe(`${FILE_PROXY_PREFIX}2026/1760000000000-ab12cd34ef.webp`);
    expect(
      toServingUrl(
        "https://s3.eu-central-003.backblazeb2.com/jaview-uploads/2026/1760000000000-ab12cd34ef.glb",
      ),
    ).toBe(`${FILE_PROXY_PREFIX}2026/1760000000000-ab12cd34ef.glb`);
  });

  it("leaves unknown external URLs untouched", () => {
    expect(toServingUrl("https://example.com/any/path.webp")).toBe(
      "https://example.com/any/path.webp",
    );
    expect(toServingUrl("not a url")).toBe("not a url");
  });

  it("keeps bucket URLs with non-upload key shapes as-is", () => {
    expect(
      toServingUrl(
        "https://f003.backblazeb2.com/file/jaview-uploads/docs/readme.md",
      ),
    ).toBe("https://f003.backblazeb2.com/file/jaview-uploads/docs/readme.md");
  });
});
