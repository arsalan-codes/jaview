import { apiHandler, jsonOk, parseBody } from "@/lib/api";
import { enforceRateLimit } from "@/lib/rate-limit";
import { requireRole } from "@/lib/auth";
import { listCategoriesAdmin, upsertCategory } from "@/services/admin.service";
import { z } from "zod";

const categoryBody = z.object({
  slug: z.string().min(1).max(80),
  name: z.string().min(1).max(80),
  description: z.string().max(300).optional(),
  icon: z.string().max(40).optional(),
  href: z.string().max(300).optional(),
  color: z.string().max(20).optional(),
  sortOrder: z.number().int().min(0).optional(),
  isActive: z.boolean().optional(),
});

export const GET = apiHandler(async () => {
  const user = await requireRole("ADMIN");
  const categories = await listCategoriesAdmin(user);
  return jsonOk({ categories });
});

export const POST = apiHandler(async (request: Request) => {
  const user = await requireRole("ADMIN");
  await enforceRateLimit(`admin:${user.id}:category-write`, 20, 60_000);
  const input = await parseBody(request, categoryBody);
  const category = await upsertCategory(user, input);
  return jsonOk({ category });
});
