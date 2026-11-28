/**
 * Server-side glTF / GLB validation.
 *
 * A browser decides "the file looks fine" far too easily: a GLB is
 * just a zip of JSON and binary, so a truncated download or a renamed
 * archive passes a suffix check. Before a model is ever served to a
 * visitor we therefore open the container, walk the glTF graph, and
 * enforce the same budgets the renderer is expected to survive.
 *
 * Everything here is dependency-free and runs in Node, which keeps it
 * unit-testable and cheap to call from an upload route.
 */

import { createHash } from "node:crypto";

/** Persian digits for user-facing validation messages (dependency-free). */
const FA_DIGITS = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];
const faDigits = (value: string): string =>
  value.replace(/[0-9]/g, (d) => FA_DIGITS[Number(d)]);

/** Budgets. Every limit is overridable per call (and by config later). */
type GltfLimits = {
  /** Maximum accepted file size in bytes (default 30 MiB). */
  maxSizeBytes: number;
  /** Maximum number of triangles across all primitives. */
  maxTriangles: number;
  /** Maximum number of textures (samplers/materials referencing images). */
  maxTextures: number;
  /** Maximum width or height of any embedded image, in pixels. */
  maxTextureEdge: number;
};

export const DEFAULT_GLT_LIMITS: GltfLimits = {
  maxSizeBytes: 30 * 1024 * 1024,
  maxTriangles: 2_000_000,
  maxTextures: 64,
  maxTextureEdge: 4096,
};

/**
 * Extensions we can actually render. `extensionsRequired` is a
 * hard contract from the file: anything outside this list is
 * rejected with a clear message rather than rendered wrong.
 */
const SUPPORTED_EXTENSIONS = new Set([
  "KHR_draco_mesh_compression",
  "EXT_meshopt_compression",
  "KHR_materials_unlit",
  "KHR_materials_ior",
  "KHR_materials_emissive_strength",
  "KHR_materials_specular",
  "KHR_materials_clearcoat",
  "KHR_materials_sheen",
  "KHR_materials_transmission",
  "KHR_materials_volume",
  "KHR_materials_anisotropy",
  "KHR_materials_iridescence",
  "KHR_materials_variants",
  "KHR_texture_transform",
  "KHR_lights_punctual",
  "KHR_materials_dispersion",
  "EXT_texture_webp",
]);

const GLB_MAGIC = 0x46546c67; // "glTF"
const GLB_VERSION = 2;
const CHUNK_JSON = 0x4e4f534a; // "JSON"
const CHUNK_BIN = 0x004e4942; // "BIN\0"

export type GltfBoundingBox = {
  min: [number, number, number];
  max: [number, number, number];
};

type GltfValidationReport = {
  valid: boolean;
  /** Persian, user-facing failures. */
  errors: string[];
  warnings: string[];
  checksum: string;
  size: number;
  triangles: number;
  textureCount: number;
  imageCount: number;
  boundingBox: GltfBoundingBox | null;
  extensionsRequired: string[];
  extensionsUsed: string[];
  hasBinaryChunk: boolean;
};

/* ------------------------------------------------------------------ */
/* Small matrix helpers (column-major, like glTF and WebGL)            */
/* ------------------------------------------------------------------ */

type Mat4 = Float64Array;

function multiply(a: Mat4, b: Mat4): Mat4 {
  const out = new Float64Array(16);
  for (let col = 0; col < 4; col += 1) {
    for (let row = 0; row < 4; row += 1) {
      out[col * 4 + row] =
        a[row] * b[col * 4] +
        a[4 + row] * b[col * 4 + 1] +
        a[8 + row] * b[col * 4 + 2] +
        a[12 + row] * b[col * 4 + 3];
    }
  }
  return out;
}

function fromTranslation(x: number, y: number, z: number): Mat4 {
  const m = new Float64Array(16);
  m[0] = m[5] = m[10] = m[15] = 1;
  m[12] = x;
  m[13] = y;
  m[14] = z;
  return m;
}

