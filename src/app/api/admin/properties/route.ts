import { apiHandler, jsonOk, parseQuery } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { listPropertiesAdmin } from "@/services/admin.service";
import { z } from "zod";

export const GET = apiHandler(async (request: Request) => {
  const user = await requireRole("ADMIN");
  const query = parseQuery(
    request,
    z.object({
      search: z.string().max(120).optional(),
      status: z
        .enum(["DRAFT", "PENDING", "PUBLISHED", "REJECTED", "ARCHIVED", "SOLD", "RENTED"])
        .optional(),
      transactionType: z.enum(["SALE", "RENT", "MORTGAGE"]).optional(),
      propertyType: z
        .enum(["APARTMENT", "VILLA", "HOUSE", "OFFICE", "SHOP", "LAND", "COMMERCIAL"])
        .optional(),
      page: z.coerce.number().int().min(1).default(1),
      limit: z.coerce.number().int().min(1).max(100).default(20),
    }),
  );
  const result = await listPropertiesAdmin(user, query);
  return jsonOk(result);
});
