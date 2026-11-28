import { describe, expect, it } from "vitest";

import {
  DEFAULT_GLT_LIMITS,
  imageDimensions,
  validateGltf,
} from "@/lib/gltf/validate";

/* ------------------------------------------------------------------ */
/* Fixture builders                                                   */
/* ------------------------------------------------------------------ */

/** A minimal 64×32 PNG. */
function png(width: number, height: number): Uint8Array {
  const ihdr = new Uint8Array(13);
  const view = new DataView(ihdr.buffer);
  view.setUint32(0, width);
  view.setUint32(4, height);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // truecolour
  const chunk = (type: Uint8Array, data: Uint8Array): Uint8Array => {
    const out = new Uint8Array(8 + data.length + 4);
    new DataView(out.buffer).setUint32(0, data.length);
    out.set(type, 4);
    out.set(data, 8);
    return out;
  };
  const signature = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const parts = [
    signature,
    chunk(new Uint8Array([0x49, 0x48, 0x44, 0x52]), ihdr), // IHDR
    chunk(new Uint8Array([0x49, 0x44, 0x41, 0x54]), new Uint8Array(8)), // IDAT
    chunk(new Uint8Array([0x49, 0x45, 0x4e, 0x44]), new Uint8Array(0)), // IEND
  ];
  const total = parts.reduce((sum, part) => sum + part.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

type GlTfJson = Record<string, unknown>;

/**
 * Build a spec-compliant GLB. The JSON chunk is padded with
 * spaces (0x20) and the BIN chunk with NULs, both to a 4-byte
 * boundary, exactly as the glTF binary spec requires.
 */
function buildGlb(gltf: GlTfJson, bin: Uint8Array): Buffer {
  const jsonBytes = new TextEncoder().encode(JSON.stringify(gltf));
  const jsonPad = (4 - (jsonBytes.length % 4)) % 4;
  const jsonChunk = new Uint8Array(jsonBytes.length + jsonPad);
  jsonChunk.set(jsonBytes);
  jsonChunk.fill(0x20, jsonBytes.length);

  const binPad = (4 - (bin.length % 4)) % 4;
  const binChunk = new Uint8Array(bin.length + binPad);
  binChunk.set(bin);

  const total = 12 + 8 + jsonChunk.length + 8 + binChunk.length;
  const glb = new ArrayBuffer(total);
  const view = new DataView(glb);
  view.setUint32(0, 0x46546c67, true); // magic "glTF"
  view.setUint32(4, 2, true); // version
  view.setUint32(8, total, true); // length
  view.setUint32(12, jsonChunk.length, true);
  view.setUint32(16, 0x4e4f534a, true); // "JSON"
  new Uint8Array(glb).set(jsonChunk, 20);
  const binStart = 20 + jsonChunk.length;
  view.setUint32(binStart, binChunk.length, true);
  view.setUint32(binStart + 4, 0x004e4942, true); // "BIN\0"
  new Uint8Array(glb).set(binChunk, binStart + 8);
  return Buffer.from(glb);
}

/** A one-triangle scene whose node sits at (1,2,3) scaled ×2. */
function sampleScene(imageBytes = 0): GlTfJson {
  return {
    asset: { version: "2.0" },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0, translation: [1, 2, 3], scale: [2, 2, 2] }],
    meshes: [
      {
        primitives: [
          { attributes: { POSITION: 0 }, indices: 1 },
          { attributes: { POSITION: 0 }, indices: 1 },
        ],
      },
    ],
    accessors: [
      { componentType: 5126, count: 3, type: "VEC3", min: [0, 0, 0], max: [1, 1, 1] },
      { componentType: 5125, count: 3, type: "SCALAR" },
    ],
    images: [{ bufferView: 0, mimeType: "image/png" }],
    bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: imageBytes }],
    buffers: [{ byteLength: imageBytes }],
    textures: [{ source: 0 }],
    materials: [{ pbrMetallicRoughness: { baseColorTexture: { index: 0 } } }],
  };
}

const PNG_64_32 = png(64, 32);

/* ------------------------------------------------------------------ */
/* Tests                                                              */
/* ------------------------------------------------------------------ */