function fromScale(x: number, y: number, z: number): Mat4 {
  const m = new Float64Array(16);
  m[0] = x;
  m[5] = y;
  m[10] = z;
  m[15] = 1;
  return m;
}

/** Quaternion [x, y, z, w] → rotation matrix. */
function fromQuaternion(q: [number, number, number, number]): Mat4 {
  const [x, y, z, w] = q;
  const x2 = x + x;
  const y2 = y + y;
  const z2 = z + z;
  const xx = x * x2;
  const xy = x * y2;
  const xz = x * z2;
  const yy = y * y2;
  const yz = y * z2;
  const zz = z * z2;
  const wx = w * x2;
  const wy = w * y2;
  const wz = w * z2;

  const m = new Float64Array(16);
  m[0] = 1 - (yy + zz);
  m[1] = xy + wz;
  m[2] = xz - wy;
  m[4] = xy - wz;
  m[5] = 1 - (xx + zz);
  m[6] = yz + wx;
  m[8] = xz + wy;
  m[9] = yz - wx;
  m[10] = 1 - (xx + yy);
  m[15] = 1;
  return m;
}

function nodeMatrix(node: {
  matrix?: number[];
  translation?: number[];
  rotation?: number[];
  scale?: number[];
}): Mat4 {
  if (node.matrix && node.matrix.length === 16) {
    return new Float64Array(node.matrix);
  }
  const [tx = 0, ty = 0, tz = 0] = node.translation ?? [];
  const [rx = 0, ry = 0, rz = 0, rw = 1] = node.rotation ?? [];
  const [sx = 1, sy = 1, sz = 1] = node.scale ?? [];
  // glTF composes T · R · S.
  return multiply(
    fromTranslation(tx, ty, tz),
    multiply(fromQuaternion([rx, ry, rz, rw]), fromScale(sx, sy, sz)),
  );
}

function transformPoint(m: Mat4, p: [number, number, number]): [number, number, number] {
  const [x, y, z] = p;
  const w = m[3] * x + m[7] * y + m[11] * z + m[15];
  const divide = w === 0 ? 1 : w;
  return [
    (m[0] * x + m[4] * y + m[8] * z + m[12]) / divide,
    (m[1] * x + m[5] * y + m[9] * z + m[13]) / divide,
    (m[2] * x + m[6] * y + m[10] * z + m[14]) / divide,
  ];
}

/** Union of a box with a point. */
function extendBox(
  box: GltfBoundingBox,
  p: [number, number, number],
): GltfBoundingBox {
  return {
    min: [
      Math.min(box.min[0], p[0]),
      Math.min(box.min[1], p[1]),
      Math.min(box.min[2], p[2]),
    ],
    max: [
      Math.max(box.max[0], p[0]),
      Math.max(box.max[1], p[1]),
      Math.max(box.max[2], p[2]),
    ],
  };
}

/* ------------------------------------------------------------------ */
/* Image dimension sniffing (PNG IHDR / JPEG SOF)                      */
/* ------------------------------------------------------------------ */

/**
 * Read width/height of an embedded image without decoding it. Only
 * PNG and JPEG are handled — anything else yields null, which the
 * caller treats as "unknown, do not budget".
 */
export function imageDimensions(data: Uint8Array): { width: number; height: number } | null {
  if (data.length < 8) return null;

  // PNG: 8-byte signature then IHDR (length, type, width, height).
  if (data[0] === 0x89 && data[1] === 0x50 && data[2] === 0x4e && data[3] === 0x47) {
    if (data.length < 24) return null;
    const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
    if (view.getUint32(12) !== 0x49484452) return null; // "IHDR"
    return { width: view.getUint32(16), height: view.getUint32(20) };
  }

  // JPEG: scan markers for a start-of-frame segment.
  if (data[0] === 0xff && data[1] === 0xd8) {
    let offset = 2;
    while (offset + 9 < data.length) {
      if (data[offset] !== 0xff) {
        offset += 1;
        continue;
      }
      const marker = data[offset + 1];
      // SOF0..SOF3, SOF9..SOF11, SOF13..SOF15 carry dimensions.
      const isSof =
        (marker >= 0xc0 && marker <= 0xc3) ||
        (marker >= 0xc9 && marker <= 0xcb) ||
        (marker >= 0xcd && marker <= 0xcf);
      if (isSof) {
        const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
        return {
          height: view.getUint16(offset + 5),
          width: view.getUint16(offset + 7),
        };
      }
      if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
        offset += 2; // markers without a length payload
        continue;
      }
      const length = new DataView(data.buffer, data.byteOffset, data.byteLength).getUint16(offset + 2);
      offset += 2 + length;
    }
  }

  return null;
}

