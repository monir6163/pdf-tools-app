/**
 * Common Job contract shared by every tool service:
 *   run(input, options, onProgress, signal) -> result
 */
export type ToolId =
  | 'imageToPdf'
  | 'pdfToImage'
  | 'merge'
  | 'split'
  | 'compress'
  | 'scan'
  | 'edit'
  | 'textToPdf'
  | 'htmlToPdf'
  | 'crop'
  | 'repair'
  | 'sign'
  | 'redact'
  | 'forms';

export type ProgressFn = (fraction: number) => void;

export interface OutputFile {
  /** file:// URI of the final output inside the app sandbox */
  uri: string;
  name: string;
  type: 'pdf' | 'image' | 'zip' | 'doc';
  sizeBytes: number;
  pageCount?: number;
}

export interface JobResult {
  outputs: OutputFile[];
  /** Optional free-form info for the result screen (e.g. original size) */
  meta?: Record<string, number | string | boolean>;
}

export interface Job<I, O> {
  readonly tool: ToolId;
  run(input: I, options: O, onProgress: ProgressFn, signal: AbortSignal): Promise<JobResult>;
}

/** Error codes surfaced to the UI as plain-language messages (never raw errors). */
export type JobErrorCode =
  | 'cancelled'
  | 'encrypted'
  | 'corrupt'
  | 'emptyFile'
  | 'unsupportedImage'
  | 'noImages'
  | 'diskFull'
  | 'tooLarge'
  | 'invalidRange'
  | 'unknown';

export class JobError extends Error {
  constructor(
    public readonly code: JobErrorCode,
    message?: string,
    public readonly fileName?: string,
  ) {
    super(message ?? code);
    this.name = 'JobError';
  }
}

export function throwIfAborted(signal: AbortSignal): void {
  if (signal.aborted) throw new JobError('cancelled');
}

/** Yields to the event loop so progress renders and cancellation is observed. */
export function yieldToUi(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

export function toJobError(e: unknown): JobError {
  if (e instanceof JobError) return e;
  const msg = e instanceof Error ? e.message : String(e);
  if (/encrypt/i.test(msg)) return new JobError('encrypted', msg);
  if (/no space|ENOSPC|disk full/i.test(msg)) return new JobError('diskFull', msg);
  if (/Failed to parse|Invalid PDF|No PDF header|parse/i.test(msg)) {
    return new JobError('corrupt', msg);
  }
  return new JobError('unknown', msg);
}
