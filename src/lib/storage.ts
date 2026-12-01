import { chmodSync, createReadStream, mkdirSync, rmSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";
import { Readable } from "node:stream";

import { S3Client, PutObjectCommand, GetObjectCommand, HeadObjectCommand, DeleteObjectCommand, PutBucketCorsCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

import { logger } from "@/lib/logger";
import type { StorageByteRange } from "@/lib/byte-range";
import { FILE_PROXY_PREFIX, isPrivateModelKey, publicStorageUrl } from "@/lib/file-url";

/**
 * Storage abstraction (spec §File Storage).
 *
 * - Local images remain under public/uploads.
 * - Local GLB/glTF files are stored outside public/ and served by the
 *   authorization-aware file proxy.
 * - S3StorageAdapter works with AWS S3 and Cloudflare R2.
 *
 * Selected with STORAGE_DRIVER=local|s3.
 */

interface StoredFile {
  key: string;
  url: string;
  size: number;
  width: number | null;
  height: null | number;
}

interface StoredObject {
  stream: ReadableStream<Uint8Array>;
  contentType: string;
  contentLength: number | null;
  contentRange: string | null;
}

interface StorageMetadata {
  contentType: string;
  contentLength: number;
}

interface StorageAdapter {
  store(
    buffer: Buffer,
    meta: { originalName: string; contentType: string },
  ): Promise<StoredFile>;
  delete(key: string): Promise<void>;
  /** Public URL for a key previously returned by `store`. */
  publicUrl(key: string): string;
  /** Read an object back for serving. Returns null when it is missing. */
  head(key: string): Promise<StorageMetadata | null>;
  read(key: string, range?: StorageByteRange): Promise<StoredObject | null>;
  /** Read an object back as bytes. Returns null when it is missing. */
  readBuffer(key: string, range?: StorageByteRange): Promise<Buffer | null>;
  /** Write bytes at an exact server-chosen key (temporary chunks or final models). */
  put(key: string, buffer: Buffer, contentType: string): Promise<void>;
  /** A short-lived pre-authorized PUT URL for direct browser→bucket uploads. */
  presignPut?(key: string, contentType: string): Promise<string | null>;
  /** Admin repair: install the fixed CORS policy. */
  putCorsPolicy?(origins: string[]): Promise<void>;
}

/**
 * The shared upload key grammar: <year>/<timestamp>-<random><ext> on S3,
 * <year-month>/… on local storage.
 */
export function generateStorageKey(
  contentType: string,
  originalName: string,
): string {
  const now = new Date();
  const year = `${now.getFullYear()}`;
  const stamp = process.env.STORAGE_DRIVER === "s3" || process.env.STORAGE_DRIVER === "r2"
    ? year
    : `${year}${String(now.getMonth() + 1).padStart(2, "0")}`;
  return `${stamp}/${Date.now()}-${Math.random().toString(36).slice(2, 10)}${fileExtension(contentType, originalName)}`;
}

function fileExtension(contentType: string, originalName: string): string {
  const byMime: Record<string, string> = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
    "model/gltf-binary": ".glb",
    "model/gltf+json": ".gltf",
  };
  const mime = byMime[contentType];
  if (mime) return mime;
  const ext = originalName.split(".").pop()?.toLowerCase();
  return ext === "jpg" || ext === "jpeg" || ext === "png" || ext === "webp" || ext === "glb" || ext === "gltf"
    ? `.${ext}`
    : contentType.startsWith("image/")
      ? ".webp"
      : `.${ext || "bin"}`;
}

// ---------------------------------------------------------------------------
// Local
// ---------------------------------------------------------------------------

/** Public images and other ordinary uploads. */
export function localUploadDir(): string {
  return process.env.STORAGE_UPLOAD_DIR
    ? resolve(/* turbopackIgnore: true */ process.cwd(), process.env.STORAGE_UPLOAD_DIR)
    : join(process.cwd(), "public", "uploads");
}

/**
 * Private local GLB/glTF objects. The default is outside public/ so neither
 * Next's static file server nor a CDN can bypass the model authorization route.
 */
export function localModelUploadDir(): string {
  return process.env.MODEL_STORAGE_UPLOAD_DIR
    ? resolve(/* turbopackIgnore: true */ process.cwd(), process.env.MODEL_STORAGE_UPLOAD_DIR)
    : join(process.cwd(), ".private", "model-uploads");
}

export class LocalStorageAdapter implements StorageAdapter {
  constructor(
    private readonly uploadDir: string,
    private readonly modelUploadDir: string = localModelUploadDir(),
  ) {}

  private rootsForKey(key: string): string[] {
    if (!isPrivateModelKey(key)) return [this.uploadDir];
    const roots = [this.modelUploadDir];
    // Read/delete legacy model files that predate the private directory,
    // but only through the API route after its owner/published-state check.
    if (resolve(this.uploadDir) !== resolve(this.modelUploadDir)) {
      roots.push(this.uploadDir);
    }
    return roots;
  }

  private resolveKeyInRoot(key: string, directory: string): string | null {
    const root = resolve(directory);
    const absolute = resolve(root, key);
    const fromRoot = relative(root, absolute);
    if (!fromRoot || fromRoot === ".." || fromRoot.startsWith(`..${sep}`) || absolute === root) {
      return null;
    }
    return absolute;
  }

  private resolveKey(key: string): string | null {
    return this.resolveKeyInRoot(key, this.rootsForKey(key)[0]);
  }

  async store(
    buffer: Buffer,
    meta: { originalName: string; contentType: string },
  ): Promise<StoredFile> {
    const key = generateStorageKey(meta.contentType, meta.originalName);
    const targetRoot = isPrivateModelKey(key) ? this.modelUploadDir : this.uploadDir;
    const absolute = this.resolveKeyInRoot(key, targetRoot);
    if (!absolute) throw new Error(`refusing to write outside the upload dir: ${key}`);

    const privateModel = isPrivateModelKey(key);
    if (privateModel) {
      mkdirSync(targetRoot, { recursive: true, mode: 0o700 });
      chmodSync(targetRoot, 0o700);
    }
    const parentDirectory = join(absolute, "..");
    mkdirSync(parentDirectory, {
      recursive: true,
      mode: privateModel ? 0o700 : 0o755,
    });
    if (privateModel) chmodSync(parentDirectory, 0o700);

    const { writeFile } = await import("node:fs/promises");
    await writeFile(absolute, buffer, privateModel ? { mode: 0o600 } : {});

    return {
      key,
      url: this.publicUrl(key),
      size: buffer.length,
      width: null,
      height: null,
    };
  }

  async delete(key: string): Promise<void> {
    for (const root of this.rootsForKey(key)) {
      const absolute = this.resolveKeyInRoot(key, root);
      if (!absolute) continue;
      try {
        rmSync(absolute, { force: true });
      } catch (error) {
        logger.warn("Local file delete failed", {
          key,
          message: error instanceof Error ? error.message : String(error),
        });
      }
    }
  }

  publicUrl(key: string): string {
    return isPrivateModelKey(key)
      ? `${FILE_PROXY_PREFIX}${key}`
      : `/uploads/${key}`;
  }

  async head(key: string): Promise<StorageMetadata | null> {
    const { stat } = await import("node:fs/promises");
    for (const root of this.rootsForKey(key)) {
      const absolute = this.resolveKeyInRoot(key, root);
      if (!absolute) continue;
      try {
        const info = await stat(absolute);
        if (!info.isFile()) continue;
        return { contentType: localContentType(key), contentLength: info.size };
      } catch {
        // Try the legacy public root for existing models.
      }
    }
    return null;
  }

  async read(key: string, range?: StorageByteRange): Promise<StoredObject | null> {
    const { stat } = await import("node:fs/promises");
    for (const root of this.rootsForKey(key)) {
      const absolute = this.resolveKeyInRoot(key, root);
      if (!absolute) continue;
      try {
        const info = await stat(absolute);
        if (!info.isFile()) continue;
        if (info.size === 0) {
          return {
            stream: new Blob([]).stream(),
            contentType: localContentType(key),
            contentLength: 0,
            contentRange: null,
          };
        }

        const start = range?.start ?? 0;
        const end = Math.min(range?.end ?? info.size - 1, info.size - 1);
        if (start < 0 || start >= info.size || end < start) return null;
        const nodeStream = createReadStream(absolute, { start, end });
        return {
          stream: Readable.toWeb(nodeStream) as ReadableStream<Uint8Array>,
          contentType: localContentType(key),
          contentLength: end - start + 1,
          contentRange: range ? `bytes ${start}-${end}/${info.size}` : null,
        };
      } catch {
        // Try the legacy public root for existing models.
      }
    }
    return null;
  }

  async readBuffer(key: string, range?: StorageByteRange): Promise<Buffer | null> {
    const object = await this.read(key, range);
    if (!object) return null;
    const chunks: Buffer[] = [];
    const reader = object.stream.getReader();
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) chunks.push(Buffer.from(value));
      }
      return Buffer.concat(chunks);
    } finally {
      reader.releaseLock();
    }
  }

  async put(key: string, buffer: Buffer, contentType: string): Promise<void> {
    const privateModel = isPrivateModelKey(key);
    const absolute = this.resolveKey(key);
    if (!absolute) {
      throw new Error(`refusing to write outside the upload dir: ${key}`);
    }

    if (privateModel) {
      mkdirSync(this.modelUploadDir, { recursive: true, mode: 0o700 });
      chmodSync(this.modelUploadDir, 0o700);
    }
    const parentDirectory = join(absolute, "..");
    mkdirSync(parentDirectory, {
      recursive: true,
      mode: privateModel ? 0o700 : 0o755,
    });
    if (privateModel) chmodSync(parentDirectory, 0o700);

    const { writeFile } = await import("node:fs/promises");
    await writeFile(absolute, buffer, { mode: 0o600 });
    void contentType;
  }
}

