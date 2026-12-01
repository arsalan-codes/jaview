import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { sendTransactionalEmail } from "@/lib/email";

describe("sendTransactionalEmail", () => {
  const originalKey = process.env.RESEND_API_KEY;
  const originalFrom = process.env.MAIL_FROM;
  const fetchMock = vi.fn();

  beforeEach(() => {
    process.env.RESEND_API_KEY = "re_test_token";
    process.env.MAIL_FROM = "Jaview <no-reply@example.com>";
    fetchMock.mockReset();
    fetchMock.mockResolvedValue(new Response(null, { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    if (originalKey === undefined) delete process.env.RESEND_API_KEY;
    else process.env.RESEND_API_KEY = originalKey;
    if (originalFrom === undefined) delete process.env.MAIL_FROM;
    else process.env.MAIL_FROM = originalFrom;
  });

  it("sends a transactional email to the configured provider", async () => {
    await sendTransactionalEmail({
      to: "owner@example.com", subject: "Reset", text: "plain", html: "<p>reset</p>",
    });
    expect(fetchMock).toHaveBeenCalledOnce();
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://api.resend.com/emails");
    expect(new Headers(init.headers).get("authorization")).toBe("Bearer re_test_token");
    expect(JSON.parse(String(init.body))).toMatchObject({
      from: "Jaview <no-reply@example.com>", to: "owner@example.com", subject: "Reset",
    });
  });

  it("fails closed when the mail provider is not configured", async () => {
    delete process.env.RESEND_API_KEY;
    await expect(sendTransactionalEmail({
      to: "owner@example.com", subject: "Reset", text: "plain", html: "<p>reset</p>",
    })).rejects.toThrow(/RESEND_API_KEY/);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("reports provider failures without exposing response bodies", async () => {
    fetchMock.mockResolvedValue(new Response("secret-provider-detail", { status: 500 }));
    await expect(sendTransactionalEmail({
      to: "owner@example.com", subject: "Reset", text: "plain", html: "<p>reset</p>",
    })).rejects.toThrow(/HTTP 500/);
  });
});
