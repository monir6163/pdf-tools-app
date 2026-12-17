import { sanitizeFileName } from '@/lib/filename';

import {
  applyPdfEdits,
  type EditPdfParams,
  type EditedPageSpec,
  type PageNumberPosition,
  type TextOverlayPosition,
  type TextOverlaySpec,
} from '../engine/editPdf';
import { type Job, type JobResult, toJobError } from '../jobs/types';
import { TempWorkspace } from '../storage/tempManager';
import type { PickedPdf } from './mergeService';
import { readBytes, writeOutput } from './output';

export type { EditedPageSpec, PageNumberPosition, TextOverlayPosition, TextOverlaySpec };

export interface EditPdfOptions extends EditPdfParams {
  fileName: string;
}

export const EditPdfService: Job<PickedPdf, EditPdfOptions> = {
  tool: 'edit',

  async run(file, options, onProgress, signal): Promise<JobResult> {
    const ws = new TempWorkspace();
    try {
      const bytes = await readBytes(file.uri);
      const { pdf, pageCount } = await applyPdfEdits(bytes, options, onProgress, signal);
      const out = await writeOutput(
        ws,
        pdf,
        sanitizeFileName(options.fileName, 'pdf'),
        'pdf',
        pageCount,
      );
      return { outputs: [out] };
    } catch (e) {
      throw toJobError(e);
    } finally {
      ws.dispose();
    }
  },
};
