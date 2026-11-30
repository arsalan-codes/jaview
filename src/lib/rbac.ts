import type { Role, UserStatus } from "@/generated/prisma/enums";

/**
 * Role-based access control.
 *
 * The UI may hide controls, but every authorization decision is enforced
 * server-side through this module (see services/ and api routes).
 */

export type AuthUser = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: Role;
  status: UserStatus;
  avatarUrl: string | null;
  /** Present only for AGENT role (id of the AgentProfile row). */
  agentProfileId: string | null;
};

type MinimalUser = {
  id: string;
  role: Role;
  status: UserStatus;
};

export const isActiveUser = (user?: MinimalUser | null) => user?.status === "ACTIVE";

export const isAdmin = (user?: MinimalUser | null) =>
  user?.role === "ADMIN" && isActiveUser(user);

/** Property ownership: owner, assigned agent, or admin only (spec §63). */
export function canManageProperty(
  user: MinimalUser | null,
  property: {
    createdById: string;
    agent?: { userId: string | null } | null;
  },
): boolean {
  if (!user || !isActiveUser(user)) return false;
  if (isAdmin(user)) return true;
  if (property.createdById === user.id) return true;
  if (user.role === "AGENT" && property.agent?.userId && property.agent.userId === user.id) return true;
  return false;
}

/** Who is allowed to create listings at all. */
export function canCreateProperty(user: MinimalUser | null): boolean {
  if (!user || !isActiveUser(user)) return false;
  return user.role === "ADMIN" || user.role === "AGENT" || user.role === "USER";
}