describe("validateGltf", () => {
  it("accepts a valid self-contained GLB", () => {
    const report = validateGltf(buildGlb(sampleScene(), PNG_64_32));
    expect(report.valid).toBe(true);
    expect(report.errors).toEqual([]);
  });

  it("counts triangles, textures and images", () => {
    const report = validateGltf(buildGlb(sampleScene(), PNG_64_32));
    expect(report.triangles).toBe(2); // two primitives × one triangle
    expect(report.textureCount).toBe(1);
    expect(report.imageCount).toBe(1);
    expect(report.hasBinaryChunk).toBe(true);
  });

  it.each([5, 6])("counts indexed triangle mode %s using indexCount - 2", (mode) => {
    const gltf = {
      ...sampleScene(),
      meshes: [{ primitives: [{ attributes: { POSITION: 0 }, indices: 1, mode }] }],
      accessors: [
        { componentType: 5126, count: 6, type: "VEC3", min: [0, 0, 0], max: [1, 1, 1] },
        { componentType: 5125, count: 6, type: "SCALAR" },
      ],
    };
    const report = validateGltf(buildGlb(gltf, PNG_64_32));
    expect(report.valid).toBe(true);
    expect(report.triangles).toBe(4);
  });

  it.each([5, 6])("counts non-indexed triangle mode %s using vertexCount - 2", (mode) => {
    const gltf = {
      ...sampleScene(),
      meshes: [{ primitives: [{ attributes: { POSITION: 0 }, mode }] }],
      accessors: [
        { componentType: 5126, count: 6, type: "VEC3", min: [0, 0, 0], max: [1, 1, 1] },
      ],
    };
    const report = validateGltf(buildGlb(gltf, PNG_64_32));
    expect(report.valid).toBe(true);
    expect(report.triangles).toBe(4);
  });

  it("computes the model-space bounding box after node transforms", () => {
    const report = validateGltf(buildGlb(sampleScene(), PNG_64_32));
    // Node translation [1,2,3] and scale ×2 applied to the
    // accessor box [0,0,0]→[1,1,1] yields [1,2,3]→[3,4,5].
    expect(report.boundingBox).toEqual({ min: [1, 2, 3], max: [3, 4, 5] });
  });

  it("produces a sha256 checksum", () => {
    const report = validateGltf(buildGlb(sampleScene(), PNG_64_32));
    expect(report.checksum).toMatch(/^[0-9a-f]{64}$/);
  });

  it("rejects a bad magic number", () => {
    const buffer = buildGlb(sampleScene(), PNG_64_32);
    buffer.writeUInt32LE(0x12345678, 0);
    const report = validateGltf(buffer);
    expect(report.valid).toBe(false);
    expect(report.errors[0]).toContain("امضای GLB");
  });

  it("rejects a truncated file", () => {
    const buffer = buildGlb(sampleScene(), PNG_64_32);
    const report = validateGltf(buffer.subarray(0, buffer.length - 4));
    expect(report.valid).toBe(false);
    expect(report.errors[0]).toContain("ناقص");
  });

  it("rejects a declared length that disagrees with the real size", () => {
    const buffer = buildGlb(sampleScene(), PNG_64_32);
    buffer.writeUInt32LE(buffer.length + 100, 8);
    const report = validateGltf(buffer);
    expect(report.valid).toBe(false);
    expect(report.errors[0]).toContain("ناقص");
  });

  it("rejects external buffer and image references", () => {
    const gltf = {
      ...sampleScene(),
      buffers: [{ byteLength: 0, uri: "https://evil.example/b.bin" }],
      images: [{ uri: "https://evil.example/x.png" }],
    };
    const report = validateGltf(buildGlb(gltf, new Uint8Array(0)));
    expect(report.valid).toBe(false);
    expect(report.errors.some((e) => e.includes("خودکفا"))).toBe(true);
    expect(report.errors.some((e) => e.includes("تکسچرهای جاسازی‌شده"))).toBe(true);
  });

  it("rejects an unsupported required extension", () => {
    const gltf = { ...sampleScene(), extensionsRequired: ["KHR_future_thing"] };
    const report = validateGltf(buildGlb(gltf, PNG_64_32));
    expect(report.valid).toBe(false);
    expect(report.errors[0]).toContain("KHR_future_thing");
  });

  it("accepts the supported compression extensions", () => {
    const gltf = {
      ...sampleScene(),
      extensionsRequired: ["KHR_draco_mesh_compression", "EXT_meshopt_compression"],
    };
    const report = validateGltf(buildGlb(gltf, PNG_64_32));
    expect(report.errors.filter((e) => e.includes("افزونه"))).toEqual([]);
  });

  it("rejects a model whose triangle count exceeds the budget", () => {
    const gltf = {
      ...sampleScene(),
      accessors: [
        { componentType: 5126, count: 300, type: "VEC3", min: [0, 0, 0], max: [1, 1, 1] },
        { componentType: 5125, count: 300000, type: "SCALAR" },
      ],
    };
    const report = validateGltf(buildGlb(gltf, PNG_64_32), { maxTriangles: 100 });
    expect(report.valid).toBe(false);
    expect(report.errors[0]).toContain("مثلث");
  });

  it("rejects an embedded image whose edge exceeds the budget", () => {
    const wide = png(5000, 4);
    const report = validateGltf(buildGlb(sampleScene(wide.length), wide), {
      maxTextureEdge: 4096,
    });
    expect(report.valid).toBe(false);
    expect(report.errors.some((e) => e.includes("تکسچر"))).toBe(true);
  });

  it("accepts an embedded image within the dimension budget", () => {
    const report = validateGltf(buildGlb(sampleScene(PNG_64_32.length), PNG_64_32), {
      maxTextureEdge: 4096,
    });
    expect(report.valid).toBe(true);
    expect(report.errors).toEqual([]);
  });

  it("honours the default 30 MiB size limit", () => {
    expect(DEFAULT_GLT_LIMITS.maxSizeBytes).toBe(30 * 1024 * 1024);
  });

  it("rejects a JSON chunk that is not first", () => {
    // Build a valid GLB then flip the first chunk type to BIN.
    const buffer = buildGlb(sampleScene(), PNG_64_32);
    buffer.writeUInt32LE(0x004e4942, 16); // "BIN\0" as the first chunk
    const report = validateGltf(buffer);
    expect(report.valid).toBe(false);
  });
});

