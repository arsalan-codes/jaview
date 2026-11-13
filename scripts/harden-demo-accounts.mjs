/**
 * Harden the seeded (demo) accounts on a production database (SEC-01,
 * SEC-17).
 *
 * The seed script creates every demo identity — the five named agents,
 * twenty generic users and the three canonical `@example.com` accounts
 * — with one shared password (`DEMO_PASSWORD`). On production that
 * password is a published shared-login liability.
 *
 * This script removes that liability without touching the showcase
 * content:
 *
 *  1. Every account whose password hash still matches the demo
 *     password gets a fresh, random, unknown password. The showcase
 *     listings and agent profiles stay exactly as they are — only the
 *     shared credential dies.
 *  2. Sessions and password-reset tokens of those accounts are
 *     deleted: a leaked password must not keep an existing session
 *     alive.
 *  3. The two purely shared accounts (`agent@example.com`,
 *     `user@example.com`) are removed — they own no listings and exist
 *     only as example logins.
 *  4. An admin account (if the demo admin is still there) is kept but
 *     re-keyed; its one-time password is printed once in the build log
 *     so the project owner can take it over and change it immediately.
 *
 * It is idempotent: a second run finds no matching hash and does
 * nothing.
 *
 * Usage (inside the Vercel build environment, where the production
 * database credentials live):
 *
 *   node scripts/harden-demo-accounts.mjs
 *
 * `--dry-run` reports what would change and writes nothing.
 */
import crypto from "node:crypto";
import { Pool } from "pg";
import bcrypt from "bcryptjs";

const DEMO_PASSWORD = "123456789";

/** Shared logins with no content of their own. */
const REMOVABLE_EMAILS = ["agent@example.com", "user@example.com"];

const connectionString = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DATABASE_URL (or DIRECT_URL) is required");
}

const pool = new Pool({ connectionString });
const dryRun = process.argv.includes("--dry-run");

try {
  const { rows: users } = await pool.query(
    `SELECT id, email, role, "passwordHash" FROM "User"`,
  );

  if (users.length === 0) {
    console.log("[harden] no users found — nothing to do");
    process.exit(0);
  }

  const matches = [];
  for (const user of users) {
    if (!user.passwordHash) continue;
    // bcrypt.compare is deliberately slow; the user table is small.
    if (await bcrypt.compare(DEMO_PASSWORD, user.passwordHash)) {
      matches.push(user);
    }
  }

  if (matches.length === 0) {
    console.log(
      "[harden] no account still uses the demo password — nothing to do",
    );
    process.exit(0);
  }

  console.log(
    `[harden] ${matches.length} account(s) still use the shared demo password:`,
  );
  for (const user of matches) {
    console.log(`  - ${user.email} (${user.role})`);
  }

  if (dryRun) {
    console.log(
      "[harden] --dry-run: no account was changed, no session was revoked.",
    );
    process.exit(0);
  }

  const removed = [];
  const rotated = [];
  const admins = [];

  for (const user of matches) {
    if (REMOVABLE_EMAILS.includes(user.email)) {
      // `Property.createdById` is CASCADE, but these accounts own no
      // listings — the seed only gives listings to the named agents.
      const { rowCount } = await pool.query(
        `DELETE FROM "User" WHERE id = $1`,
        [user.id],
      );
      if (rowCount) removed.push(user.email);
      continue;
    }

    const password = crypto.randomBytes(24).toString("base64url");
    const passwordHash = await bcrypt.hash(password, 12);
    await pool.query(
      `UPDATE "User" SET "passwordHash" = $2, "updatedAt" = now() WHERE id = $1`,
      [user.id, passwordHash],
    );
    // A leaked password must not leave a live session behind.
    await pool.query(`DELETE FROM "Session" WHERE "userId" = $1`, [user.id]);
    await pool.query(
      `DELETE FROM "PasswordResetToken" WHERE "userId" = $1`,
      [user.id],
    );
    rotated.push(user.email);
    if (user.role === "ADMIN") admins.push({ email: user.email, password });
  }

  console.log(
    `[harden] rotated ${rotated.length} password(s): ` +
      (rotated.join(", ") || "none"),
  );
  console.log(
    `[harden] removed ${removed.length} shared account(s): ` +
      (removed.join(", ") || "none"),
  );

  if (admins.length > 0) {
    console.log(
      "\n[harden] ────────────────────────────────────────────────\n" +
        "[harden] ONE-TIME ADMIN PASSWORD (shown once — change it now):\n",
    );
    for (const admin of admins) {
      console.log(`[harden]   ${admin.email}: ${admin.password}`);
    }
    console.log(
      "[harden] ────────────────────────────────────────────────\n",
    );
  }
} catch (error) {
  console.error("[harden] failed:", error.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