/** Content-Type for a locally stored key, by extension. */
function localContentType(key: string): string {
  const ext = key.split(".").pop()?.toLowerCase();
  const byExt: Record<string, string> = {
    webp: "image/webp",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    png: "image/png",
    glb: "model/gltf-binary",
    gltf: "model/gltf+json",
  };
  return (ext && byExt[ext]) || "application/octet-stream";
}

// ---------------------------------------------------------------------------
// S3 / Cloudflare R2
// ---------------------------------------------------------------------------

class S3StorageAdapter implements StorageAdapter {
  private readonly client: S3Client;

  constructor(
    private readonly bucket: string,
    private readonly region: string,
    private readonly endpoint: string | undefined,
    private readonly baseUrl: string | undefined,
    credentials: { accessKeyId: string; secretAccessKey: string },
  ) {
    this.client = new S3Client({
      region,
      endpoint,
      credentials,
      forcePathStyle: endpoint !== undefined,
    });
  }

  async store(
    buffer: Buffer,
    meta: { originalName: string; contentType: string },
  ): Promise<StoredFile> {
    const key = generateStorageKey(meta.contentType, meta.originalName);

    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: buffer,
        ContentType: meta.contentType,
      }),
    );

    const url = this.publicUrl(key);

    return { key, url, size: buffer.length, width: null, height: null };
  }

  async delete(key: string): Promise<void> {
    await this.client.send(
      new DeleteObjectCommand({ Bucket: this.bucket, Key: key }),
    );
  }

  publicUrl(key: string): string {
    return publicStorageUrl(key, this.baseUrl);
  }

  async head(key: string): Promise<StorageMetadata | null> {
    try {
      const out = await this.client.send(
        new HeadObjectCommand({ Bucket: this.bucket, Key: key }),
      );
      if (out.ContentLength === undefined) return null;
      return {
        contentType: out.ContentType ?? "application/octet-stream",
        contentLength: out.ContentLength,
      };
    } catch (error) {
      const status = (error as { $metadata?: { httpStatusCode?: number } })?.$metadata?.httpStatusCode;
      const name = (error as { name?: string })?.name;
      if (status === 404 || name === "NoSuchKey" || name === "NotFound") return null;
      throw error;
    }
  }

  async read(key: string, range?: StorageByteRange): Promise<StoredObject | null> {
    try {
      const out = await this.client.send(
        new GetObjectCommand({
          Bucket: this.bucket,
          Key: key,
          ...(range ? { Range: `bytes=${range.start}-${range.end}` } : {}),
        }),
      );
      if (!out.Body) return null;
      return {
        stream: out.Body.transformToWebStream(),
        contentType: out.ContentType ?? "application/octet-stream",
        contentLength: out.ContentLength ?? null,
        contentRange: out.ContentRange ?? null,
      };
    } catch (error) {
      const status = (error as { $metadata?: { httpStatusCode?: number } })
        ?.$metadata?.httpStatusCode;
      const name = (error as { name?: string })?.name;
      if (status === 404 || name === "NoSuchKey" || name === "NotFound") {
        return null;
      }
      throw error;
    }
  }

  async readBuffer(key: string, range?: StorageByteRange): Promise<Buffer | null> {
    const object = await this.read(key, range);
    if (!object) return null;
    const chunks: Buffer[] = [];
    const reader = object.stream.getReader();
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) chunks.push(Buffer.from(value));
      }
      return Buffer.concat(chunks);
    } finally {
      reader.releaseLock();
    }
  }

  async put(key: string, buffer: Buffer, contentType: string): Promise<void> {
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: buffer,
        ContentType: contentType,
      }),
    );
  }

  async presignPut(
    key: string,
    contentType: string,
  ): Promise<string | null> {
    try {
      return await getSignedUrl(
        this.client,
        new PutObjectCommand({ Bucket: this.bucket, Key: key, ContentType: contentType }),
        { expiresIn: 900 },
      );
    } catch (error) {
      logger.warn("Presigned PUT generation failed", {
        key,
        message: error instanceof Error ? error.message : String(error),
      });
      return null;
    }
  }

  /** Install a fixed CORS policy so browser uploads can PUT to the bucket. */
  async putCorsPolicy(origins: string[]): Promise<void> {
    await this.client.send(
      new PutBucketCorsCommand({
        Bucket: this.bucket,
        CORSConfiguration: {
          CORSRules: [
            {
              AllowedOrigins: origins,
              AllowedMethods: ["GET", "HEAD", "PUT"],
              AllowedHeaders: ["*"],
              ExposeHeaders: ["ETag"],
              MaxAgeSeconds: 3600,
            },
          ],
        },
      }),
    );
  }
}

