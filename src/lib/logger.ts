/**
 * Global logging abstraction.
 *
 * - Development: human-readable, level-prefixed lines.
 * - Production: single-line JSON (ready for ingestion by log drains).
 *
 * Never use `console.log` directly in app code — import this module instead.
 */

type Level = "debug" | "info" | "warn" | "error";

const LEVEL_WEIGHT: Record<Level, number> = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
};

function minLevel(): Level {
  const raw = (process.env.LOG_LEVEL ?? "").toLowerCase();
  if (raw === "debug" || raw === "info" || raw === "warn" || raw === "error") {
    return raw;
  }
  return process.env.NODE_ENV === "production" ? "info" : "debug";
}

function enabled(level: Level): boolean {
  return LEVEL_WEIGHT[level] >= LEVEL_WEIGHT[minLevel()];
}

function write(level: Level, message: string, meta?: Record<string, unknown>) {
  if (!enabled(level)) return;

  const timestamp = new Date().toISOString();

  if (process.env.NODE_ENV === "production") {
    const line = JSON.stringify({
      level,
      time: timestamp,
      message,
      ...(meta ? { meta } : {}),
    });
    if (level === "error") console.error(line);
    else if (level === "warn") console.warn(line);
    else console.log(line);
    return;
  }

  const prefix = `[${timestamp}] ${level.toUpperCase()}`;
  if (meta !== undefined) {
    console[level === "error" ? "error" : level === "warn" ? "warn" : "log"](
      `${prefix}: ${message}`,
      meta,
    );
  } else {
    console[level === "error" ? "error" : level === "warn" ? "warn" : "log"](
      `${prefix}: ${message}`,
    );
  }
}

export const logger = {
  debug: (message: string, meta?: Record<string, unknown>) =>
    write("debug", message, meta),
  info: (message: string, meta?: Record<string, unknown>) =>
    write("info", message, meta),
  warn: (message: string, meta?: Record<string, unknown>) =>
    write("warn", message, meta),
  error: (message: string, meta?: Record<string, unknown>) =>
    write("error", message, meta),
};
