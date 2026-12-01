"use client";

import * as React from "react";
import { SendHorizontal, Loader2, ChevronUp } from "lucide-react";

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
  initialHasMore = false,
}: {
  conversationId: string;
  currentUserId: string;
  initialMessages: ChatMessage[];
  initialHasMore?: boolean;
}) {
  const [messages, setMessages] = React.useState<ChatMessage[]>(
    initialMessages,
  );
  const [text, setText] = React.useState("");
  const [pending, setPending] = React.useState(false);
  const [loadingOlder, setLoadingOlder] = React.useState(false);
  const [hasMore, setHasMore] = React.useState(initialHasMore);
  const scrollRef = React.useRef<HTMLDivElement>(null);
  const messagesRef = React.useRef(messages);
  const prependAnchorRef = React.useRef<{ height: number; top: number } | null>(null);
  const stickToBottomRef = React.useRef(true);
  const pollingRef = React.useRef(false);

  React.useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  // Poll only after the newest loaded message. This avoids replacing
  // older pages with a fresh 100-message window and prevents overlap.
  React.useEffect(() => {
    const interval = setInterval(async () => {
      if (pollingRef.current) return;
      const current = messagesRef.current;
      const latestId = current[current.length - 1]?.id;
      const url = latestId
        ? `/api/conversations/${conversationId}/messages?after=${encodeURIComponent(latestId)}&limit=100`
        : `/api/conversations/${conversationId}/messages?limit=100`;
      pollingRef.current = true;
      try {
        const res = await fetch(url, { cache: "no-store" });
        if (!res.ok) return;
        const payload = await res.json();
        const next: ChatMessage[] = payload.data?.messages ?? [];
        if (next.length) {
          setMessages((prev) => {
            const ids = new Set(prev.map((message) => message.id));
            return [...prev, ...next.filter((message) => !ids.has(message.id))];
          });
        }
      } catch {
        // Transient — try again next tick.
      } finally {
        pollingRef.current = false;
      }
    }, 4000);
    return () => clearInterval(interval);
  }, [conversationId]);

  // Keep the viewport pinned to the bottom only when the user was already
  // reading the latest messages. Prepending history preserves the scroll
  // anchor rather than jumping back to the bottom.
  React.useLayoutEffect(() => {
    const node = scrollRef.current;
    if (!node) return;
    const anchor = prependAnchorRef.current;
    if (anchor) {
      node.scrollTop = anchor.top + (node.scrollHeight - anchor.height);
      prependAnchorRef.current = null;
      return;
    }
    if (stickToBottomRef.current) {
      node.scrollTop = node.scrollHeight;
    }
  }, [messages.length]);

  async function loadOlder() {
    const oldestId = messagesRef.current[0]?.id;
    const node = scrollRef.current;
    if (!oldestId || !node || loadingOlder || !hasMore) return;
    setLoadingOlder(true);
    try {
      const url = `/api/conversations/${conversationId}/messages?before=${encodeURIComponent(oldestId)}&limit=100`;
      const res = await fetch(url, { cache: "no-store" });
      if (!res.ok) return;
      const payload = await res.json();
      const older: ChatMessage[] = payload.data?.messages ?? [];
      prependAnchorRef.current = { height: node.scrollHeight, top: node.scrollTop };
      setMessages((prev) => {
        const ids = new Set(prev.map((message) => message.id));
        return [...older.filter((message) => !ids.has(message.id)), ...prev];
      });
      setHasMore(Boolean(payload.data?.hasMore));
    } catch {
      // Preserve current history; the user can retry.
    } finally {
      setLoadingOlder(false);
    }
  }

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
      <div
        ref={scrollRef}
        onScroll={(event) => {
          const node = event.currentTarget;
          stickToBottomRef.current =
            node.scrollHeight - node.scrollTop - node.clientHeight < 120;
        }}
        className="flex-1 space-y-3 overflow-y-auto p-4"
      >
        {hasMore ? (
          <div className="flex justify-center pb-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={loadingOlder}
              onClick={() => void loadOlder()}
            >
              {loadingOlder ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <ChevronUp className="size-4" aria-hidden="true" />
              )}
              پیام‌های قدیمی‌تر
            </Button>
          </div>
        ) : null}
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
                      mine ? "text-white" : "text-muted",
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
          className="h-11 flex-1 rounded-input border border-border-soft bg-surface px-4 text-sm text-foreground transition-[color,border-color,box-shadow] duration-[var(--motion-duration-fast)] placeholder:text-muted hover:border-outline focus-visible:border-secondary focus-visible:outline-2 focus-visible:outline-secondary focus-visible:outline-offset-1"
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
