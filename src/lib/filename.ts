const pad = (n: number) => String(n).padStart(2, '0');

/** Default output name: PDF_YYYYMMDD_HHMM (no extension). */
export function defaultBaseName(prefix = 'PDF', date: Date = new Date()): string {
  const y = date.getFullYear();
  const mo = pad(date.getMonth() + 1);
  const d = pad(date.getDate());
  const h = pad(date.getHours());
  const mi = pad(date.getMinutes());
  return `${prefix}_${y}${mo}${d}_${h}${mi}`;
}

// Characters that are invalid on common filesystems (Windows is the strictest).
const INVALID = /[\\/:*?"<>|\u0000-\u001f]/g;

/** Cleans a user-entered name and ensures the given extension. */
export function sanitizeFileName(name: string, ext: string): string {
  const dotExt = ext.startsWith('.') ? ext.toLowerCase() : `.${ext.toLowerCase()}`;
  let base = name.trim().replace(INVALID, '_').replace(/\s+/g, ' ');
  if (base.toLowerCase().endsWith(dotExt)) base = base.slice(0, -dotExt.length);
  base = base.replace(/^\.+/, '').replace(/[. ]+$/, '');
  if (!base) base = defaultBaseName();
  if (base.length > 120) base = base.slice(0, 120);
  return `${base}${dotExt}`;
}

/** Returns a name not present in `existing`, adding " (2)", " (3)"… if needed. */
export function uniqueFileName(fileName: string, existing: Iterable<string>): string {
  const taken = new Set([...existing].map((n) => n.toLowerCase()));
  if (!taken.has(fileName.toLowerCase())) return fileName;
  const dot = fileName.lastIndexOf('.');
  const base = dot > 0 ? fileName.slice(0, dot) : fileName;
  const ext = dot > 0 ? fileName.slice(dot) : '';
  for (let i = 2; ; i++) {
    const candidate = `${base} (${i})${ext}`;
    if (!taken.has(candidate.toLowerCase())) return candidate;
  }
}
