import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

import { sanitizeFileName } from '@/lib/filename';

import { getEngine, type ImagePageOptions } from '../engine';
import { JobError, type Job, type JobResult, toJobError } from '../jobs/types';
import { TempWorkspace } from '../storage/tempManager';
import { writeOutput } from './output';

export interface PickedImage {
  uri: string;
  width: number;
  height: number;
  /** Clockwise degrees: 0, 90, 180, 270 */
  rotation: number;
  mimeType?: string | null;
}

export type ImageQuality = 'original' | 'high' | 'medium';

export interface ImageToPdfOptions extends ImagePageOptions {
  quality: ImageQuality;
  fileName: string;
}

/** Long-edge cap and JPEG quality per preset (A4 at ~300 / ~200 DPI). */
const QUALITY: Record<ImageQuality, { maxEdge: number; compress: number }> = {
  original: { maxEdge: Number.POSITIVE_INFINITY, compress: 0.92 },
  high: { maxEdge: 2480, compress: 0.85 },
  medium: { maxEdge: 1654, compress: 0.7 },
};

const isPng = (img: PickedImage) =>
  img.mimeType === 'image/png' || /\.png($|\?)/i.test(img.uri);

/**
 * Re-encodes one image: applies rotation, bakes in EXIF orientation, converts
 * HEIC/WebP to JPEG and downsizes per quality preset. Returns a temp file URI.
 */
async function prepareImage(img: PickedImage, quality: ImageQuality) {
  const q = QUALITY[quality];
  const rotated = img.rotation % 180 !== 0;
  const w = rotated ? img.height : img.width;
  const h = rotated ? img.width : img.height;

  const ctx = ImageManipulator.manipulate(img.uri);
  if (img.rotation % 360 !== 0) ctx.rotate(img.rotation);
  if (w > 0 && h > 0 && Math.max(w, h) > q.maxEdge) {
    ctx.resize(w >= h ? { width: q.maxEdge } : { height: q.maxEdge });
  }
  const ref = await ctx.renderAsync();
  const keepPng = quality === 'original' && isPng(img);
  const result = await ref.saveAsync({
    format: keepPng ? SaveFormat.PNG : SaveFormat.JPEG,
    compress: q.compress,
  });
  return result.uri;
}

export const ImageToPdfService: Job<PickedImage[], ImageToPdfOptions> = {
  tool: 'imageToPdf',

  async run(images, options, onProgress, signal): Promise<JobResult> {
    if (images.length === 0) throw new JobError('unsupportedImage');
    const ws = new TempWorkspace();
    try {
      const engine = getEngine();
      const pdf = await engine.imagesToPdf(
        images.map((img) => ({
          load: async () => {
            let preparedUri: string;
            try {
              preparedUri = await prepareImage(img, options.quality);
            } catch (e) {
              throw new JobError('unsupportedImage', e instanceof Error ? e.message : String(e));
            }
            const f = new File(preparedUri);
            const bytes = await f.bytes();
            try {
              f.delete();
            } catch {
              // temp cleanup is best-effort
            }
            return bytes;
          },
        })),
        { pageSize: options.pageSize, orientation: options.orientation, margin: options.margin },
        { onProgress, signal },
      );
      const out = await writeOutput(ws, pdf, sanitizeFileName(options.fileName, 'pdf'), 'pdf', images.length);
      return { outputs: [out] };
    } catch (e) {
      throw toJobError(e);
    } finally {
      ws.dispose();
    }
  },
};
