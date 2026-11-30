import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

/**
 * Server-Sent Events stream of the user's notification count.
 * The bell falls back to 60s polling if EventSource is
 * unavailable (e.g. some proxies).
 */
export async function GET(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return new Response("Unauthorized", { status: 401 });
  }

  const encoder = new TextEncoder();
  let interval: ReturnType<typeof setInterval> | undefined;
  let heartbeat: ReturnType<typeof setInterval> | undefined;
  let closed = false;
  let sending = false;

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const send = async () => {
        if (closed || sending) return;
        sending = true;
        try {
          const unreadCount = await prisma.notification.count({
            where: { userId: user.id, readAt: null },
          });
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify({ unreadCount })}\n\n`),
          );
        } catch {
          // DB hiccup or disconnected stream — retry on the next interval.
        } finally {
          sending = false;
        }
      };

      const ping = () => {
        if (closed) return;
        try {
          // SSE comments keep proxies alive without another database query.
          controller.enqueue(encoder.encode(": keep-alive\n\n"));
        } catch {
          closed = true;
        }
      };

      void send();
      interval = setInterval(send, 30_000);
      heartbeat = setInterval(ping, 15_000);
    },
    cancel() {
      closed = true;
      if (interval) clearInterval(interval);
      if (heartbeat) clearInterval(heartbeat);
    },
  });

  // Abort wiring (client disconnected mid-stream).
  request.signal.addEventListener("abort", () => {
    closed = true;
    if (interval) clearInterval(interval);
    if (heartbeat) clearInterval(heartbeat);
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
