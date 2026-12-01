/**
 * Operator-only first-admin bootstrap. Register the owner account first,
 * verify identity out of band, then run with two matching email values.
 */
import { randomUUID } from "node:crypto";
import { Pool } from "pg";

const target = process.env.ADMIN_BOOTSTRAP_EMAIL?.trim().toLowerCase();
const confirm = process.env.CONFIRM_ADMIN_BOOTSTRAP_EMAIL?.trim().toLowerCase();
const connectionString = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
const dryRun = process.argv.includes("--dry-run");
if (!target || target !== confirm) {
  throw new Error("Set ADMIN_BOOTSTRAP_EMAIL and CONFIRM_ADMIN_BOOTSTRAP_EMAIL to the same verified account email.");
}
if (!connectionString) throw new Error("DIRECT_URL (or DATABASE_URL) is required.");

const pool = new Pool({ connectionString });
const client = await pool.connect();
try {
  await client.query("BEGIN");
  const { rows } = await client.query(
    `SELECT id, email, role, status FROM "User" WHERE lower(email) = $1 FOR UPDATE`,
    [target],
  );
  const user = rows[0];
  if (!user) throw new Error("Target account not found; register it first.");
  if (user.status !== "ACTIVE") throw new Error("Target account must be ACTIVE.");

  if (dryRun) {
    await client.query("ROLLBACK");
    console.log(`[admin-bootstrap] dry run: ${user.email} is eligible (role: ${user.role}).`);
  } else if (user.role === "ADMIN") {
    await client.query("COMMIT");
    console.log(`[admin-bootstrap] ${user.email} is already ADMIN.`);
  } else {
    await client.query(`UPDATE "User" SET role = 'ADMIN', "updatedAt" = now() WHERE id = $1`, [user.id]);
    await client.query(
      `INSERT INTO "ActivityLog" ("id", action, "actorId", "targetType", "targetId", metadata)
       VALUES ($1, 'ADMIN_BOOTSTRAP', $2, 'USER', $2, $3::jsonb)`,
      [randomUUID(), user.id, JSON.stringify({ from: user.role, to: "ADMIN", via: "operator-cli" })],
    );
    await client.query("COMMIT");
    console.log(`[admin-bootstrap] promoted ${user.email} to ADMIN.`);
  }
} catch (error) {
  await client.query("ROLLBACK").catch(() => undefined);
  console.error("[admin-bootstrap] failed:", error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  client.release();
  await pool.end();
}
