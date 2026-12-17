import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { zipSync } from 'fflate';
import { PDFDocument, PDFName, PDFRawStream } from 'pdf-lib';

import { sanitizeFileName } from '@/lib/filename';

import { JobError, type Job, type JobResult, throwIfAborted, toJobError, yieldToUi } from '../jobs/types';
import { TempWorkspace } from '../storage/tempManager';
import type { PickedPdf } from './mergeService';
import { readBytes, writeOutput } from './output';

export type ExportImageFormat = 'jpg' | 'png';

export interface PdfToImageOptions {
  format: ExportImageFormat;
  /** 0.0 - 1.0 (used when format === 'jpg') */
  quality: number;
  maxImages: number;
  fileName: string;
}

function isJpegStream(stream: PDFRawStream): boolean {
  return (
    stream.dict.get(PDFName.of('Subtype')) === PDFName.of('Image') &&
    stream.dict.get(PDFName.of('Filter')) === PDFName.of('DCTDecode')
  );
}

export const PdfToImageService: Job<PickedPdf, PdfToImageOptions> = {
  tool: 'pdfToImage',

  async run(file, options, onProgress, signal): Promise<JobResult> {
    const ws = new TempWorkspace();
    try {
      const bytes = await readBytes(file.uri);
      if (bytes.byteLength === 0) throw new JobError('emptyFile', undefined, file.name);
      throwIfAborted(signal);

      let doc: PDFDocument;
      try {
        doc = await PDFDocument.load(bytes, { ignoreEncryption: true, updateMetadata: false });
      } catch (e) {
        throw new JobError('corrupt', e instanceof Error ? e.message : String(e), file.name);
      }
      if (doc.isEncrypted) throw new JobError('encrypted', undefined, file.name);

      const streams: PDFRawStream[] = [];
      for (const [, obj] of doc.context.enumerateIndirectObjects()) {
        if (obj instanceof PDFRawStream && isJpegStream(obj)) {
          streams.push(obj);
          if (streams.length >= options.maxImages) break;
        }
      }

      if (streams.length === 0) throw new JobError('noImages', undefined, file.name);

      const ext = options.format === 'png' ? 'png' : 'jpg';
      const base = sanitizeFileName(options.fileName, ext).replace(/\.(jpg|png|zip)$/i, '');
      const width = String(streams.length).length;
      const exported: { name: string; bytes: Uint8Array }[] = [];

      for (let i = 0; i < streams.length; i++) {
        throwIfAborted(signal);
        const raw = streams[i].contents;
        let outBytes = raw;

        if (options.format === 'png' || options.quality < 0.9) {
          const tmp = ws.file(`src-${i}.jpg`);
          tmp.create({ overwrite: true });
          await tmp.write(raw);
          const rendered = await ImageManipulator.manipulate(tmp.uri).renderAsync();
          const saved = await rendered.saveAsync({
            format: options.format === 'png' ? SaveFormat.PNG : SaveFormat.JPEG,
            compress: options.quality,
          });
          const savedFile = new File(saved.uri);
          outBytes = await savedFile.bytes();
          try {
            tmp.delete();
            savedFile.delete();
          } catch {
            // best-effort cleanup
          }
        }

        exported.push({
          name: `${base}_page${String(i + 1).padStart(width, '0')}.${ext}`,
          bytes: outBytes,
        });
        onProgress(((i + 1) / streams.length) * 0.9);
        await yieldToUi();
      }

      throwIfAborted(signal);
      if (exported.length === 1) {
        const out = await writeOutput(ws, exported[0].bytes, `${base}.${ext}`, 'image', 1);
        onProgress(1);
        return { outputs: [out] };
      }

      const zipInput: Record<string, Uint8Array> = {};
      for (const item of exported) zipInput[item.name] = item.bytes;
      const zip = zipSync(zipInput, { level: 0 });
      const out = await writeOutput(ws, zip, `${base}.zip`, 'zip', exported.length);
      onProgress(1);
      return { outputs: [out] };
    } catch (e) {
      throw toJobError(e);
    } finally {
      ws.dispose();
    }
  },
};
