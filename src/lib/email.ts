type TransactionalEmail = {
  to: string;
  subject: string;
  text: string;
  html: string;
};

/**
 * Sends transactional mail through Resend's HTTPS API.
 * No provider secret is ever sent to the browser or written to logs.
 */
export async function sendTransactionalEmail(message: TransactionalEmail): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.MAIL_FROM;
  if (!apiKey || !from) throw new Error("RESEND_API_KEY and MAIL_FROM are required.");

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ from, to: message.to, subject: message.subject, text: message.text, html: message.html }),
    signal: AbortSignal.timeout(10_000),
  });

  if (!response.ok) {
    throw new Error(`Transactional mail provider returned HTTP ${response.status}.`);
  }
}
