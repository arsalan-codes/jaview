export type StorageByteRange = { start: number; end: number };

/**
 * Parse a single RFC 9110 byte-range value against a known object size.
 * Multiple ranges are intentionally unsupported and return null (416).
 */
export function parseByteRangeHeader(
  header: string,
  size: number,
): StorageByteRange | null {
  if (!Number.isSafeInteger(size) || size <= 0) return null;
  const match = /^bytes=(\d*)-(\d*)$/i.exec(header.trim());
  if (!match || (!match[1] && !match[2])) return null;

  if (!match[1]) {
    const suffixLength = Number(match[2]);
    if (!Number.isSafeInteger(suffixLength) || suffixLength <= 0) return null;
    return {
      start: Math.max(0, size - suffixLength),
      end: size - 1,
    };
  }

  const start = Number(match[1]);
  const requestedEnd = match[2] ? Number(match[2]) : size - 1;
  if (
    !Number.isSafeInteger(start) ||
    !Number.isSafeInteger(requestedEnd) ||
    start < 0 ||
    requestedEnd < start ||
    start >= size
  ) return null;

  return { start, end: Math.min(requestedEnd, size - 1) };
}
