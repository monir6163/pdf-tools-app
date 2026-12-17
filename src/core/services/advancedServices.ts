import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

import { sanitizeFileName } from '@/lib/filename';

import {
  cropPdfBytes,
  fillFormBytes,
  redactPdfBytes,
  repairPdfBytes,
  signPdfBytes,
  type CropMarginsPct,
  type RedactParams,
  type SignPosition,
} from '../engine/advancedPdf';
import { type Job, type JobResult, toJobError } from '../jobs/types';
import { TempWorkspace } from '../storage/tempManager';
import type { PickedPdf } from './mergeService';
import { readBytes, writeOutput } from './output';

export const CropPdfService: Job<PickedPdf, CropMarginsPct & { fileName: string }> = {
  tool: 'crop',
  async run(file, options, onProgress, signal): Promise<JobResult> {
    const ws = new TempWorkspace();
    try {
      const bytes = await readBytes(file.uri);
      const { pdf, pageCount } = await cropPdfBytes(bytes, options, onProgress, signal);
      const out = await writeOutput(ws, pdf, sanitizeFileName(options.fileName, 'pdf'), 'pdf', pageCount);
      return { outputs: [out] };
    } catch (e) {
      throw toJobError(e);
    } finally {
      ws.dispose();
    }
  },
};

export const RepairPdfService: Job<PickedPdf, { fileName: string }> = {
  tool: 'repair',
  async run(file, options, onProgress, signal): Promise<JobResult> {
    const ws = new TempWorkspace();
    try {
      const bytes = await readBytes(file.uri);
      const { pdf, pageCount } = await repairPdfBytes(bytes, onProgress, signal);
      const out = await writeOutput(ws, pdf, sanitizeFileName(options.fileName, 'pdf'), 'pdf', pageCount);
      return { outputs: [out] };
    } catch (e) {
      throw toJobError(e);
    } finally {
      ws.dispose();
    }
  },
};

export interface SignJobOptions {
  page: number;
  position: SignPosition;
  text?: string;
  imageUri?: string;
  fileName: string;
}

export const SignPdfService: Job<PickedPdf, SignJobOptions> = {
  tool: 'sign',
  async run(file, options, onProgress, signal): Promise<JobResult> {
    const ws = new TempWorkspace();
    try {
      const bytes = await readBytes(file.uri);
      let imageBytes: Uint8Array | undefined;
      if (options.imageUri) {
        const rendered = await ImageManipulator.manipulate(options.imageUri)
          .resize({ width: 600 })
          .renderAsync();
        const saved = await rendered.saveAsync({ format: SaveFormat.PNG });
        const imgFile = new File(saved.uri);
        imageBytes = await imgFile.bytes();
        try {
          imgFile.delete();
        } catch {
          // ignore
        }
      }
      const { pdf, pageCount } = await signPdfBytes(
        bytes,
        { page: options.page, position: options.position, text: options.text, imageBytes },
        onProgress,
        signal,
      );
      const out = await writeOutput(ws, pdf, sanitizeFileName(options.fileName, 'pdf'), 'pdf', pageCount);
      return { outputs: [out] };
    } catch (e) {
      throw toJobError(e);
    } finally {
      ws.dispose();
    }
  },
};

export const RedactPdfService: Job<PickedPdf, RedactParams & { fileName: string }> = {
  tool: 'redact',
  async run(file, options, onProgress, signal): Promise<JobResult> {
    const ws = new TempWorkspace();
    try {
      const bytes = await readBytes(file.uri);
      const { pdf, pageCount } = await redactPdfBytes(bytes, options, onProgress, signal);
      const out = await writeOutput(ws, pdf, sanitizeFileName(options.fileName, 'pdf'), 'pdf', pageCount);
      return { outputs: [out] };
    } catch (e) {
      throw toJobError(e);
    } finally {
      ws.dispose();
    }
  },
};

export interface FillFormOptions {
  values: Record<string, string | boolean>;
  flatten: boolean;
  fileName: string;
}

export const FillFormService: Job<PickedPdf, FillFormOptions> = {
  tool: 'forms',
  async run(file, options, onProgress, signal): Promise<JobResult> {
    const ws = new TempWorkspace();
    try {
      const bytes = await readBytes(file.uri);
      const { pdf, pageCount } = await fillFormBytes(
        bytes,
        options.values,
        options.flatten,
        onProgress,
        signal,
      );
      const out = await writeOutput(ws, pdf, sanitizeFileName(options.fileName, 'pdf'), 'pdf', pageCount);
      return { outputs: [out] };
    } catch (e) {
      throw toJobError(e);
    } finally {
      ws.dispose();
    }
  },
};
