type FilePrincipal = {
  id: string;
  role: string;
} | null;

/**
 * Published property models are public media. Unpublished or unlinked
 * model assets require an owner-bound signed URL or an owner/admin session.
 */
export function canReadModelFile(input: {
  ownerId: string;
  published: boolean;
  signedOwnerId: string | null;
  user: FilePrincipal;
}): boolean {
  if (input.published) return true;
  if (input.signedOwnerId === input.ownerId) return true;
  return Boolean(
    input.user &&
    (input.user.id === input.ownerId || input.user.role === "ADMIN"),
  );
}
