/** Pure page-layout math for Image → PDF (unit-tested). Units are PDF points (1/72 in). */

export function sniffImageFormat(bytes: Uint8Array): 'jpg' | 'png' | 'unknown' {
  if (bytes[0] === 0xff && bytes[1] === 0xd8) return 'jpg';
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return 'png';
  return 'unknown';
}

export type PageSize = 'fit' | 'a4' | 'letter' | 'legal';
export type Orientation = 'auto' | 'portrait' | 'landscape';
export type Margin = 'none' | 'small' | 'large';

export const PAGE_SIZES: Record<Exclude<PageSize, 'fit'>, [number, number]> = {
  a4: [595.28, 841.89],
  letter: [612, 792],
  legal: [612, 1008],
};

export const MARGINS: Record<Margin, number> = { none: 0, small: 18, large: 36 };

/** For "fit", the longer image side maps to this many points (A4 long edge). */
const FIT_LONG_EDGE = 841.89;

export interface PageLayout {
  pageWidth: number;
  pageHeight: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

export function computePageLayout(
  imgWidth: number,
  imgHeight: number,
  size: PageSize,
  orientation: Orientation,
  margin: Margin,
): PageLayout {
  if (imgWidth <= 0 || imgHeight <= 0) throw new Error('Invalid image size');
  const m = MARGINS[margin];

  if (size === 'fit') {
    const scale = FIT_LONG_EDGE / Math.max(imgWidth, imgHeight);
    const w = imgWidth * scale;
    const h = imgHeight * scale;
    return { pageWidth: w + 2 * m, pageHeight: h + 2 * m, x: m, y: m, width: w, height: h };
  }

  let [pw, ph] = PAGE_SIZES[size];
  const landscape =
    orientation === 'landscape' || (orientation === 'auto' && imgWidth > imgHeight);
  if (landscape) [pw, ph] = [ph, pw];

  const boxW = pw - 2 * m;
  const boxH = ph - 2 * m;
  const scale = Math.min(boxW / imgWidth, boxH / imgHeight);
  const w = imgWidth * scale;
  const h = imgHeight * scale;
  return {
    pageWidth: pw,
    pageHeight: ph,
    x: (pw - w) / 2,
    y: (ph - h) / 2,
    width: w,
    height: h,
  };
}
