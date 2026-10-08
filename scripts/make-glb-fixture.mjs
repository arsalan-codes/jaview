#!/usr/bin/env node

/**
 * Generates `tests/e2e/fixtures/house.glb` — a small, genuinely valid
 * GLB with an *embedded* PNG texture, used by the e2e 3D flow.
 *
 * Why generate instead of dropping a binary in the repo: the fixture has
 * to satisfy two independent parsers at once — the server's `validateGltf`
 * (magic/version header, 4-byte aligned chunks, self-contained resources,
 * POSITION min/max, texture budgets) and three.js GLTFLoader in the
 * browser. A script keeps it reproducible and reviewable; if either side
 * tightens its rules, regenerating here proves which one moved.
 *
 * Geometry: a 6×6×3 m house body plus a pyramid roof with min Y at 0, so
 * the default anchor (bounding-box centre X/Z, min Y) drops the building
 * onto its pin instead of half-sinking it.
 *
 * Usage: node scripts/make-glb-fixture.mjs
 */

import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import sharp from "sharp";

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT = join(HERE, "..", "tests", "e2e", "fixtures", "house.glb");

/* ------------------------------------------------------------------ */
/* Texture: 64×64 two-tone checkerboard (an unmapped UV is obvious)    */
/* ------------------------------------------------------------------ */

async function makePng() {
  const SIZE = 64;
  const CELL = 8;
  const raw = Buffer.alloc(SIZE * SIZE * 4);

  for (let y = 0; y < SIZE; y += 1) {
    for (let x = 0; x < SIZE; x += 1) {
      const alternate =
        (Math.floor(x / CELL) + Math.floor(y / CELL)) % 2 === 1;
      const [r, g, b] = alternate ? [192, 86, 33] : [244, 246, 249];
      const i = (y * SIZE + x) * 4;
      raw[i] = r;
      raw[i + 1] = g;
      raw[i + 2] = b;
      raw[i + 3] = 255;
    }
  }

  return sharp(raw, { raw: { width: SIZE, height: SIZE, channels: 4 } })
    .png({ compressionLevel: 9 })
    .toBuffer();
}

/* ------------------------------------------------------------------ */
/* Geometry: 24-vertex textured box + 5-vertex pyramid roof = 18 tris  */
/* ------------------------------------------------------------------ */

/** [x, y, z] pairs — six quads (front, back, right, left, top, bottom). */
const WALLS = [
  [-3, 0, -3], [3, 0, -3], [3, 3, -3], [-3, 3, -3],
  [3, 0, 3], [-3, 0, 3], [-3, 3, 3], [3, 3, 3],
  [3, 0, -3], [3, 0, 3], [3, 3, 3], [3, 3, -3],
  [-3, 0, 3], [-3, 0, -3], [-3, 3, -3], [-3, 3, 3],
  [-3, 3, -3], [3, 3, -3], [3, 3, 3], [-3, 3, 3],
  [-3, 0, 3], [3, 0, 3], [3, 0, -3], [-3, 0, -3],
];

/** Pyramid: four base corners (y = 3) plus the apex (y = 5.5). */
const ROOF = [
  [-3.5, 3, -3.5], [3.5, 3, -3.5], [3.5, 3, 3.5], [-3.5, 3, 3.5],
  [0, 5.5, 0],
];

/** Per-quad corner UVs; the roof apex samples the texture centre. */
const FACE_UV = [[0, 0], [1, 0], [1, 1], [0, 1]];
const ROOF_UV = [[0, 0], [1, 0], [1, 1], [0, 1], [0.5, 0.5]];

function buildGeometry() {
  const vertices = [...WALLS, ...ROOF];
  const positions = new Float32Array(vertices.length * 3);
  const uvs = new Float32Array(vertices.length * 2);

  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];

  vertices.forEach(([x, y, z], v) => {
    positions.set([x, y, z], v * 3);
    min[0] = Math.min(min[0], x);
    min[1] = Math.min(min[1], y);
    min[2] = Math.min(min[2], z);
    max[0] = Math.max(max[0], x);
    max[1] = Math.max(max[1], y);
    max[2] = Math.max(max[2], z);

    // Walls: every face gets its own full 0..1 sweep. Roof: the apex
    // samples the centre, the base corners the edges.
    if (v < WALLS.length) {
      uvs.set(FACE_UV[v % 4], v * 2);
    } else {
      uvs.set(ROOF_UV[v - WALLS.length], v * 2);
    }
  });

  const indices = [];
  for (let face = 0; face < 6; face += 1) {
    const base = face * 4;
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  indices.push(
    24, 25, 28, 25, 26, 28, 26, 27, 28, 27, 24, 28, // roof sides
    24, 27, 26, 24, 26, 25, // roof base
  );

  return {
    positions,
    uvs,
    indices: new Uint16Array(indices),
    min,
    max,
  };
}

