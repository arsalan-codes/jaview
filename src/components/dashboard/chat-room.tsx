"use client";

import * as React from "react";
import { SendHorizontal, Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Avatar } from "@/components/ui/avatar";
import { formatRelativeTime } from "@/lib/format";
import { cn } from "@/lib/utils";

type ChatMessage = {
  id: string;
  body: string;
  createdAt: string | Date;
  senderId: string;
  sender: { id: string; name: string; avatarUrl: string | null };
};

/**
 * Chat room — polls the thread and sends messages (spec §13).
 */
export function ChatRoom({
  conversationId,
  currentUserId,
  initialMessages,
}: {
  conversationId: string;
  currentUserId: string;
  initialMessages: ChatMessage[];
}) {
  const [messages, setMessages] = React.useState<ChatMessage[]>(
    initialMessages,
  );
  const [text, setText] = React.useState("");
  const [pending, setPending] = React.useState(false);
  const scrollRef = React.useRef<HTMLDivElement>(null);

  // Poll the thread for new messages.
  React.useEffect(() => {
    const interval = setInterval(async () => {
      try {
        const res = await fetch(`/api/conversations/${conversationId}/messages`, {
          cache: "no-store",
        });
        if (!res.ok) return;
        const payload = await res.json();
        const next: ChatMessage[] = payload.data?.messages ?? [];
        setMessages((prev) =>
          next.length !== prev.length ||
          next[next.length - 1]?.id !== prev[prev.length - 1]?.id
            ? next
            : prev,
        );
      } catch {
        // Transient — try again next tick.
      }
    }, 4000);
    return () => clearInterval(interval);
  }, [conversationId]);

  React.useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [messages.length]);

  async function send() {
    const body = text.trim();
    if (!body || pending) return;
    setPending(true);
    try {
      const res = await fetch(`/api/conversations/${conversationId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body }),
      });
      const payload = await res.json();
      if (!res.ok) return;
      const message: ChatMessage = payload.data?.message;
      if (message) setMessages((prev) => [...prev, message]);
      setText("");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex h-[70vh] flex-col rounded-card border border-border-soft bg-surface shadow-card">
      <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto p-4">
        {messages.length === 0 ? (
          <p className="mt-16 text-center text-sm text-muted">
            اولین پیام را برای شروع گفت‌وگو بفرستید.
          </p>
        ) : (
          messages.map((message) => {
            const mine = message.senderId === currentUserId;
            return (
              <div
                key={message.id}
                className={cn("flex gap-2", mine && "flex-row-reverse")}
              >
                <Avatar
                  src={message.sender.avatarUrl}
                  fallback={message.sender.name.slice(0, 1)}
                  className="size-8 text-xs"
                />
                <div
                  className={cn(
                    "max-w-[75%] rounded-2xl px-4 py-2.5 text-sm leading-7",
                    mine
                      ? "rounded-tl-sm bg-accent-600 text-white"
                      : "rounded-tr-sm bg-primary-container text-foreground",
                  )}
                >
                  <p>{message.body}</p>
                  <p
                    className={cn(
                      "mt-1 text-[10px]",
                      mine ? "text-white/70" : "text-muted",
                    )}
                  >
                    {formatRelativeTime(message.createdAt)}
                  </p>
                </div>
              </div>
            );
          })
        )}
      </div>

      <div className="flex items-center gap-2 border-t border-border-soft p-3">
        <input
          value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              void send();
            }
          }}
          placeholder="پیام خود را بنویسید..."
          className="h-11 flex-1 rounded-input border border-border-soft bg-surface px-4 text-sm text-foreground transition-[color,border-color,box-shadow] duration-[var(--motion-duration-fast)] placeholder:text-muted/70 hover:border-outline focus-visible:border-secondary focus-visible:outline-2 focus-visible:outline-secondary focus-visible:outline-offset-1"
          aria-label="متن پیام"
        />
        <Button onClick={() => void send()} disabled={pending || !text.trim()}>
          {pending ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <SendHorizontal className="size-4" aria-hidden="true" />
          )}
          ارسال
        </Button>
      </div>
    </div>
  );
}
