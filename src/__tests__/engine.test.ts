import { PDFDocument } from 'pdf-lib';

import { computePageLayout, pdfLibEngine } from '@/core/engine';
import { checkMax, getLimits } from '@/core/limits';
import {
  comparePdfBytes,
  cropPdfBytes,
  fillFormBytes,
  inspectFormFields,
  redactPdfBytes,
  repairPdfBytes,
  signPdfBytes,
} from '@/core/engine/advancedPdf';
import { applyPdfEdits } from '@/core/engine/editPdf';

async function makePdf(pages: number): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  for (let i = 0; i < pages; i++) doc.addPage([200, 300]);
  return doc.save();
}

describe('limits & page layout', () => {
  it('enforces free vs pro limits', () => {
    expect(checkMax('free', 'mergeMaxFiles', 5)).toEqual({ ok: true });
    expect(checkMax('free', 'mergeMaxFiles', 6)).toEqual({
      ok: false,
      limit: 'mergeMaxFiles',
      max: 5,
    });
    expect(checkMax('pro', 'mergeMaxFiles', 50)).toEqual({ ok: true });
    expect(getLimits('free').imageToPdfMaxImages).toBe(30);
  });

  it('auto-orients landscape images on A4', () => {
    const layout = computePageLayout(2000, 1000, 'a4', 'auto', 'none');
    expect(layout.pageWidth).toBeGreaterThan(layout.pageHeight);
    expect(layout.x).toBeCloseTo(0);
  });
});

describe('pdfLibEngine merge & split', () => {
  it('merges three PDFs with exact combined page count', async () => {
    const [a, b, c] = await Promise.all([makePdf(2), makePdf(3), makePdf(1)]);
    const controller = new AbortController();
    const merged = await pdfLibEngine.merge(
      [
        { name: 'a.pdf', load: async () => a },
        { name: 'b.pdf', load: async () => b },
        { name: 'c.pdf', load: async () => c },
      ],
      { onProgress: () => {}, signal: controller.signal },
    );
    const info = await pdfLibEngine.info(merged);
    expect(info).toEqual({ pageCount: 6, encrypted: false });
  });

  it('extracts pages 1-3 and 7 from a 10-page PDF into a 4-page PDF', async () => {
    const src = await makePdf(10);
    const controller = new AbortController();
    const parts: Uint8Array[] = [];
    await pdfLibEngine.extract(
      src,
      [[0, 1, 2, 6]],
      { onProgress: () => {}, signal: controller.signal },
      async (_i, pdf) => {
        parts.push(pdf);
      },
    );
    expect(parts).toHaveLength(1);
    expect(await pdfLibEngine.info(parts[0])).toEqual({ pageCount: 4, encrypted: false });
  });

  it('edits a PDF: reorders, deletes, rotates, and adds watermark + page numbers + whiteout text', async () => {
    const src = await makePdf(4);
    const controller = new AbortController();
    const { pdf, pageCount } = await applyPdfEdits(
      src,
      {
        pages: [
          { index: 2, rotationDelta: 90 },
          { index: 0, rotationDelta: 180 },
        ],
        watermark: 'CONFIDENTIAL',
        pageNumbers: 'bottom-center',
        textOverlay: { page: 1, text: 'Updated Header', position: 'top', whiteout: true },
      },
      () => {},
      controller.signal,
    );
    expect(pageCount).toBe(2);
    const loaded = await PDFDocument.load(pdf);
    expect(loaded.getPageCount()).toBe(2);
    expect(loaded.getPage(0).getRotation().angle).toBe(90);
    expect(loaded.getPage(1).getRotation().angle).toBe(180);
  });

  it('crops, repairs, signs, redacts, compares, and fills forms', async () => {
    const src = await makePdf(2);
    const controller = new AbortController();

    const cropped = await cropPdfBytes(src, { top: 10, bottom: 10, left: 10, right: 10 }, () => {}, controller.signal);
    expect(cropped.pageCount).toBe(2);

    const repaired = await repairPdfBytes(src, () => {}, controller.signal);
    expect(repaired.pageCount).toBe(2);

    const signed = await signPdfBytes(src, { page: 0, position: 'bottom-right', text: 'Monir' }, () => {}, controller.signal);
    expect(signed.pageCount).toBe(2);

    const redacted = await redactPdfBytes(src, { page: 1, topPct: 20, heightPct: 10 }, () => {}, controller.signal);
    expect(redacted.pageCount).toBe(2);

    const report = await comparePdfBytes(src, await makePdf(3));
    expect(report.aPages).toBe(2);
    expect(report.bPages).toBe(3);
    expect(report.dimensionDiffs).toHaveLength(1);

    // Form creation, inspection, and filling
    const formDoc = await PDFDocument.create();
    const page = formDoc.addPage([300, 300]);
    const form = formDoc.getForm();
    const tf = form.createTextField('fullName');
    tf.addToPage(page, { x: 20, y: 200, width: 150, height: 24 });
    const formBytes = await formDoc.save();

    const fields = await inspectFormFields(formBytes);
    expect(fields).toEqual([{ name: 'fullName', type: 'text', value: '' }]);

    const filled = await fillFormBytes(formBytes, { fullName: 'Alice' }, false, () => {}, controller.signal);
    const after = await inspectFormFields(filled.pdf);
    expect(after[0].value).toBe('Alice');
  });
});
