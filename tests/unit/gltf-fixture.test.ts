import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { validateGltf } from "@/lib/gltf/validate";

/**
 * The committed e2e fixture must satisfy the *server's* rules — not just
 * whatever its generator intended. If `validateGltf` tightens (or the
 * generator drifts), this fails here instead of halfway through the
 * browser flow with a 400 nobody was watching.
 */
const fixture = readFileSync(
  join(process.cwd(), "tests", "e2e", "fixtures", "house.glb"),
);

describe("tests/e2e/fixtures/house.glb", () => {
  it("passes server-side validation with no errors or warnings", () => {
    const report = validateGltf(fixture);

    expect(report.errors).toEqual([]);
    expect(report.warnings).toEqual([]);
    expect(report.valid).toBe(true);
  });

  it("is a self-contained GLB with an embedded texture", () => {
    const report = validateGltf(fixture);

    expect(report.hasBinaryChunk).toBe(true);
    expect(report.imageCount).toBe(1);
    expect(report.textureCount).toBe(1);
    // Nothing external, nothing exotic for the decoder to choke on.
    expect(report.extensionsRequired).toEqual([]);
    expect(report.extensionsUsed).toEqual([]);
  });

  it("reports the geometry the placement editor will anchor to", () => {
    const report = validateGltf(fixture);

    expect(report.triangles).toBe(18);
    // Min Y sits at 0, so the default anchor (bbox centre X/Z + min Y)
    // drops the house onto its pin instead of half-sinking it.
    expect(report.boundingBox).toEqual({
      min: [-3.5, 0, -3.5],
      max: [3.5, 5.5, 3.5],
    });
  });
});
