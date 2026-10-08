import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { LocalStorageAdapter, localUploadDir } from "@/lib/storage";

describe("local storage", () => {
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
