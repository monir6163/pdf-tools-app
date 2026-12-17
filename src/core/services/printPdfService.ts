import { File } from 'expo-file-system';
import * as Print from 'expo-print';

import { sanitizeFileName } from '@/lib/filename';

import { JobError, type Job, type JobResult, throwIfAborted, toJobError } from '../jobs/types';
import { TempWorkspace } from '../storage/tempManager';
import { readBytes, writeOutput } from './output';

export type TextAlign = 'left' | 'center' | 'right' | 'justify';
export type FontSizeOption = 'small' | 'medium' | 'large';

export interface TextToPdfInput {
  title: string;
  body: string;
}

export interface TextToPdfOptions {
  fontSize: FontSizeOption;
  align: TextAlign;
  rtl: boolean;
  fileName: string;
}

const FONT_PX: Record<FontSizeOption, number> = { small: 13, medium: 16, large: 20 };

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildTextHtml(input: TextToPdfInput, options: Omit<TextToPdfOptions, 'fileName'>): string {
  const dir = options.rtl ? 'rtl' : 'ltr';
  const titleHtml = input.title.trim()
    ? `<h1>${escapeHtml(input.title.trim())}</h1>`
    : '';
  const bodyHtml = escapeHtml(input.body).replace(/\r?\n/g, '<br/>');

  return `<!DOCTYPE html>
<html dir="${dir}">
<head>
<meta charset="utf-8" />
<style>
  @page { margin: 20mm; }
  body {
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Noto Sans", "Noto Sans Bengali", sans-serif;
    font-size: ${FONT_PX[options.fontSize]}px;
    line-height: 1.65;
    color: #14161C;
    text-align: ${options.align};
    word-wrap: break-word;
  }
  h1 {
    font-size: ${FONT_PX[options.fontSize] + 8}px;
    margin: 0 0 16px 0;
    padding-bottom: 8px;
    border-bottom: 1px solid #D9DCE5;
  }
</style>
</head>
<body>${titleHtml}<div>${bodyHtml}</div></body>
</html>`;
}

async function printHtmlToOutput(
  html: string,
  fileName: string,
  onProgress: (f: number) => void,
  signal: AbortSignal,
): Promise<JobResult> {
  const ws = new TempWorkspace();
  try {
    onProgress(0.25);
    throwIfAborted(signal);
    const printed = await Print.printToFileAsync({ html });
    onProgress(0.75);
    throwIfAborted(signal);

    const bytes = await readBytes(printed.uri);
    try {
      new File(printed.uri).delete();
    } catch {
      // best-effort cleanup
    }

    const out = await writeOutput(
      ws,
      bytes,
      sanitizeFileName(fileName, 'pdf'),
      'pdf',
      printed.numberOfPages,
    );
    onProgress(1);
    return { outputs: [out] };
  } catch (e) {
    throw toJobError(e);
  } finally {
    ws.dispose();
  }
}

export const TextToPdfService: Job<TextToPdfInput, TextToPdfOptions> = {
  tool: 'textToPdf',
  async run(input, options, onProgress, signal): Promise<JobResult> {
    if (!input.title.trim() && !input.body.trim()) throw new JobError('emptyFile');
    const html = buildTextHtml(input, options);
    return printHtmlToOutput(html, options.fileName, onProgress, signal);
  },
};

export const HtmlToPdfService: Job<string, { fileName: string }> = {
  tool: 'htmlToPdf',
  async run(html, options, onProgress, signal): Promise<JobResult> {
    if (!html.trim()) throw new JobError('emptyFile');
    return printHtmlToOutput(html, options.fileName, onProgress, signal);
  },
};
