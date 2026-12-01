import { EventEmitter } from "node:events";

import { Client } from "pg";

const CHANNEL = "jaview_notifications";
const MAX_PAYLOAD_LENGTH = 512;
const MAX_RETRY_DELAY_MS = 30_000;

type NotificationSignal = { userId: string };
type PubSubState = {
  emitter: EventEmitter;
  client: Client | null;
  connecting: Promise<void> | null;
  retryTimer: ReturnType<typeof setTimeout> | null;
  retryDelayMs: number;
};

type GlobalWithNotificationPubSub = typeof globalThis & {
  __javiewNotificationPubSub?: PubSubState;
};

function state(): PubSubState {
  const root = globalThis as GlobalWithNotificationPubSub;
  root.__javiewNotificationPubSub ??= {
    emitter: new EventEmitter(),
    client: null,
    connecting: null,
    retryTimer: null,
    retryDelayMs: 1_000,
  };
  return root.__javiewNotificationPubSub;
}

/**
 * Use a dedicated, direct PostgreSQL connection for LISTEN. Transaction
 * poolers do not preserve session state and therefore cannot carry LISTEN.
 * The regular pooled DATABASE_URL is intentionally not used as a fallback.
 */
function notificationDatabaseUrl(): string | null {
  const value =
    process.env.NOTIFICATION_PUBSUB_DATABASE_URL?.trim() ||
    process.env.DIRECT_URL?.trim();
  return value || null;
}

/** Validate the tiny, user-scoped payload sent by the database trigger. */
export function parseNotificationSignal(
  payload: unknown,
): NotificationSignal | null {
  if (
    typeof payload !== "string" ||
    payload.length === 0 ||
    payload.length > MAX_PAYLOAD_LENGTH
  ) {
    return null;
  }

  try {
    const value: unknown = JSON.parse(payload);
    if (
      typeof value !== "object" ||
      value === null ||
      Array.isArray(value) ||
      !("userId" in value) ||
      typeof value.userId !== "string" ||
      value.userId.length === 0 ||
      value.userId.length > 128
    ) {
      return null;
    }
    return { userId: value.userId };
  } catch {
    return null;
  }
}

/** Pure helper kept separate so user isolation can be regression-tested. */
export function notificationSignalTargetsUser(
  payload: unknown,
  userId: string,
): boolean {
  return parseNotificationSignal(payload)?.userId === userId;
}

function scheduleReconnect(): void {
  const current = state();
  if (!notificationDatabaseUrl() || current.retryTimer) return;

  const delay = current.retryDelayMs;
  current.retryDelayMs = Math.min(current.retryDelayMs * 2, MAX_RETRY_DELAY_MS);
  current.retryTimer = setTimeout(() => {
    current.retryTimer = null;
    void ensureConnection()?.catch(() => undefined);
  }, delay);
  current.retryTimer.unref?.();
}

function ensureConnection(): Promise<void> | null {
  const current = state();
  const connectionString = notificationDatabaseUrl();
  if (!connectionString || current.client) return null;
  if (current.connecting) return current.connecting;

  const connection = (async () => {
    const client = new Client({
      connectionString,
      application_name: "jaview-notification-pubsub",
      connectionTimeoutMillis: 5_000,
      keepAlive: true,
    });

    client.on("notification", (message) => {
      if (message.channel === CHANNEL && message.payload) {
        current.emitter.emit("notification", message.payload);
      }
    });

    const handleDisconnect = () => {
      if (current.client !== client) return;
      current.client = null;
      scheduleReconnect();
    };
    client.on("error", handleDisconnect);
    client.on("end", handleDisconnect);

    try {
      await client.connect();
      await client.query(`LISTEN ${CHANNEL}`);
      current.client = client;
      current.retryDelayMs = 1_000;
    } catch (error) {
      await client.end().catch(() => undefined);
      throw error;
    }
  })();

  current.connecting = connection
    .catch((error: unknown) => {
      scheduleReconnect();
      throw error;
    })
    .finally(() => {
      current.connecting = null;
    });

  return current.connecting;
}

/**
 * Subscribe to notification changes for one user. A single PostgreSQL
 * connection is shared by all SSE clients in this Node.js process.
 * The caller must retain and invoke the returned unsubscribe function.
 */
export function subscribeToUserNotifications(
  userId: string,
  onChange: () => void,
): () => void {
  const current = state();
  const listener = (payload: unknown) => {
    if (notificationSignalTargetsUser(payload, userId)) onChange();
  };

  current.emitter.on("notification", listener);
  void ensureConnection()?.catch(() => undefined);

  return () => {
    current.emitter.off("notification", listener);
  };
}

/** Whether event-driven delivery is configured; callers still keep a poll fallback. */
export function isNotificationPubSubConfigured(): boolean {
  return notificationDatabaseUrl() !== null;
}
