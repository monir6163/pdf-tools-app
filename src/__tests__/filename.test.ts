import { defaultBaseName, sanitizeFileName, uniqueFileName } from '@/lib/filename';

describe('filename utilities', () => {
  it('formats default base name as PDF_YYYYMMDD_HHMM', () => {
    const d = new Date(2026, 7, 28, 9, 5);
    expect(defaultBaseName('PDF', d)).toBe('PDF_20260828_0905');
  });

  it('sanitizes invalid characters and ensures extension', () => {
    expect(sanitizeFileName('my/report:v1?.pdf', 'pdf')).toBe('my_report_v1_.pdf');
    expect(sanitizeFileName('notes', '.PDF')).toBe('notes.pdf');
    expect(sanitizeFileName('   ', 'pdf')).toMatch(/^PDF_\d{8}_\d{4}\.pdf$/);
  });

  it('generates unique names case-insensitively', () => {
    expect(uniqueFileName('doc.pdf', ['DOC.pdf', 'doc (2).pdf'])).toBe('doc (3).pdf');
    expect(uniqueFileName('new.pdf', ['other.pdf'])).toBe('new.pdf');
  });
});
