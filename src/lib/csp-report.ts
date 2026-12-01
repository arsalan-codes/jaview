export type CspViolationReport = {
  documentUri?: string;
  directive?: string;
  blockedUri?: string;
};

const MAX_REPORTS = 20;
const MAX_FIELD_LENGTH = 300;

function record(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;
}

function safeText(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const normalized = value.trim();
  return normalized ? normalized.slice(0, MAX_FIELD_LENGTH) : undefined;
}

/** Strip query/hash strings from document URLs so reports cannot log tokens or user data. */
function safeDocumentUri(value: unknown): string | undefined {
  const text = safeText(value);
  if (!text) return undefined;
  try {
    const url = new URL(text);
    if (url.protocol === "data:" || url.protocol === "blob:") return url.protocol;
    return `${url.origin}${url.pathname}`.slice(0, MAX_FIELD_LENGTH);
  } catch {
    return text;
  }
}

/** Avoid logging payloads embedded in data: and blob: URLs. */
function safeBlockedUri(value: unknown): string | undefined {
  const text = safeText(value);
  if (!text) return undefined;
  try {
    const url = new URL(text);
    if (url.protocol === "data:" || url.protocol === "blob:") return url.protocol;
    return url.origin === "null"
      ? url.protocol
      : `${url.origin}${url.pathname}`.slice(0, MAX_FIELD_LENGTH);
  } catch {
    return text;
  }
}

function normalizeEntry(entry: unknown): CspViolationReport | null {
  const outer = record(entry);
  if (!outer) return null;
  const legacy = record(outer["csp-report"]);
  const body = record(outer.body);
  const source = legacy ?? body ?? outer;

  const documentUri = safeDocumentUri(
    source["document-uri"] ?? source.documentURL ?? source.documentUri,
  );
  const directive = safeText(
    source["violated-directive"] ??
    source.effectiveDirective ??
    source.violatedDirective ??
    source["effective-directive"],
  );
  const blockedUri = safeBlockedUri(
    source["blocked-uri"] ?? source.blockedURL ?? source.blockedUri,
  );

  if (!documentUri && !directive && !blockedUri) return null;
  return { documentUri, directive, blockedUri };
}

/**
 * Supports:
 * - CSP Level 2 report-uri: { "csp-report": { ... } }
 * - older flat report objects
 * - Reporting API arrays: [{ type: "csp-violation", body: { ... } }]
 */
export function parseCspViolationReports(payload: unknown): CspViolationReport[] {
  const entries = Array.isArray(payload) ? payload.slice(0, MAX_REPORTS) : [payload];
  return entries
    .map(normalizeEntry)
    .filter((entry): entry is CspViolationReport => entry !== null)
    .slice(0, MAX_REPORTS);
}
