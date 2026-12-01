export type StorageByteRange = { start: number; end: number };

const MAX_BYTE_RANGES = 4;

/**
 * Parse a single or multipart RFC 9110 byte-range value against a known
 * object size. Unsatisfiable members are ignored when another requested
 * range is satisfiable; overlapping/adjacent ranges are coalesced.
 *
 * More than four requested ranges are rejected to bound per-request
 * storage reads and multipart framing overhead.
 */
export function parseByteRangesHeader(
  header: string,
  size: number,
): StorageByteRange[] | null {
  if (!Number.isSafeInteger(size) || size <= 0) return null;

  const unit = /^bytes\s*=\s*(.+)$/i.exec(header.trim());
  if (!unit) return null;

  const specifications = unit[1].split(",");
  if (
    specifications.length === 0 ||
    specifications.length > MAX_BYTE_RANGES
  ) {
    return null;
  }

  const ranges: StorageByteRange[] = [];
  for (const specification of specifications) {
    const match = /^(\d*)\s*-\s*(\d*)$/.exec(specification.trim());
    if (!match || (!match[1] && !match[2])) return null;

    if (!match[1]) {
      const suffixLength = Number(match[2]);
      if (!Number.isSafeInteger(suffixLength) || suffixLength <= 0) return null;
      ranges.push({
        start: Math.max(0, size - suffixLength),
        end: size - 1,
      });
      continue;
    }

    const start = Number(match[1]);
    const requestedEnd = match[2] ? Number(match[2]) : size - 1;
    if (
      !Number.isSafeInteger(start) ||
      !Number.isSafeInteger(requestedEnd) ||
      start < 0 ||
      requestedEnd < 0
    ) {
      return null;
    }

    // RFC 9110 permits a server to ignore an unsatisfiable range member.
    if (start >= size || requestedEnd < start) continue;
    ranges.push({ start, end: Math.min(requestedEnd, size - 1) });
  }

  if (ranges.length === 0) return null;

  ranges.sort((left, right) => left.start - right.start || left.end - right.end);
  const merged: StorageByteRange[] = [];
  for (const range of ranges) {
    const previous = merged[merged.length - 1];
    if (previous && range.start <= previous.end + 1) {
      previous.end = Math.max(previous.end, range.end);
    } else {
      merged.push({ ...range });
    }
  }

  return merged;
}

/** Backwards-compatible parser for call sites that require exactly one range. */
export function parseByteRangeHeader(
  header: string,
  size: number,
): StorageByteRange | null {
  if (header.includes(",")) return null;
  return parseByteRangesHeader(header, size)?.[0] ?? null;
}
