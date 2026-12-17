import { chunkPages, formatRanges, parseRanges } from '@/lib/rangeParser';

describe('rangeParser', () => {
  it('parses single pages, ranges, and deduplicates in order', () => {
    expect(parseRanges('1-3, 7, 10-12', 15)).toEqual({
      ok: true,
      pages: [0, 1, 2, 6, 9, 10, 11],
    });
    expect(parseRanges('2, 1-3', 5)).toEqual({
      ok: true,
      pages: [1, 0, 2],
    });
  });

  it('rejects empty, malformed, out-of-bounds, and reversed ranges', () => {
    expect(parseRanges('   ', 10)).toEqual({ ok: false, error: 'empty' });
    expect(parseRanges('1-3, abc', 10)).toEqual({ ok: false, error: 'malformed', token: 'abc' });
    expect(parseRanges('0-2', 10)).toEqual({ ok: false, error: 'outOfBounds', token: '0-2' });
    expect(parseRanges('1-11', 10)).toEqual({ ok: false, error: 'outOfBounds', token: '1-11' });
    expect(parseRanges('5-2', 10)).toEqual({ ok: false, error: 'reversed', token: '5-2' });
  });

  it('chunks pages and formats ranges back', () => {
    expect(chunkPages(5, 2)).toEqual([[0, 1], [2, 3], [4]]);
    expect(formatRanges([0, 1, 2, 6, 9, 10])).toBe('1-3, 7, 10-11');
  });
});
