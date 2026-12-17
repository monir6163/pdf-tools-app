import { PDFDocument } from 'pdf-lib';

import { JobError, throwIfAborted, yieldToUi } from '@/core/jobs/types';

import { computePageLayout, sniffImageFormat } from './layout';
import type { EngineHooks, EngineImage, EngineSource, ImagePageOptions, PdfEngine, PdfInfo } from './types';

async function loadPdf(bytes: Uint8Array, name = ''): Promise<PDFDocument> {
  if (bytes.byteLength === 0) throw new JobError('emptyFile', undefined, name);
  let doc: PDFDocument;
  try {
    doc = await PDFDocument.load(bytes, { ignoreEncryption: true, updateMetadata: false });
  } catch (e) {
    throw new JobError('corrupt', e instanceof Error ? e.message : String(e), name);
  }
  if (doc.isEncrypted) throw new JobError('encrypted', undefined, name);
  return doc;
}

async function save(doc: PDFDocument): Promise<Uint8Array> {
  doc.setProducer('PDF Tools');
  doc.setCreator('PDF Tools');
  // Object streams keep output small; pdf-lib writes synchronously after this.
  return doc.save({ useObjectStreams: true });
}

export const pdfLibEngine: PdfEngine = {
  name: 'pdf-lib',

  async info(bytes: Uint8Array): Promise<PdfInfo> {
    try {
      const doc = await loadPdf(bytes);
      return { pageCount: doc.getPageCount(), encrypted: false };
    } catch (e) {
      if (e instanceof JobError && e.code === 'encrypted') return { pageCount: 0, encrypted: true };
      throw e;
    }
  },

  async imagesToPdf(images: EngineImage[], opts: ImagePageOptions, { onProgress, signal }: EngineHooks) {
    const doc = await PDFDocument.create();
    for (let i = 0; i < images.length; i++) {
      throwIfAborted(signal);
      const img = images[i];
      const bytes = await img.load();
      const format = sniffImageFormat(bytes);
      if (format === 'unknown') throw new JobError('unsupportedImage');
      let embedded;
      try {
        embedded = format === 'png' ? await doc.embedPng(bytes) : await doc.embedJpg(bytes);
      } catch (e) {
        throw new JobError('unsupportedImage', e instanceof Error ? e.message : String(e));
      }
      const layout = computePageLayout(
        embedded.width,
        embedded.height,
        opts.pageSize,
        opts.orientation,
        opts.margin,
      );
      const page = doc.addPage([layout.pageWidth, layout.pageHeight]);
      page.drawImage(embedded, {
        x: layout.x,
        y: layout.y,
        width: layout.width,
        height: layout.height,
      });
      onProgress(((i + 1) / images.length) * 0.9);
      await yieldToUi();
    }
    throwIfAborted(signal);
    const out = await save(doc);
    onProgress(1);
    return out;
  },

  async merge(sources: EngineSource[], { onProgress, signal }: EngineHooks) {
    const out = await PDFDocument.create();
    for (let i = 0; i < sources.length; i++) {
      throwIfAborted(signal);
      const src = sources[i];
      const doc = await loadPdf(await src.load(), src.name);
      const indices = src.pages ?? doc.getPageIndices();
      const copied = await out.copyPages(doc, indices);
      for (const p of copied) out.addPage(p);
      onProgress(((i + 1) / sources.length) * 0.9);
      await yieldToUi();
    }
    throwIfAborted(signal);
    const bytes = await save(out);
    onProgress(1);
    return bytes;
  },

  async extract(bytes, groups, { onProgress, signal }, onPart) {
    const src = await loadPdf(bytes);
    const count = src.getPageCount();
    for (let g = 0; g < groups.length; g++) {
      throwIfAborted(signal);
      const indices = groups[g];
      if (indices.some((i) => i < 0 || i >= count)) throw new JobError('invalidRange');
      const part = await PDFDocument.create();
      const copied = await part.copyPages(src, indices);
      for (const p of copied) part.addPage(p);
      await onPart(g, await save(part));
      onProgress((g + 1) / groups.length);
      await yieldToUi();
    }
  },
};
