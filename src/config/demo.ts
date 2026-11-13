/**
 * Demo (seed) identities.
 *
 * The seed script creates a showcase dataset: five named agents, a
 * handful of generic users and the three canonical `@example.com`
 * accounts (admin / agent / user) that share one password. That data
 * makes the site feel alive, but it is not a real listing — so every
 * listing owned by one of these identities is labelled «نمونه» in the
 * UI (LEGAL-01/02).
 *
 * The check is deliberately a closed list rather than a pattern: a real
 * agent must never be mistaken for a sample.
 */

export const DEMO_AGENT_EMAILS = [
  "sara@malekano.ir",
  "ali@malekano.ir",
  "maryam@malekano.ir",
  "hossein@malekano.ir",
  "zahra@malekano.ir",
] as const;

/** The shared-login accounts from `prisma/seed.ts` (SEC-01). */
export const DEMO_SHARED_ACCOUNT_EMAILS = [
  "admin@example.com",
  "agent@example.com",
  "user@example.com",
] as const;

const DEMO_EMAILS = new Set<string>([
  ...DEMO_AGENT_EMAILS,
  ...DEMO_SHARED_ACCOUNT_EMAILS,
]);

/** True when the e-mail belongs to a seeded (demo) identity. */
export function isDemoAccount(email: string | null | undefined): boolean {
  if (!email) return false;
  return DEMO_EMAILS.has(email.trim().toLowerCase());
}
