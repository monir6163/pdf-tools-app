import { PDFDocument, StandardFonts, degrees, rgb } from 'pdf-lib';

import { JobError, throwIfAborted, yieldToUi } from '../jobs/types';

export interface EditedPageSpec {
  /** 0-based page index in the original PDF */
  index: number;
  /** Additional clockwise rotation in degrees (0, 90, 180, 270) */
  rotationDelta: number;
}

export type PageNumberPosition = 'none' | 'bottom-center' | 'bottom-right';
export type TextOverlayPosition = 'top' | 'middle' | 'bottom';

export interface TextOverlaySpec {
  /** 1-based page number in the edited output, or 0 for all pages */
  page: number;
  text: string;
  position: TextOverlayPosition;
  whiteout: boolean;
  fontSize?: number;
}

export interface EditPdfParams {
  pages: EditedPageSpec[];
  watermark?: string;
  pageNumbers: PageNumberPosition;
  textOverlay?: TextOverlaySpec;
}

/** Standard Helvetica supports WinAnsi (0x20-0xFF); replace unsupported chars safely. */
function toWinAnsiSafe(text: string): string {
  return text.replace(/[^\x20-\x7E\xA0-\xFF]/g, '?');
}

export async function applyPdfEdits(
  bytes: Uint8Array,
  options: EditPdfParams,
  onProgress: (f: number) => void,
  signal: AbortSignal,
): Promise<{ pdf: Uint8Array; pageCount: number }> {
  if (bytes.byteLength === 0) throw new JobError('emptyFile');
  if (options.pages.length === 0) throw new JobError('invalidRange');

  let src: PDFDocument;
  try {
    src = await PDFDocument.load(bytes, { ignoreEncryption: true, updateMetadata: false });
  } catch (e) {
    throw new JobError('corrupt', e instanceof Error ? e.message : String(e));
  }
  if (src.isEncrypted) throw new JobError('encrypted');

  const srcCount = src.getPageCount();
  for (const p of options.pages) {
    if (p.index < 0 || p.index >= srcCount) throw new JobError('invalidRange');
  }

  throwIfAborted(signal);
  const out = await PDFDocument.create();
  const copied = await out.copyPages(
    src,
    options.pages.map((p) => p.index),
  );

  const font = await out.embedFont(StandardFonts.Helvetica);
  const boldFont = await out.embedFont(StandardFonts.HelveticaBold);
  const total = copied.length;
  const watermarkText = options.watermark?.trim() ? toWinAnsiSafe(options.watermark.trim()) : '';
  const overlayText = options.textOverlay?.text.trim()
    ? toWinAnsiSafe(options.textOverlay.text.trim())
    : '';

  for (let i = 0; i < total; i++) {
    throwIfAborted(signal);
    const page = copied[i];
    out.addPage(page);

    const spec = options.pages[i];
    if (spec.rotationDelta % 360 !== 0) {
      const current = page.getRotation().angle;
      page.setRotation(degrees((current + spec.rotationDelta) % 360));
    }

    const { width, height } = page.getSize();

    if (watermarkText) {
      const size = Math.max(
        24,
        Math.min(54, Math.floor(width / Math.max(8, watermarkText.length * 0.7))),
      );
      const textWidth = boldFont.widthOfTextAtSize(watermarkText, size);
      page.drawText(watermarkText, {
        x: Math.max(24, (width - textWidth * 0.7) / 2),
        y: height / 2 - size / 2,
        size,
        font: boldFont,
        color: rgb(0.4, 0.4, 0.45),
        opacity: 0.35,
        rotate: degrees(35),
      });
    }

    if (overlayText && options.textOverlay) {
      const target = options.textOverlay.page;
      if (target === 0 || target === i + 1) {
        const size = options.textOverlay.fontSize ?? 14;
        const textWidth = font.widthOfTextAtSize(overlayText, size);
        const padX = 10;
        const padY = 6;
        const x = Math.max(24, (width - textWidth) / 2);
        const y =
          options.textOverlay.position === 'top'
            ? height - 56
            : options.textOverlay.position === 'middle'
              ? height / 2
              : 56;

        if (options.textOverlay.whiteout) {
          page.drawRectangle({
            x: x - padX,
            y: y - padY,
            width: Math.min(width - 40, textWidth + padX * 2),
            height: size + padY * 2,
            color: rgb(1, 1, 1),
          });
        }

        page.drawText(overlayText, {
          x,
          y,
          size,
          font,
          color: rgb(0.08, 0.08, 0.1),
        });
      }
    }

    if (options.pageNumbers !== 'none') {
      const label = `${i + 1} / ${total}`;
      const size = 10;
      const textWidth = font.widthOfTextAtSize(label, size);
      const x =
        options.pageNumbers === 'bottom-right' ? width - textWidth - 24 : (width - textWidth) / 2;
      page.drawText(label, {
        x: Math.max(16, x),
        y: 18,
        size,
        font,
        color: rgb(0.35, 0.35, 0.4),
      });
    }

    onProgress(((i + 1) / total) * 0.9);
    await yieldToUi();
  }

  throwIfAborted(signal);
  out.setProducer('PDF Tools');
  out.setCreator('PDF Tools');
  const pdf = await out.save({ useObjectStreams: true });
  onProgress(1);
  return { pdf, pageCount: total };
}
