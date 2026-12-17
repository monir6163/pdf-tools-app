/**
 * Page range parsing for Split / Merge page selection.
 * Input uses 1-based page numbers, e.g. "1-3, 7, 10-12".
 * Output is a sorted-as-entered, de-duplicated list of 0-based page indices.
 */

export type RangeErrorCode = 'empty' | 'malformed' | 'outOfBounds' | 'reversed';

export type RangeParseResult =
  | { ok: true; pages: number[] }
  | { ok: false; error: RangeErrorCode; token?: string };

const TOKEN = /^(\d+)(?:\s*-\s*(\d+))?$/;

export function parseRanges(input: string, pageCount: number): RangeParseResult {
  const trimmed = input.trim();
  if (!trimmed) return { ok: false, error: 'empty' };

  const seen = new Set<number>();
  const pages: number[] = [];

  for (const raw of trimmed.split(',')) {
    const token = raw.trim();
    if (!token) continue; // tolerate trailing commas
    const m = TOKEN.exec(token);
    if (!m) return { ok: false, error: 'malformed', token };

    const start = Number(m[1]);
    const end = m[2] !== undefined ? Number(m[2]) : start;
    if (start < 1 || end < 1 || start > pageCount || end > pageCount) {
      return { ok: false, error: 'outOfBounds', token };
    }
    if (end < start) return { ok: false, error: 'reversed', token };

    for (let p = start; p <= end; p++) {
      const idx = p - 1;
      if (!seen.has(idx)) {
        seen.add(idx);
        pages.push(idx);
      }
    }
  }

  if (pages.length === 0) return { ok: false, error: 'empty' };
  return { ok: true, pages };
}

/** Splits [0..pageCount) into consecutive chunks of `n` pages. */
export function chunkPages(pageCount: number, n: number): number[][] {
  if (!Number.isInteger(n) || n < 1) throw new Error('n must be a positive integer');
  const chunks: number[][] = [];
  for (let i = 0; i < pageCount; i += n) {
    const chunk: number[] = [];
    for (let j = i; j < Math.min(i + n, pageCount); j++) chunk.push(j);
    chunks.push(chunk);
  }
  return chunks;
}

/** Formats 0-based indices back to a compact 1-based range string. */
export function formatRanges(pages: number[]): string {
  const sorted = [...new Set(pages)].sort((a, b) => a - b);
  const parts: string[] = [];
  let i = 0;
  while (i < sorted.length) {
    let j = i;
    while (j + 1 < sorted.length && sorted[j + 1] === sorted[j] + 1) j++;
    parts.push(i === j ? `${sorted[i] + 1}` : `${sorted[i] + 1}-${sorted[j] + 1}`);
    i = j + 1;
  }
  return parts.join(', ');
}
