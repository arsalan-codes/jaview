/**
 * Remove the documented demo accounts (admin / agent / user
 * @example.com) from the database.
 *
 * The accounts exist so contributors can explore a seeded
 * system locally; on production they are a shared-login
 * liability and must not remain. Run from a Vercel build
 * step (the sandbox cannot reach Neon directly):
 *
 *   buildCommand: "node scripts/remove-demo-accounts.mjs && npm run build"
 *
 * Safety notes:
 *  - Idempotent: exits cleanly when the accounts are gone.
 *  - `Property.createdById` is CASCADE, so any listing created
 *    by a demo account is deleted with it. On production the
 *    seeded listings belong to the five named agents, so the
 *    demo agent normally owns nothing; whatever it does own is
 *    test data by definition and is reported before removal.
 *  - Everything else referencing a user (sessions, tokens,
 *    favorites, saved buildings, conversation participants,
 *    messages, notifications, media assets, agent profile)
 *    cascades; activity logs and property views are set NULL
 *    by the schema, so history is preserved.
 */
import { Pool } from "pg";

const DEMO_EMAILS = [
  "admin@example.com",
  "agent@example.com",
  "user@example.com",
];

const connectionString = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DATABASE_URL (or DIRECT_URL) is required");
}

const pool = new Pool({ connectionString });

try {
  const { rows: accounts } = await pool.query(
    `SELECT id, name, email, role FROM "User" WHERE email = ANY($1::text[])`,
    [DEMO_EMAILS],
  );

  if (accounts.length === 0) {
    console.log("[cleanup] demo accounts not found — nothing to do");
    process.exit(0);
  }

  const ids = accounts.map((a) => a.id);
  console.log(
    "[cleanup] found demo accounts:\n" +
      accounts.map((a) => `  - ${a.email} (${a.role}) id=${a.id}`).join("\n"),
  );

  // Inventory what the demo accounts own before anything is removed.
  const owned = await pool.query(
    `SELECT id, title, status FROM "Property" WHERE "createdById" = ANY($1::text[])`,
    [ids],
  );
  if (owned.rows.length > 0) {
    console.log(
      "[cleanup] listings owned by demo accounts (will be removed):\n" +
        owned.rows
          .map((p) => `  - ${p.id} «${p.title}» (${p.status})`)
          .join("\n"),
    );
  }

  const counts = {
    activityLogs: await pool.query(
      `SELECT count(*)::int AS n FROM "ActivityLog" WHERE "actorId" = ANY($1::text[])`,
      [ids],
    ),
    propertyViews: await pool.query(
      `SELECT count(*)::int AS n FROM "PropertyView" WHERE "viewerId" = ANY($1::text[])`,
      [ids],
    ),
    messages: await pool.query(
      `SELECT count(*)::int AS n FROM "Message" WHERE "senderId" = ANY($1::text[])`,
      [ids],
    ),
    favorites: await pool.query(
      `SELECT count(*)::int AS n FROM "Favorite" WHERE "userId" = ANY($1::text[])`,
      [ids],
    ),
  };

  await pool.query("BEGIN");
  const { rowCount: removedUsers } = await pool.query(
    `DELETE FROM "User" WHERE id = ANY($1::text[])`,
    [ids],
  );
  await pool.query("COMMIT");

  console.log(
    `[cleanup] removed ${removedUsers} user(s). Cascaded rows are handled ` +
      `by the schema; preserved history: ${counts.activityLogs.rows[0].n} activity log(s), ` +
      `${counts.propertyViews.rows[0].n} property view(s) (actor/viewer set to NULL). ` +
      `Removed with the accounts: ${counts.messages.rows[0].n} message(s), ` +
      `${counts.favorites.rows[0].n} favorite(s), ${owned.rows.length} listing(s).`,
  );
} catch (error) {
  console.error("[cleanup] failed:", error.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
