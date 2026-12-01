import { describe, expect, it } from "vitest";

import {
  notificationSignalTargetsUser,
  parseNotificationSignal,
} from "@/lib/notification-pubsub";

describe("notification Pub/Sub payload", () => {
  it("accepts a user-scoped notification signal", () => {
    expect(parseNotificationSignal('{"userId":"user_123"}')).toEqual({
      userId: "user_123",
    });
  });

  it("rejects malformed, oversized and non-object payloads", () => {
    expect(parseNotificationSignal("{")).toBeNull();
    expect(parseNotificationSignal("[]")).toBeNull();
    expect(parseNotificationSignal('{"userId":""}')).toBeNull();
    expect(parseNotificationSignal(JSON.stringify({ userId: "x".repeat(129) }))).toBeNull();
    expect(parseNotificationSignal("x".repeat(513))).toBeNull();
    expect(parseNotificationSignal(null)).toBeNull();
  });

  it("never routes one user's event to another user's stream", () => {
    const payload = '{"userId":"alice"}';
    expect(notificationSignalTargetsUser(payload, "alice")).toBe(true);
    expect(notificationSignalTargetsUser(payload, "bob")).toBe(false);
  });
});