describe("validateGltf — plain glTF JSON (embedded resources)", () => {
  /** The same scene as a `.gltf` document with a data: URI image. */
  function jsonGltf(extra: Record<string, unknown> = {}): Buffer {
    const base64 = Buffer.from(PNG_64_32).toString("base64");
    const gltf = {
      ...sampleScene(),
      images: [{ uri: `data:image/png;base64,${base64}` }],
      buffers: [{ byteLength: 0, uri: `data:application/octet-stream;base64,${base64}` }],
      bufferViews: [],
      ...extra,
    };
    return Buffer.from(JSON.stringify(gltf), "utf8");
  }

  it("accepts a self-contained .gltf document", () => {
    const report = validateGltf(jsonGltf());
    expect(report.valid).toBe(true);
    expect(report.errors).toEqual([]);
    expect(report.hasBinaryChunk).toBe(false);
    // The data: image counts as embedded — no false warning.
    expect(report.warnings).toEqual([]);
    expect(report.imageCount).toBe(1);
  });

  it("budgets an embedded data: image's dimensions", () => {
    const wide = png(5000, 4);
    const base64 = Buffer.from(wide).toString("base64");
    const gltf = {
      ...sampleScene(),
      images: [{ uri: `data:image/png;base64,${base64}` }],
      bufferViews: [],
      buffers: [{ byteLength: 0 }],
    };
    const report = validateGltf(Buffer.from(JSON.stringify(gltf)), {
      maxTextureEdge: 4096,
    });
    expect(report.valid).toBe(false);
    expect(report.errors.some((e) => e.includes("تکسچر"))).toBe(true);
  });

  it("still rejects external references in a .gltf document", () => {
    const gltf = {
      ...sampleScene(),
      images: [{ uri: "https://evil.example/x.png" }],
      buffers: [{ byteLength: 0 }],
    };
    const report = validateGltf(Buffer.from(JSON.stringify(gltf)));
    expect(report.valid).toBe(false);
    expect(report.errors.some((e) => e.includes("ارجاع می‌کند"))).toBe(true);
  });

  it("rejects a file that is neither GLB nor JSON", () => {
    const report = validateGltf(Buffer.from("PK\u0003\u0004 not a model", "utf8"));
    expect(report.valid).toBe(false);
    expect(report.errors[0]).toContain("امضای GLB");
  });
});

describe("imageDimensions", () => {
  it("reads the dimensions of a PNG", () => {
    expect(imageDimensions(PNG_64_32)).toEqual({ width: 64, height: 32 });
  });

  it("returns null for data it cannot parse", () => {
    expect(imageDimensions(new Uint8Array([0x00, 0x01, 0x02]))).toBeNull();
  });
});
