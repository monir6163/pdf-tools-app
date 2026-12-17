import { sanitizeFileName } from '@/lib/filename';

import { getEngine } from '../engine';
import { JobError, type Job, type JobResult, toJobError } from '../jobs/types';
import { TempWorkspace } from '../storage/tempManager';
import { readBytes, writeOutput } from './output';

export interface PickedPdf {
  uri: string;
  name: string;
  sizeBytes: number;
  pageCount?: number;
  /** Optional 0-based subset of pages (P1: per-file ranges) */
  pages?: number[];
}

export interface MergeOptions {
  fileName: string;
}

export const MergeService: Job<PickedPdf[], MergeOptions> = {
  tool: 'merge',

  async run(files, options, onProgress, signal): Promise<JobResult> {
    if (files.length < 2) throw new JobError('invalidRange');
    const ws = new TempWorkspace();
    try {
      const total = files.reduce((n, f) => n + f.sizeBytes, 0);
      const engine = getEngine(total);
      const bytes = await engine.merge(
        files.map((f) => ({
          name: f.name,
          pages: f.pages,
          load: () => readBytes(f.uri),
        })),
        { onProgress, signal },
      );
      const pageCount = files.reduce((n, f) => n + (f.pages?.length ?? f.pageCount ?? 0), 0);
      const out = await writeOutput(
        ws,
        bytes,
        sanitizeFileName(options.fileName, 'pdf'),
        'pdf',
        pageCount || undefined,
      );
      return { outputs: [out] };
    } catch (e) {
      throw toJobError(e);
    } finally {
      ws.dispose();
    }
  },
};