/* ------------------------------------------------------------------ */
/* GLB assembly                                                        */
/* ------------------------------------------------------------------ */

function align4(length) {
  return (4 - (length % 4)) % 4;
}

function makeGlb({ positions, uvs, indices, min, max }, png) {
  const positionsBuf = Buffer.from(positions.buffer);
  const uvsBuf = Buffer.from(uvs.buffer);
  const indicesBuf = Buffer.from(indices.buffer);

  const posOffset = 0;
  const uvOffset = posOffset + positionsBuf.length;
  const idxOffset = uvOffset + uvsBuf.length;
  const pngOffset = idxOffset + indicesBuf.length;
  const totalBytes = pngOffset + png.length;

  if (uvOffset % 4 || idxOffset % 4 || pngOffset % 4) {
    throw new Error("buffer layout drifted out of 4-byte alignment");
  }

  const gltf = {
    asset: { version: "2.0", generator: "scripts/make-glb-fixture.mjs" },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ name: "house", mesh: 0 }],
    meshes: [
      {
        name: "house",
        primitives: [
          {
            attributes: { POSITION: 0, TEXCOORD_0: 1 },
            indices: 2,
            material: 0,
            mode: 4,
          },
        ],
      },
    ],
    materials: [
      {
        name: "facade",
        doubleSided: true,
        pbrMetallicRoughness: {
          baseColorTexture: { index: 0 },
          metallicFactor: 0.05,
          roughnessFactor: 0.9,
        },
      },
    ],
    textures: [{ sampler: 0, source: 0 }],
    images: [{ mimeType: "image/png", bufferView: 3 }],
    samplers: [
      { magFilter: 9729, minFilter: 9987, wrapS: 10497, wrapT: 10497 },
    ],
    buffers: [{ byteLength: totalBytes }],
    bufferViews: [
      { buffer: 0, byteOffset: posOffset, byteLength: positionsBuf.length, target: 34962 },
      { buffer: 0, byteOffset: uvOffset, byteLength: uvsBuf.length, target: 34962 },
      { buffer: 0, byteOffset: idxOffset, byteLength: indicesBuf.length, target: 34963 },
      { buffer: 0, byteOffset: pngOffset, byteLength: png.length },
    ],
    accessors: [
      {
        bufferView: 0,
        componentType: 5126,
        count: positions.length / 3,
        type: "VEC3",
        min,
        max,
      },
      {
        bufferView: 1,
        componentType: 5126,
        count: uvs.length / 2,
        type: "VEC2",
      },
      {
        bufferView: 2,
        componentType: 5123,
        count: indices.length,
        type: "SCALAR",
      },
    ],
  };

  const jsonBuf = Buffer.from(JSON.stringify(gltf), "utf8");
  const jsonChunk = Buffer.concat([jsonBuf, Buffer.alloc(align4(jsonBuf.length), 0x20)]);
  const binChunk = Buffer.concat([
    Buffer.concat([positionsBuf, uvsBuf, indicesBuf, png]),
    Buffer.alloc(align4(totalBytes), 0),
  ]);

  const total = 12 + 8 + jsonChunk.length + 8 + binChunk.length;
  const out = Buffer.alloc(total);

  out.writeUInt32LE(0x46546c67, 0); // "glTF"
  out.writeUInt32LE(2, 4);
  out.writeUInt32LE(total, 8);

  let offset = 12;
  out.writeUInt32LE(jsonChunk.length, offset);
  out.writeUInt32LE(0x4e4f534a, offset + 4); // "JSON"
  jsonChunk.copy(out, offset + 8);
  offset += 8 + jsonChunk.length;

  out.writeUInt32LE(binChunk.length, offset);
  out.writeUInt32LE(0x004e4942, offset + 4); // "BIN\0"
  binChunk.copy(out, offset + 8);

  return out;
}

const png = await makePng();
const geometry = buildGeometry();
const glb = makeGlb(geometry, png);

mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, glb);

const triangles = geometry.indices.length / 3;
console.log(
  `wrote ${OUT}\n` +
    `  ${glb.length.toLocaleString("en")} bytes · ${triangles} triangles · ` +
    `bbox [${geometry.min.join(", ")}] → [${geometry.max.join(", ")}] · ` +
    `${png.length.toLocaleString("en")}-byte embedded PNG`,
);
