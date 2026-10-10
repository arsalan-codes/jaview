"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";

/**
 * Creates (or gets) a 1:1 conversation with the given agent
 * and forwards the user to the chat thread.
 */
export function StartConversation({
  targetUserId,
}: {
  targetUserId: string;
}) {
  const router = useRouter();

  React.useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const res = await fetch("/api/conversations", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ userId: targetUserId }),
        });
        const payload = await res.json();
        const id: string | undefined = payload.data?.conversation?.id;
        if (!cancelled && id) {
          router.replace(`/dashboard/messages/${id}`);
          return;
        }
      } catch {
        // fall through to list view
      }
      if (!cancelled) router.replace("/dashboard/messages");
    })();

    return () => {
      cancelled = true;
    };
  }, [router, targetUserId]);

  return (
    <p className="flex items-center gap-2 text-sm text-muted">
      <Loader2 className="size-4 animate-spin" aria-hidden="true" />
      در حال آماده‌سازی گفت‌وگو...
    </p>
  );
}
