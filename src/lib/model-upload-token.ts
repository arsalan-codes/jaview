import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

/** Short-lived proof for one direct-to-storage model upload. */
const TOKEN_TTL_MS = 15 * 60 * 1000;
export type ModelUploadTokenInput = {
  key: string; finalKey: string; ownerId: string; name: string; size: number; mimeType: string;
};
type Claims = ModelUploadTokenInput & { expiresAt: number; nonce: string };

function secret(): string {
  const value = process.env.AUTH_SECRET;
  if (!value || value.length < 16) throw new Error("AUTH_SECRET is missing or too short for upload-token signing.");
  return value;
}
function sign(payload: string): string {
  return createHmac("sha256", secret()).update(payload).digest("base64url");
}
export function createModelUploadToken(input: ModelUploadTokenInput): string {
  if (input.key === input.finalKey) {
    throw new Error("Model upload staging and final keys must be different.");
  }
  const claims: Claims = { ...input, expiresAt: Date.now() + TOKEN_TTL_MS, nonce: randomBytes(16).toString("base64url") };
  const payload = Buffer.from(JSON.stringify(claims)).toString("base64url");
  return `${payload}.${sign(payload)}`;
}
export function verifyModelUploadToken(
  token: string,
  expected: Pick<ModelUploadTokenInput, "key" | "ownerId" | "name" | "size">,
): Claims | null {
  try {
    const [payload, supplied, extra] = token.split(".");
    if (!payload || !supplied || extra !== undefined) return null;
    const wanted = Buffer.from(sign(payload)), actual = Buffer.from(supplied);
    if (wanted.length !== actual.length || !timingSafeEqual(wanted, actual)) return null;
    const c = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as Partial<Claims>;
    if (
      typeof c.key !== "string" || typeof c.finalKey !== "string" || typeof c.ownerId !== "string" || typeof c.name !== "string" ||
      typeof c.size !== "number" || !Number.isSafeInteger(c.size) || typeof c.mimeType !== "string" ||
      typeof c.expiresAt !== "number" || !Number.isFinite(c.expiresAt) || c.expiresAt <= Date.now() ||
      typeof c.nonce !== "string" || c.key === c.finalKey || c.key !== expected.key || c.ownerId !== expected.ownerId ||
      c.name !== expected.name || c.size !== expected.size
    ) return null;
    return c as Claims;
  } catch { return null; }
}
