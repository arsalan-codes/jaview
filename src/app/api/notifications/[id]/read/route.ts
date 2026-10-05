import { apiHandler, jsonOk } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

/** Mark a single notification as read. */
export const PATCH = apiHandler(
  async (
    _request: Request,
    ctx: { params: Promise<{ id: string }> },
  ) => {
    const { id } = await ctx.params;
    const user = await requireUser();

    const notification = await prisma.notification.findFirst({
      where: { id, userId: user.id },
      select: { id: true },
    });
    if (!notification) {
      return Response.json({ error: { code: "NOT_FOUND", message: "نوتیفیکیشن پیدا نشد." } }, { status: 404 });
    }

    await prisma.notification.update({
      where: { id },
      data: { readAt: new Date() },
    });

    return jsonOk({ success: true });
  },
);
