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
  it("hands out same-origin paths, not absolute URLs", () => {
    const adapter = new LocalStorageAdapter("/srv/uploads");

    // Absolute http://… URLs are rejected by next/image (400) and by
    // the renderer's model-URL policy; a path is unambiguous on both.
    expect(adapter.publicUrl("202610/17-abc.glb")).toBe(
      "/uploads/202610/17-abc.glb",
    );
  });

  it("resolves one upload root shared by writer and serving route", () => {
    expect(localUploadDir()).toBe(join(process.cwd(), "public", "uploads"));

    const previous = process.env.STORAGE_UPLOAD_DIR;
    try {
      // Absolute (the Docker volume) must stay absolute — `join` would
      // glue it onto the cwd and write somewhere nothing serves.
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
