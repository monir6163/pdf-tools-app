import { pdfLibEngine } from './pdfLibEngine';
import type { PdfEngine } from './types';

/**
 * Engine selection point. When a native engine is added (for files over ~100 MB),
 * choose it here based on input size; services and UI stay unchanged.
 */
export function getEngine(_inputBytes = 0): PdfEngine {
  return pdfLibEngine;
}

export { pdfLibEngine };
export * from './types';
export * from './layout';