// ---------------------------------------------------------------------------
// Factory
// ---------------------------------------------------------------------------

let cached: StorageAdapter | null = null;

export function getStorage(): StorageAdapter {
  if (cached) return cached;

  const driver = process.env.STORAGE_DRIVER ?? "local";

  if (driver === "s3" || driver === "r2") {
    const {
      STORAGE_ENDPOINT,
      STORAGE_BUCKET,
      STORAGE_REGION = "auto",
      STORAGE_ACCESS_KEY,
      STORAGE_SECRET_KEY,
      STORAGE_PUBLIC_URL,
    } = process.env;

    if (!STORAGE_BUCKET || !STORAGE_ACCESS_KEY || !STORAGE_SECRET_KEY) {
      throw new Error(
        "S3 storage requires STORAGE_BUCKET, STORAGE_ACCESS_KEY and STORAGE_SECRET_KEY.",
      );
    }

    cached = new S3StorageAdapter(
      STORAGE_BUCKET,
      STORAGE_REGION,
      STORAGE_ENDPOINT || undefined,
      STORAGE_PUBLIC_URL || undefined,
      {
        accessKeyId: STORAGE_ACCESS_KEY,
        secretAccessKey: STORAGE_SECRET_KEY,
      },
    );
    return cached;
  }

  cached = new LocalStorageAdapter(localUploadDir(), localModelUploadDir());
  return cached;
}
