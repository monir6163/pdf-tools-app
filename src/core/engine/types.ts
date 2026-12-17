import type { Margin, Orientation, PageSize } from './layout';

/**
 * Swappable PDF engine. The JS implementation (pdf-lib) covers typical files;
 * a native implementation (PDFKit / PdfBox) can be plugged in later for very
 * large files without changing services or UI.
 */

export interface EngineImage {
  /** Lazily loads encoded JPEG/PNG bytes so only one image is in memory at a time. */
  load: () => Promise<Uint8Array>;
}

export interface ImagePageOptions {
  pageSize: PageSize;
  orientation: Orientation;
  margin: Margin;
}

export interface EngineSource {
  load: () => Promise<Uint8Array>;
  name: string;
  /** 0-based page indices to take; undefined = all pages */
  pages?: number[];
}

export interface EngineHooks {
  onProgress: (fraction: number) => void;
  signal: AbortSignal;
}

export interface PdfInfo {
  pageCount: number;
  encrypted: boolean;
}

export interface PdfEngine {
  readonly name: string;
  info(bytes: Uint8Array): Promise<PdfInfo>;
  imagesToPdf(images: EngineImage[], opts: ImagePageOptions, hooks: EngineHooks): Promise<Uint8Array>;
  merge(sources: EngineSource[], hooks: EngineHooks): Promise<Uint8Array>;
  /** Produces one PDF per group of 0-based page indices. */
  extract(
    bytes: Uint8Array,
    groups: number[][],
    hooks: EngineHooks,
    onPart: (index: number, pdf: Uint8Array) => Promise<void>,
  ): Promise<void>;
}
