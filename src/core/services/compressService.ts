import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { PDFDocument, PDFName, PDFNumber, PDFRawStream } from 'pdf-lib';

import { sanitizeFileName } from '@/lib/filename';

import { JobError, type Job, type JobResult, throwIfAborted, toJobError, yieldToUi } from '../jobs/types';
import { TempWorkspace } from '../storage/tempManager';
import type { PickedPdf } from './mergeService';
import { readBytes, writeOutput } from './output';

export type CompressPreset = 'low' | 'medium' | 'high';

export interface CompressOptions {
  preset: CompressPreset;
  fileName: string;
}

const PRESETS: Record<CompressPreset, { maxEdge: number; quality: number }> = {
  low: { maxEdge: 2000, quality: 0.8 },
  medium: { maxEdge: 1400, quality: 0.58 },
  high: { maxEdge: 1000, quality: 0.38 },
};

function isJpegStream(stream: PDFRawStream): boolean {
  const subtype = stream.dict.get(PDFName.of('Subtype'));
  if (subtype !== PDFName.of('Image')) return false;
  const filter = stream.dict.get(PDFName.of('Filter'));
  return filter === PDFName.of('DCTDecode');
}

export const CompressService: Job<PickedPdf, CompressOptions> = {
  tool: 'compress',

  async run(file, options, onProgress, signal): Promise<JobResult> {
    const ws = new TempWorkspace();
    try {
      const original = await readBytes(file.uri);
      if (original.byteLength === 0) throw new JobError('emptyFile', undefined, file.name);
      throwIfAborted(signal);

      let doc: PDFDocument;
      try {
        doc = await PDFDocument.load(original, { ignoreEncryption: true, updateMetadata: false });
      } catch (e) {
        throw new JobError('corrupt', e instanceof Error ? e.message : String(e), file.name);
      }
      if (doc.isEncrypted) throw new JobError('encrypted', undefined, file.name);

      const preset = PRESETS[options.preset];
      const jpegObjects: { ref: Parameters<typeof doc.context.assign>[0]; stream: PDFRawStream }[] =
        [];
      for (const [ref, obj] of doc.context.enumerateIndirectObjects()) {
        if (obj instanceof PDFRawStream && isJpegStream(obj)) {
          jpegObjects.push({ ref, stream: obj });
        }
      }

      for (let i = 0; i < jpegObjects.length; i++) {
        throwIfAborted(signal);
        const { ref, stream } = jpegObjects[i];
        const raw = stream.contents;

        try {
          const tmpImg = ws.file(`img-${i}.jpg`);
          tmpImg.create({ overwrite: true });
          await tmpImg.write(raw);

          const wObj = stream.dict.get(PDFName.of('Width'));
          const hObj = stream.dict.get(PDFName.of('Height'));
          const w = wObj instanceof PDFNumber ? wObj.asNumber() : 0;
          const h = hObj instanceof PDFNumber ? hObj.asNumber() : 0;

          const ctx = ImageManipulator.manipulate(tmpImg.uri);
          if (w > 0 && h > 0 && Math.max(w, h) > preset.maxEdge) {
            ctx.resize(w >= h ? { width: preset.maxEdge } : { height: preset.maxEdge });
          }
          const rendered = await ctx.renderAsync();
          const saved = await rendered.saveAsync({
            format: SaveFormat.JPEG,
            compress: preset.quality,
          });
          const outFile = new File(saved.uri);
          const reencoded = await outFile.bytes();

          try {
            tmpImg.delete();
            outFile.delete();
          } catch {
            // best-effort temp cleanup
          }

          if (reencoded.byteLength > 0 && reencoded.byteLength < raw.byteLength) {
            const newDict = stream.dict.clone(doc.context);
            newDict.set(PDFName.of('Width'), PDFNumber.of(saved.width));
            newDict.set(PDFName.of('Height'), PDFNumber.of(saved.height));
            newDict.set(PDFName.of('Length'), PDFNumber.of(reencoded.byteLength));
            doc.context.assign(ref, PDFRawStream.of(newDict, reencoded));
          }
        } catch {
          // Skip any image stream that cannot be re-encoded; keep original image.
        }

        onProgress(((i + 1) / Math.max(1, jpegObjects.length)) * 0.85);
        await yieldToUi();
      }

      throwIfAborted(signal);
      const compressed = await doc.save({ useObjectStreams: true });
      const keptOriginal = compressed.byteLength >= original.byteLength;
      const finalBytes = keptOriginal ? original : compressed;

      const out = await writeOutput(
        ws,
        finalBytes,
        sanitizeFileName(options.fileName, 'pdf'),
        'pdf',
        doc.getPageCount(),
      );
      onProgress(1);
      return {
        outputs: [out],
        meta: {
          originalSize: original.byteLength,
          keptOriginal,
        },
      };
    } catch (e) {
      throw toJobError(e);
    } finally {
      ws.dispose();
    }
  },
};
