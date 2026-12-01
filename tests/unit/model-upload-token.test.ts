import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createModelUploadToken, verifyModelUploadToken } from "@/lib/model-upload-token";

const upload = {
  key: "2026/1790000000000-staging.glb",
  finalKey: "2026/1790000000001-final.glb",
  ownerId: "owner-1", name: "building.glb", size: 1024, mimeType: "model/gltf-binary",
};

describe("model upload proof token", () => {
  const original = process.env.AUTH_SECRET;
  beforeEach(() => {
    process.env.AUTH_SECRET = "test-secret-with-at-least-32-characters";
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-11-29T12:00:00.000Z"));
  });
  afterEach(() => {
    vi.useRealTimers();
    if (original === undefined) delete process.env.AUTH_SECRET;
    else process.env.AUTH_SECRET = original;
  });
  it("accepts exact owner, key and file details", () => {
    const token = createModelUploadToken(upload);
    expect(verifyModelUploadToken(token, upload)).toMatchObject(upload);
    expect(upload.finalKey).not.toBe(upload.key);
  });
  it.each([
    ["another account", { ...upload, ownerId: "owner-2" }],
    ["another key", { ...upload, key: "other.glb" }],
    ["another name", { ...upload, name: "other.glb" }],
    ["another size", { ...upload, size: 2048 }],
  ])("rejects %s", (_label, changed) => {
    expect(verifyModelUploadToken(createModelUploadToken(upload), changed)).toBeNull();
  });
  it("refuses to sign identical staging and final keys", () => {
    expect(() => createModelUploadToken({ ...upload, finalKey: upload.key })).toThrow(
      /must be different/,
    );
  });

  it("rejects a modified token", () => {
    const token = createModelUploadToken(upload);
    expect(verifyModelUploadToken(token.slice(0, -1) + "x", upload)).toBeNull();
  });
  it("expires after 15 minutes", () => {
    const token = createModelUploadToken(upload);
    vi.advanceTimersByTime(15 * 60 * 1000);
    expect(verifyModelUploadToken(token, upload)).toBeNull();
  });
  it("requires AUTH_SECRET", () => {
    delete process.env.AUTH_SECRET;
    expect(() => createModelUploadToken(upload)).toThrow(/AUTH_SECRET/);
  });
});
