import {
  PDFCheckBox,
  PDFDocument,
  PDFDropdown,
  PDFTextField,
  StandardFonts,
  rgb,
} from 'pdf-lib';

import { JobError, throwIfAborted, yieldToUi } from '../jobs/types';
import { sniffImageFormat } from './layout';

async function loadEditable(bytes: Uint8Array, lenient = false): Promise<PDFDocument> {
  if (bytes.byteLength === 0) throw new JobError('emptyFile');
  let doc: PDFDocument;
  try {
    doc = await PDFDocument.load(bytes, {
      ignoreEncryption: true,
      updateMetadata: false,
      throwOnInvalidObject: !lenient,
    });
  } catch (e) {
    throw new JobError('corrupt', e instanceof Error ? e.message : String(e));
  }
  if (doc.isEncrypted) throw new JobError('encrypted');
  return doc;
}

/** 1. Crop PDF: trims margins by percentage (0–40%) on every page. */
export interface CropMarginsPct {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

export async function cropPdfBytes(
  bytes: Uint8Array,
  margins: CropMarginsPct,
  onProgress: (f: number) => void,
  signal: AbortSignal,
): Promise<{ pdf: Uint8Array; pageCount: number }> {
  const doc = await loadEditable(bytes);
  const pages = doc.getPages();
  const clamp = (v: number) => Math.max(0, Math.min(40, v)) / 100;
  const top = clamp(margins.top);
  const bottom = clamp(margins.bottom);
  const left = clamp(margins.left);
  const right = clamp(margins.right);

  for (let i = 0; i < pages.length; i++) {
    throwIfAborted(signal);
    const page = pages[i];
    const { width, height } = page.getSize();
    const x = width * left;
    const y = height * bottom;
    const w = Math.max(20, width * (1 - left - right));
    const h = Math.max(20, height * (1 - top - bottom));
    page.setCropBox(x, y, w, h);
    onProgress(((i + 1) / Math.max(1, pages.length)) * 0.9);
    await yieldToUi();
  }

  throwIfAborted(signal);
  const pdf = await doc.save({ useObjectStreams: true });
  onProgress(1);
  return { pdf, pageCount: pages.length };
}

/** 2. Repair PDF: leniently parses and rebuilds pages into a fresh PDF structure. */
export async function repairPdfBytes(
  bytes: Uint8Array,
  onProgress: (f: number) => void,
  signal: AbortSignal,
): Promise<{ pdf: Uint8Array; pageCount: number }> {
  const src = await loadEditable(bytes, true);
  throwIfAborted(signal);
  const out = await PDFDocument.create();
  const copied = await out.copyPages(src, src.getPageIndices());
  for (let i = 0; i < copied.length; i++) {
    throwIfAborted(signal);
    out.addPage(copied[i]);
    onProgress(((i + 1) / Math.max(1, copied.length)) * 0.9);
    await yieldToUi();
  }
  out.setProducer('PDF Tools');
  out.setCreator('PDF Tools');
  const pdf = await out.save({ useObjectStreams: true });
  onProgress(1);
  return { pdf, pageCount: copied.length };
}

/** 3. Sign PDF: places a typed or image signature onto a target page (0 = last page). */
export type SignPosition = 'bottom-right' | 'bottom-left' | 'bottom-center';

export interface SignParams {
  /** 1-based page number, or 0 for last page */
  page: number;
  position: SignPosition;
  text?: string;
  imageBytes?: Uint8Array;
}

export async function signPdfBytes(
  bytes: Uint8Array,
  params: SignParams,
  onProgress: (f: number) => void,
  signal: AbortSignal,
): Promise<{ pdf: Uint8Array; pageCount: number }> {
  const doc = await loadEditable(bytes);
  const pages = doc.getPages();
  if (pages.length === 0) throw new JobError('emptyFile');
  throwIfAborted(signal);

  const idx = params.page === 0 ? pages.length - 1 : Math.max(0, Math.min(pages.length - 1, params.page - 1));
  const page = pages[idx];
  const { width } = page.getSize();
  const y = 36;

  if (params.imageBytes && params.imageBytes.byteLength > 0) {
    const fmt = sniffImageFormat(params.imageBytes);
    if (fmt === 'unknown') throw new JobError('unsupportedImage');
    const img = fmt === 'png' ? await doc.embedPng(params.imageBytes) : await doc.embedJpg(params.imageBytes);
    const maxW = 160;
    const maxH = 64;
    const scale = Math.min(maxW / img.width, maxH / img.height, 1);
    const w = img.width * scale;
    const h = img.height * scale;
    const x =
      params.position === 'bottom-left'
        ? 36
        : params.position === 'bottom-center'
          ? (width - w) / 2
          : width - w - 36;
    page.drawImage(img, { x, y, width: w, height: h });
  } else if (params.text?.trim()) {
    const safe = params.text.trim().replace(/[^\x20-\x7E\xA0-\xFF]/g, '?');
    const font = await doc.embedFont(StandardFonts.TimesRomanItalic);
    const size = 22;
    const textW = font.widthOfTextAtSize(safe, size);
    const x =
      params.position === 'bottom-left'
        ? 36
        : params.position === 'bottom-center'
          ? (width - textW) / 2
          : Math.max(36, width - textW - 36);
    page.drawText(safe, { x, y: y + 8, size, font, color: rgb(0.05, 0.12, 0.45) });
    page.drawLine({
      start: { x, y: y + 2 },
      end: { x: x + textW, y: y + 2 },
      thickness: 0.8,
      color: rgb(0.3, 0.3, 0.35),
    });
  } else {
    throw new JobError('invalidRange');
  }

  onProgress(0.85);
  throwIfAborted(signal);
  const pdf = await doc.save({ useObjectStreams: true });
  onProgress(1);
  return { pdf, pageCount: pages.length };
}

/** 4. Redact PDF: draws a solid black redaction bar over a chosen band of a page. */
export interface RedactParams {
  /** 1-based page number, or 0 for all pages */
  page: number;
  /** Top offset as % of page height (0–90) */
  topPct: number;
  /** Height of blackout bar as % of page height (5–50) */
  heightPct: number;
}

export async function redactPdfBytes(
  bytes: Uint8Array,
  params: RedactParams,
  onProgress: (f: number) => void,
  signal: AbortSignal,
): Promise<{ pdf: Uint8Array; pageCount: number }> {
  const doc = await loadEditable(bytes);
  const pages = doc.getPages();
  const topFrac = Math.max(0, Math.min(90, params.topPct)) / 100;
  const hFrac = Math.max(5, Math.min(50, params.heightPct)) / 100;

  for (let i = 0; i < pages.length; i++) {
    throwIfAborted(signal);
    if (params.page === 0 || params.page === i + 1) {
      const page = pages[i];
      const { width, height } = page.getSize();
      const rectH = height * hFrac;
      const y = Math.max(0, height * (1 - topFrac) - rectH);
      page.drawRectangle({
        x: 24,
        y,
        width: Math.max(20, width - 48),
        height: rectH,
        color: rgb(0, 0, 0),
      });
    }
    onProgress(((i + 1) / Math.max(1, pages.length)) * 0.9);
    await yieldToUi();
  }

  throwIfAborted(signal);
  const pdf = await doc.save({ useObjectStreams: true });
  onProgress(1);
  return { pdf, pageCount: pages.length };
}

/** 5. PDF Forms: inspect and fill AcroForm text, checkbox, and dropdown fields. */
export interface FormFieldInfo {
  name: string;
  type: 'text' | 'checkbox' | 'dropdown';
  value: string | boolean;
  options?: string[];
}

export async function inspectFormFields(bytes: Uint8Array): Promise<FormFieldInfo[]> {
  const doc = await loadEditable(bytes);
  const form = doc.getForm();
  const fields: FormFieldInfo[] = [];

  for (const field of form.getFields()) {
    const name = field.getName();
    if (field instanceof PDFTextField) {
      fields.push({ name, type: 'text', value: field.getText() ?? '' });
    } else if (field instanceof PDFCheckBox) {
      fields.push({ name, type: 'checkbox', value: field.isChecked() });
    } else if (field instanceof PDFDropdown) {
      fields.push({
        name,
        type: 'dropdown',
        value: field.getSelected()[0] ?? '',
        options: field.getOptions(),
      });
    }
  }
  return fields;
}

export async function fillFormBytes(
  bytes: Uint8Array,
  values: Record<string, string | boolean>,
  flatten: boolean,
  onProgress: (f: number) => void,
  signal: AbortSignal,
): Promise<{ pdf: Uint8Array; pageCount: number }> {
  const doc = await loadEditable(bytes);
  const form = doc.getForm();
  throwIfAborted(signal);

  for (const [name, val] of Object.entries(values)) {
    try {
      const field = form.getField(name);
      if (field instanceof PDFTextField && typeof val === 'string') {
        field.setText(val);
      } else if (field instanceof PDFCheckBox && typeof val === 'boolean') {
        if (val) field.check();
        else field.uncheck();
      } else if (field instanceof PDFDropdown && typeof val === 'string' && val) {
        field.select(val);
      }
    } catch {
      // skip fields that cannot be updated
    }
  }

  if (flatten) {
    try {
      form.flatten();
    } catch {
      // ignore flatten failures on unusual forms
    }
  }

  onProgress(0.85);
  const pdf = await doc.save({ useObjectStreams: true });
  onProgress(1);
  return { pdf, pageCount: doc.getPageCount() };
}

/** 6. Compare PDF: compares structural metadata & page geometry of two PDFs. */
export interface PdfCompareReport {
  aPages: number;
  bPages: number;
  aSize: number;
  bSize: number;
  aTitle: string;
  bTitle: string;
  aAuthor: string;
  bAuthor: string;
  dimensionDiffs: { page: number; a: string; b: string }[];
}

export async function comparePdfBytes(aBytes: Uint8Array, bBytes: Uint8Array): Promise<PdfCompareReport> {
  const [aDoc, bDoc] = await Promise.all([loadEditable(aBytes), loadEditable(bBytes)]);
  const aPages = aDoc.getPages();
  const bPages = bDoc.getPages();
  const max = Math.max(aPages.length, bPages.length);
  const dimensionDiffs: { page: number; a: string; b: string }[] = [];

  for (let i = 0; i < max; i++) {
    const ap = aPages[i];
    const bp = bPages[i];
    const aDim = ap ? `${Math.round(ap.getWidth())}×${Math.round(ap.getHeight())}` : '—';
    const bDim = bp ? `${Math.round(bp.getWidth())}×${Math.round(bp.getHeight())}` : '—';
    if (aDim !== bDim) dimensionDiffs.push({ page: i + 1, a: aDim, b: bDim });
  }

  return {
    aPages: aPages.length,
    bPages: bPages.length,
    aSize: aBytes.byteLength,
    bSize: bBytes.byteLength,
    aTitle: aDoc.getTitle() ?? '—',
    bTitle: bDoc.getTitle() ?? '—',
    aAuthor: aDoc.getAuthor() ?? '—',
    bAuthor: bDoc.getAuthor() ?? '—',
    dimensionDiffs,
  };
}
