import { join } from "node:path";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";

import { describe, expect, it } from "vitest";

import { LocalStorageAdapter, localUploadDir } from "@/lib/storage";

describe("local storage", () => {
  it("supports metadata and streamed byte ranges", async () => {
    const directory = await mkdtemp(join(tmpdir(), "jaview-storage-range-"));
    const adapter = new LocalStorageAdapter(directory);
    const key = "2026/1760000000000-ab12cd34.bin";
    try {
      await adapter.put(key, Buffer.from("0123456789"), "application/octet-stream");

      await expect(adapter.head(key)).resolves.toMatchObject({
        contentType: "application/octet-stream",
        contentLength: 10,
      });

      const object = await adapter.read(key, { start: 2, end: 5 });
      expect(object).not.toBeNull();
      expect(object?.contentLength).toBe(4);
      expect(object?.contentRange).toBe("bytes 2-5/10");
      await expect(new Response(object!.stream).text()).resolves.toBe("2345");

      await expect(adapter.readBuffer(key, { start: 4, end: 7 })).resolves.toEqual(
        Buffer.from("4567"),
      );
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  });

  it("stores model files outside the public directory and serves them via proxy URL", async () => {
    const parent = await mkdtemp(join(tmpdir(), "jaview-private-model-"));
    const publicDir = join(parent, "public-uploads");
    const privateDir = join(parent, "private-models");
    const adapter = new LocalStorageAdapter(publicDir, privateDir);
    const { access, stat } = await import("node:fs/promises");
    try {
      const stored = await adapter.store(Buffer.from("private-model"), {
        originalName: "building.glb",
        contentType: "model/gltf-binary",
      });
      expect(stored.url).toBe(`/api/files/${stored.key}`);
      await expect(access(join(privateDir, stored.key))).resolves.toBeUndefined();
      await expect(access(join(publicDir, stored.key))).rejects.toThrow();
      const modelFile = await stat(join(privateDir, stored.key));
      const modelDirectory = await stat(join(privateDir, stored.key.split("/")[0]));
      expect(modelFile.mode & 0o777).toBe(0o600);
      expect(modelDirectory.mode & 0o777).toBe(0o700);

      // Chunk assembly writes the final key through put(), so that path
      // must apply the same private directory permissions as store().
      const assembledKey = "202612/1790000000001-assembled.glb";
      await adapter.put(assembledKey, Buffer.from("assembled-model"), "model/gltf-binary");
      const assembledFile = await stat(join(privateDir, assembledKey));
      const assembledDirectory = await stat(join(privateDir, "202612"));
      expect(assembledFile.mode & 0o777).toBe(0o600);
      expect(assembledDirectory.mode & 0o777).toBe(0o700);
      await expect(adapter.readBuffer(stored.key)).resolves.toEqual(Buffer.from("private-model"));
    } finally {
      await rm(parent, { recursive: true, force: true });
    }
  });

  it("can read legacy public models only through the storage adapter fallback", async () => {
    const parent = await mkdtemp(join(tmpdir(), "jaview-legacy-model-"));
    const publicDir = join(parent, "public-uploads");
    const privateDir = join(parent, "private-models");
    const adapter = new LocalStorageAdapter(publicDir, privateDir);
    const { mkdir, writeFile } = await import("node:fs/promises");
    const key = "202612/1790000000000-legacy.glb";
    try {
      await mkdir(join(publicDir, "202612"), { recursive: true });
      await writeFile(join(publicDir, key), "legacy-model");
      await expect(adapter.readBuffer(key)).resolves.toEqual(Buffer.from("legacy-model"));
    } finally {
      await rm(parent, { recursive: true, force: true });
    }
  });

  it("rejects sibling-prefix traversal for read, write and delete", async () => {
    const parent = await mkdtemp(join(tmpdir(), "jaview-storage-root-"));
    const root = join(parent, "uploads");
    const sibling = join(parent, "uploads-evil");
    const secretPath = join(sibling, "secret.bin");
    const { mkdir, readFile, writeFile } = await import("node:fs/promises");
    const adapter = new LocalStorageAdapter(root);
    try {
      await mkdir(sibling, { recursive: true });
      await writeFile(secretPath, "secret");

      await expect(adapter.readBuffer("../uploads-evil/secret.bin")).resolves.toBeNull();
      await expect(adapter.read("../uploads-evil/secret.bin")).resolves.toBeNull();
      await expect(adapter.put("../uploads-evil/new.bin", Buffer.from("pwned"), "application/octet-stream"))
        .rejects.toThrow(/outside the upload dir/);

      await adapter.delete("../uploads-evil/secret.bin");
      await expect(readFile(secretPath, "utf8")).resolves.toBe("secret");
    } finally {
      await rm(parent, { recursive: true, force: true });
    }
  });

  it("returns null metadata and content for missing keys", async () => {
    const directory = await mkdtemp(join(tmpdir(), "jaview-storage-missing-"));
    const adapter = new LocalStorageAdapter(directory);
    try {
      await expect(adapter.head("2026/1760000000000-missing.bin")).resolves.toBeNull();
      await expect(adapter.read("2026/1760000000000-missing.bin")).resolves.toBeNull();
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  });

  it("hands out proxy URLs for models and relative paths for public media", () => {
    const adapter = new LocalStorageAdapter("/srv/uploads", "/srv/private-models");
    expect(adapter.publicUrl("202610/17-abc.glb")).toBe(
      "/api/files/202610/17-abc.glb",
    );
    expect(adapter.publicUrl("202610/17-abc.webp")).toBe(
      "/uploads/202610/17-abc.webp",
    );
  });

  it("resolves one upload root shared by writer and serving route", () => {
    expect(localUploadDir()).toBe(join(process.cwd(), "public", "uploads"));

    const previous = process.env.STORAGE_UPLOAD_DIR;
    try {
      process.env.STORAGE_UPLOAD_DIR = "/srv/uploads";
      expect(localUploadDir()).toBe("/srv/uploads");

      process.env.STORAGE_UPLOAD_DIR = "var/uploads";
      expect(localUploadDir()).toBe(join(process.cwd(), "var/uploads"));
    } finally {
      if (previous === undefined) delete process.env.STORAGE_UPLOAD_DIR;
      else process.env.STORAGE_UPLOAD_DIR = previous;
    }
  });
});