/* ------------------------------------------------------------------ */
/* Validation                                                          */
/* ------------------------------------------------------------------ */

export function validateGltf(
  buffer: Buffer,
  limits: Partial<GltfLimits> = {},
): GltfValidationReport {
  const effective: GltfLimits = { ...DEFAULT_GLT_LIMITS, ...limits };
  const errors: string[] = [];
  const warnings: string[] = [];
  const checksum = createHash("sha256").update(buffer).digest("hex");

  const empty: GltfValidationReport = {
    valid: false,
    errors,
    warnings,
    checksum,
    size: buffer.length,
    triangles: 0,
    textureCount: 0,
    imageCount: 0,
    boundingBox: null,
    extensionsRequired: [],
    extensionsUsed: [],
    hasBinaryChunk: false,
  };

  if (buffer.length < 12) {
    errors.push("فایل خیلی کوچک است و نمی‌تواند یک مدل glTF معتبر باشد.");
    return empty;
  }
  if (buffer.length > effective.maxSizeBytes) {
    errors.push(
      `حجم فایل بیشتر از حد مجاز (${Math.round(effective.maxSizeBytes / 1024 / 1024)} مگابایت) است.`,
    );
    return empty;
  }

  // ---- container: GLB binary, or plain glTF JSON ---------------------
  const container = readContainer(buffer, errors);
  if (!container) return empty;
  const { gltf, hasBinaryChunk, binChunk } = container;

  const asset = gltf.asset as { version?: unknown } | undefined;
  if (!asset || typeof asset.version !== "string" || !asset.version.startsWith("2")) {
    errors.push("نسخه‌ی استاندارد glTF باید ۲.۰ باشد.");
    return empty;
  }

  const extensionsRequired = asStringArray(gltf.extensionsRequired);
  const extensionsUsed = asStringArray(gltf.extensionsUsed);
  const unsupported = extensionsRequired.filter((name) => !SUPPORTED_EXTENSIONS.has(name));
  if (unsupported.length > 0) {
    errors.push(
      `افزونه‌های مورد نیاز پشتیبانی نمی‌شوند: ${unsupported.join("، ")}. فایل را با افزونه‌های استاندارد خروجی بگیرید.`,
    );
  }

  if (extensionsRequired.includes("KHR_draco_mesh_compression")) {
    warnings.push("فایل با Draco فشرده شده است؛ مرورگر باید decoder را داشته باشد.");
  }
  if (extensionsRequired.includes("EXT_meshopt_compression")) {
    warnings.push("فایل با Meshopt فشرده شده است؛ مرورگر باید decoder را داشته باشد.");
  }

  // ---- external references -----------------------------------------
  // A self-contained model must embed everything. External URIs would
  // let a model pull arbitrary URLs at render time.
  const buffers = asArray(gltf.buffers);
  const images = asArray(gltf.images);

  for (const entry of buffers) {
    const uri = (entry as { uri?: unknown }).uri;
    if (typeof uri === "string" && !uri.startsWith("data:")) {
      errors.push("منبع خارجی (buffers.uri) مجاز نیست؛ خروجی GLB خودکفا بگیرید.");
    }
  }
  let externalImages = 0;
  let embeddedImages = 0;
  for (const entry of images) {
    const image = entry as { uri?: unknown; bufferView?: unknown };
    if (typeof image.uri === "string") {
      // data: URIs are embedded (self-contained) — only true
      // external references are rejected.
      if (image.uri.startsWith("data:")) embeddedImages += 1;
      else externalImages += 1;
    } else if (image.bufferView !== undefined) {
      embeddedImages += 1;
    }
  }
  if (externalImages > 0) {
    errors.push(
      `${externalImages} تصویر به فایل خارجی ارجاع می‌کند. خروجی GLB با تکسچرهای جاسازی‌شده بگیرید.`,
    );
  }
  if (images.length > 0 && embeddedImages === 0 && externalImages === 0) {
    warnings.push("هیچ تصویری جاسازی نشده است.");
  }

  // ---- geometry: triangles, bounding box, budget --------------------
  const accessors = asArray(gltf.accessors) as Array<{
    count?: unknown;
    min?: unknown;
    max?: unknown;
    componentType?: unknown;
  }>;
  const meshes = asArray(gltf.meshes) as Array<{
    primitives?: unknown;
  }>;
  const nodes = asArray(gltf.nodes) as Array<{
    mesh?: unknown;
    children?: unknown;
    matrix?: number[];
    translation?: number[];
    rotation?: number[];
    scale?: number[];
  }>;
  const scenes = asArray(gltf.scenes) as Array<{ nodes?: unknown }>;

  const defaultScene = typeof gltf.scene === "number" ? gltf.scene : 0;
  const rootIndices = asNumberArray(scenes[defaultScene]?.nodes);

  let triangles = 0;
  let primitives = 0;
  let textureCount = 0;
  const materials = asArray(gltf.materials) as Array<{
    pbrMetallicRoughness?: { baseColorTexture?: unknown; metallicRoughnessTexture?: unknown };
    normalTexture?: unknown;
    emissiveTexture?: unknown;
    occlusionTexture?: unknown;
  }>;
  for (const material of materials) {
    if (material.pbrMetallicRoughness?.baseColorTexture) textureCount += 1;
    if (material.pbrMetallicRoughness?.metallicRoughnessTexture) textureCount += 1;
    if (material.normalTexture) textureCount += 1;
    if (material.emissiveTexture) textureCount += 1;
    if (material.occlusionTexture) textureCount += 1;
  }
  const samplers = asArray(gltf.samplers);
  if (samplers.length > textureCount) textureCount = samplers.length;

  // Walk the node tree, accumulating transforms, and union the
  // accessor bounding boxes into one model-space box.
  let boundingBox: GltfBoundingBox | null = null;

  const visit = (nodeIndex: number, parent: Mat4 | null, seen: Set<number>): void => {
    if (seen.has(nodeIndex)) return; // cycle-safe
    seen.add(nodeIndex);
    const node = nodes[nodeIndex];
    if (!node) return;
    const own = nodeMatrix(node);
    const local = parent ? multiply(parent, own) : own;

    if (typeof node.mesh === "number" && meshes[node.mesh]) {
      const primitivesList = asArray(meshes[node.mesh].primitives);
      for (const primitive of primitivesList) {
        const prim = primitive as {
          attributes?: { POSITION?: unknown };
          indices?: unknown;
          mode?: unknown;
        };
        primitives += 1;
        const positionIndex = prim.attributes?.POSITION;
        if (typeof positionIndex !== "number" || !accessors[positionIndex]) continue;

        const positionAccessor = accessors[positionIndex];
        const count = typeof positionAccessor.count === "number" ? positionAccessor.count : 0;
        if (count === 0) continue;

        // Triangles from the index buffer when present, otherwise
        // from the position count. Mode 4 (TRIANGLES) is the default.
        const mode = typeof prim.mode === "number" ? prim.mode : 4;
        if (mode === 4 || mode === 5 || mode === 6) {
          if (typeof prim.indices === "number" && accessors[prim.indices]) {
            const indexCount = accessors[prim.indices].count;
            const elementCount = typeof indexCount === "number" ? indexCount : 0;
            triangles += mode === 4
              ? Math.floor(elementCount / 3)
              : Math.max(0, elementCount - 2);
          } else {
            triangles += mode === 4 ? Math.floor(count / 3) : Math.max(0, count - 2);
          }
        }

        const min = asNumberArray(positionAccessor.min);
        const max = asNumberArray(positionAccessor.max);
        if (min.length === 3 && max.length === 3 && local) {
          const box = { min: min as [number, number, number], max: max as [number, number, number] };
          for (const corner of bboxCorners(box)) {
            const point = transformPoint(local, corner);
            boundingBox = boundingBox ? extendBox(boundingBox, point) : {
              min: [...point],
              max: [...point],
            };
          }
        }
      }
    }

    for (const childIndex of asNumberArray(node.children)) {
      visit(childIndex, local, seen);
    }
  };

  for (const root of rootIndices) visit(root, null, new Set());

  if (primitives === 0) {
    errors.push("هیچ هندسه‌ی قابل نمایش (primitive) در فایل یافت نشد.");
  }
  if (triangles > effective.maxTriangles) {
    errors.push(
      `تعداد مثلث‌ها (${faDigits(triangles.toLocaleString("en"))}) بیشتر از سقف مجاز (${faDigits(effective.maxTriangles.toLocaleString("en"))}) است.`,
    );
  }
  if (textureCount > effective.maxTextures) {
    errors.push(
      `تعداد تکسچرها (${textureCount}) بیشتر از سقف مجاز (${effective.maxTextures}) است.`,
    );
  }

  // ---- embedded image dimensions ------------------------------------
  for (const entry of images) {
    const image = entry as { bufferView?: unknown; uri?: unknown };
    let dimensions: { width: number; height: number } | null = null;

    if (typeof image.bufferView === "number" && binChunk) {
      const bufferView = (asArray(gltf.bufferViews) as Array<{
        buffer?: unknown;
        byteOffset?: unknown;
        byteLength?: unknown;
      }>)[image.bufferView];
      if (bufferView && typeof bufferView.byteLength === "number") {
        const byteOffset = typeof bufferView.byteOffset === "number" ? bufferView.byteOffset : 0;
        const slice = binChunk.subarray(byteOffset, byteOffset + bufferView.byteLength);
        dimensions = imageDimensions(slice);
      }
    } else if (typeof image.uri === "string" && image.uri.startsWith("data:")) {
      const bytes = decodeDataUri(image.uri);
      if (bytes) dimensions = imageDimensions(bytes);
    }

    if (
      dimensions &&
      (dimensions.width > effective.maxTextureEdge || dimensions.height > effective.maxTextureEdge)
    ) {
      errors.push(
        `ابعاد یک تکسچر (${dimensions.width}×${dimensions.height}) از سقف مجاز (${effective.maxTextureEdge}px) بیشتر است.`,
      );
    }
  }

  empty.triangles = triangles;
  empty.textureCount = textureCount;
  empty.imageCount = images.length;
  empty.boundingBox = boundingBox;
  empty.extensionsRequired = extensionsRequired;
  empty.extensionsUsed = extensionsUsed;
  empty.hasBinaryChunk = hasBinaryChunk;
  empty.valid = errors.length === 0;
  return empty;
}

