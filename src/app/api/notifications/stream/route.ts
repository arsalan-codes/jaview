import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  isNotificationPubSubConfigured,
  subscribeToUserNotifications,
} from "@/lib/notification-pubsub";

/**
 * Server-Sent Events stream of the user's notification count.
 * PostgreSQL LISTEN/NOTIFY wakes the stream promptly when configured.
 * A slow reconciliation poll remains as a safety net; without a direct
 * listener connection the route retains its original 30s polling behavior.
 */
export async function GET(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return new Response("Unauthorized", { status: 401 });
  }

  const encoder = new TextEncoder();
  let interval: ReturnType<typeof setInterval> | undefined;
  let heartbeat: ReturnType<typeof setInterval> | undefined;
  let unsubscribe: (() => void) | undefined;
  let closed = false;

  const stop = () => {
    if (closed) return;
    closed = true;
    if (interval) clearInterval(interval);
    if (heartbeat) clearInterval(heartbeat);
    unsubscribe?.();
  };

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      let sending = false;
      const send = async () => {
        if (closed || sending) return;
        sending = true;
        try {
          const unreadCount = await prisma.notification.count({
            where: { userId: user.id, readAt: null },
          });
          if (!closed) {
            controller.enqueue(
              encoder.encode(`data: ${JSON.stringify({ unreadCount })}\n\n`),
            );
          }
        } catch {
          // A DB hiccup or disconnected stream is retried by the next event/poll.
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
          stop();
        }
      };

      unsubscribe = subscribeToUserNotifications(user.id, () => {
        void send();
      });
      void send();

      const pollInterval = isNotificationPubSubConfigured()
        ? 120_000
        : 30_000;
      interval = setInterval(() => void send(), pollInterval);
      heartbeat = setInterval(ping, 15_000);
    },
    cancel() {
      stop();
    },
  });

  // Abort wiring (client disconnected mid-stream).
  request.signal.addEventListener("abort", stop, { once: true });
  if (request.signal.aborted) stop();

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
