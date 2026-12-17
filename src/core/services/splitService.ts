import { zipSync } from 'fflate';

import { sanitizeFileName } from '@/lib/filename';

import { getEngine } from '../engine';
import { JobError, type Job, type JobResult, toJobError } from '../jobs/types';
import { TempWorkspace } from '../storage/tempManager';
import type { PickedPdf } from './mergeService';
import { readBytes, writeOutput } from './output';

export interface SplitOptions {
  /** Each group becomes one output PDF (0-based page indices). */
  groups: number[][];
  fileName: string;
}

export const SplitService: Job<PickedPdf, SplitOptions> = {
  tool: 'split',

  async run(file, options, onProgress, signal): Promise<JobResult> {
    const { groups } = options;
    if (groups.length === 0 || groups.some((g) => g.length === 0)) {
      throw new JobError('invalidRange');
    }
    const ws = new TempWorkspace();
    try {
      const bytes = await readBytes(file.uri);
      const engine = getEngine(bytes.byteLength);
      const base = sanitizeFileName(options.fileName, 'pdf').replace(/\.pdf$/i, '');

      if (groups.length === 1) {
        let single: Uint8Array | undefined;
        await engine.extract(bytes, groups, { onProgress, signal }, async (_i, pdf) => {
          single = pdf;
        });
        const out = await writeOutput(ws, single!, `${base}.pdf`, 'pdf', groups[0].length);
        return { outputs: [out] };
      }

      // Multiple parts → bundle into a single ZIP.
      const parts: Record<string, Uint8Array> = {};
      const width = String(groups.length).length;
      await engine.extract(
        bytes,
        groups,
        { onProgress: (f) => onProgress(f * 0.9), signal },
        async (i, pdf) => {
          parts[`${base}_part${String(i + 1).padStart(width, '0')}.pdf`] = pdf;
        },
      );
      // PDFs are already compressed; store without deflate for speed.
      const zip = zipSync(parts, { level: 0 });
      const out = await writeOutput(ws, zip, `${base}.zip`, 'zip');
      onProgress(1);
      return { outputs: [out], meta: { parts: groups.length } };
    } catch (e) {
      throw toJobError(e);
    } finally {
      ws.dispose();
    }
  },
};