/** The 8 corners of an axis-aligned box. */
function bboxCorners(box: GltfBoundingBox): [number, number, number][] {
  const { min, max } = box;
  return [
    [min[0], min[1], min[2]],
    [min[0], min[1], max[2]],
    [min[0], max[1], min[2]],
    [min[0], max[1], max[2]],
    [max[0], min[1], min[2]],
    [max[0], min[1], max[2]],
    [max[0], max[1], min[2]],
    [max[0], max[1], max[2]],
  ];
}

/**
 * Parse the file's container. Two shapes are accepted:
 *
 *  - **GLB** — the binary container: magic/version/length header,
 *    a single JSON chunk first (4-byte aligned) and an optional
 *    BIN chunk. Every structural rule is enforced here.
 *  - **glTF JSON** — a plain `.gltf` document. Allowed only when it
 *    is self-contained (external references are rejected below).
 *
 * Returns `null` after pushing a Persian error when the container
 * cannot be read at all.
 */
function readContainer(
  buffer: Buffer,
  errors: string[],
): { gltf: Record<string, unknown>; hasBinaryChunk: boolean; binChunk: Uint8Array | null } | null {
  const view = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength);

  // ---- GLB binary container ----
  if (buffer.length >= 4 && view.getUint32(0, true) === GLB_MAGIC) {
    if (view.getUint32(4, true) !== GLB_VERSION) {
      errors.push("نسخه‌ی GLB باید ۲ باشد.");
      return null;
    }
    const declaredLength = view.getUint32(8, true);
    if (declaredLength !== buffer.length) {
      errors.push("طول اعلام‌شده فایل با اندازه‌ی واقعی آن مطابقت ندارد؛ فایل ناقص است.");
      return null;
    }

    let offset = 12;
    let jsonChunk: Uint8Array | null = null;
    let binChunk: Uint8Array | null = null;
    let hasBinaryChunk = false;
    let chunkIndex = 0;

    while (offset + 8 <= buffer.length) {
      const chunkLength = view.getUint32(offset, true);
      const chunkType = view.getUint32(offset + 4, true);
      const chunkStart = offset + 8;
      if (chunkStart + chunkLength > buffer.length) {
        errors.push("طول یک بخش فراتر از اندازه‌ی فایل است؛ فایل خراب است.");
        return null;
      }
      if (chunkLength % 4 !== 0) {
        errors.push("بخش‌های GLB باید ۴ بایت محاذاه‌اند (padding).");
        return null;
      }

      if (chunkIndex === 0 && chunkType !== CHUNK_JSON) {
        errors.push("اولین بخش GLB باید JSON باشد.");
        return null;
      }
      if (chunkType === CHUNK_JSON) {
        if (jsonChunk) {
          errors.push("فقط یک بخش JSON مجاز است.");
          return null;
        }
        jsonChunk = new Uint8Array(buffer.buffer, buffer.byteOffset + chunkStart, chunkLength);
      } else if (chunkType === CHUNK_BIN) {
        hasBinaryChunk = true;
        binChunk = new Uint8Array(buffer.buffer, buffer.byteOffset + chunkStart, chunkLength);
      }

      offset = chunkStart + chunkLength;
      chunkIndex += 1;
    }

    if (!jsonChunk) {
      errors.push("بخش JSON یافت نشد.");
      return null;
    }

    try {
      // glTF pads the JSON chunk with spaces (and some exporters
      // with NULs); strip the tail before parsing.
      const text = new TextDecoder().decode(jsonChunk).replace(/[\0\s]+$/u, "");
      const gltf = JSON.parse(text) as Record<string, unknown>;
      return { gltf, hasBinaryChunk, binChunk };
    } catch {
      errors.push("بخش JSON فایل قابل خواندن نیست.");
      return null;
    }
  }

  // ---- plain glTF JSON (self-contained) ----
  const text = buffer.toString("utf8").replace(/^\uFEFF/u, "").trim();
  if (text.startsWith("{")) {
    try {
      const gltf = JSON.parse(text) as Record<string, unknown>;
      if (gltf && typeof gltf === "object" && !Array.isArray(gltf)) {
        return { gltf, hasBinaryChunk: false, binChunk: null };
      }
    } catch {
      // fall through to the generic error below
    }
  }

  errors.push("امضای GLB یافت نشد و فایل هم یک JSON معتبر glTF نیست.");
  return null;
}

/** Decode a `data:` URI payload (base64) to bytes, or null. */
function decodeDataUri(uri: string): Uint8Array | null {
  // `[\s\S]` rather than `.*` (no `s` flag) so base64 wrapped over
  // several lines still decodes.
  const match = /^data:[^,]*;base64,([\s\S]*)$/u.exec(uri);
  if (!match) return null;
  try {
    return new Uint8Array(Buffer.from(match[1], "base64"));
  } catch {
    return null;
  }
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function asStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

function asNumberArray(value: unknown): number[] {
  return Array.isArray(value) ? value.filter((item): item is number => typeof item === "number") : [];
}
