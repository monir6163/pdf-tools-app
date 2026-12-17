import Constants from 'expo-constants';
import { File } from 'expo-file-system';
import { fetch } from 'expo/fetch';

import { JobError, type OutputFile } from '@/core/jobs/types';
import { readBytes, writeOutput } from '@/core/services/output';
import { TempWorkspace } from '@/core/storage/tempManager';
import { useSettings } from '@/store/settings';

export interface ServerCapabilities {
  protect_unlock: boolean;
  pdf_to_word: boolean;
  pdf_to_excel: boolean;
  pdf_to_pptx: boolean;
  pdf_to_markdown: boolean;
  office_to_pdf: boolean;
  pdf_to_pdfa: boolean;
  ocr_pdf: boolean;
  ai_summarize_translate: boolean;
}

/**
 * Resolves the FastAPI backend URL automatically:
 * 1. User override in Settings (if set)
 * 2. EXPO_PUBLIC_API_URL (for production/staging builds)
 * 3. In dev/Expo Go: auto-detects your PC's LAN IP from Expo's hostUri on port 8000
 */
export function getApiBaseUrl(): string {
  const manual = useSettings.getState().apiBaseUrl.trim().replace(/\/+$/, '');
  if (manual) return manual;

  const envUrl = (process.env.EXPO_PUBLIC_API_URL ?? '').trim().replace(/\/+$/, '');
  if (envUrl) return envUrl;

  if (__DEV__) {
    const hostUri = Constants.expoConfig?.hostUri;
    const host = hostUri?.split(':')[0];
    if (host) return `http://${host}:8000`;
  }
  return '';
}

function buildHeaders(): Record<string, string> {
  const key = useSettings.getState().apiKey.trim();
  return key ? { 'X-API-Key': key } : {};
}

async function parseErrorMessage(res: Awaited<ReturnType<typeof fetch>>): Promise<string> {
  try {
    const body = (await res.json()) as { error?: { message?: string }; detail?: string };
    return body.error?.message || body.detail || `Server error (${res.status})`;
  } catch {
    return `Server error (${res.status})`;
  }
}

export async function testServerConnection(
  baseUrlOverride?: string,
): Promise<ServerCapabilities> {
  const base = (baseUrlOverride ?? getApiBaseUrl()).trim().replace(/\/+$/, '');
  if (!base) throw new Error('Server URL is empty.');

  const res = await fetch(`${base}/api/v1/capabilities`, { headers: buildHeaders() });
  if (!res.ok) throw new Error(await parseErrorMessage(res));
  return (await res.json()) as ServerCapabilities;
}

export interface UploadFileSpec {
  uri: string;
  name: string;
  mimeType: string;
}

/**
 * Stages the picked file under its real filename inside a temp workspace and
 * appends the Expo `File` instance to `FormData` (required by `expo/fetch` in SDK 58).
 */
async function buildUploadForm(
  ws: TempWorkspace,
  file: UploadFileSpec,
  fields?: Record<string, string>,
): Promise<FormData> {
  const safeName = file.name.replace(/[\\/:*?"<>|]/g, '_') || 'upload.pdf';
  const staged = ws.file(safeName);
  const bytes = await readBytes(file.uri);
  staged.create({ overwrite: true });
  await staged.write(bytes);

  const form = new FormData();
  form.append('file', new File(staged.uri) as unknown as Blob);
  if (fields) {
    for (const [k, v] of Object.entries(fields)) {
      form.append(k, v);
    }
  }
  return form;
}

/** Uploads a file to a FastAPI binary endpoint and atomically saves the returned file to My Files. */
export async function callBinaryTool(
  endpoint: string,
  file: UploadFileSpec,
  outputName: string,
  outputType: OutputFile['type'],
  fields?: Record<string, string>,
  signal?: AbortSignal,
): Promise<OutputFile> {
  const base = getApiBaseUrl();
  if (!base) {
    throw new Error('Server URL is not configured. Open Settings to enter your FastAPI server URL.');
  }

  const ws = new TempWorkspace();
  try {
    const form = await buildUploadForm(ws, file, fields);
    const res = await fetch(`${base}${endpoint}`, {
      method: 'POST',
      headers: buildHeaders(),
      body: form,
      signal,
    });

    if (!res.ok) {
      throw new Error(await parseErrorMessage(res));
    }

    const bytes = new Uint8Array(await res.arrayBuffer());
    if (bytes.byteLength === 0) throw new JobError('emptyFile');
    return await writeOutput(ws, bytes, outputName, outputType);
  } finally {
    ws.dispose();
  }
}

/** Uploads a file to a FastAPI JSON endpoint (Markdown, Summarize, Translate). */
export async function callJsonTool<T>(
  endpoint: string,
  file: UploadFileSpec,
  fields?: Record<string, string>,
  signal?: AbortSignal,
): Promise<T> {
  const base = getApiBaseUrl();
  if (!base) {
    throw new Error('Server URL is not configured. Open Settings to enter your FastAPI server URL.');
  }

  const ws = new TempWorkspace();
  try {
    const form = await buildUploadForm(ws, file, fields);
    const res = await fetch(`${base}${endpoint}`, {
      method: 'POST',
      headers: buildHeaders(),
      body: form,
      signal,
    });

    if (!res.ok) {
      throw new Error(await parseErrorMessage(res));
    }
    return (await res.json()) as T;
  } finally {
    ws.dispose();
  }
}
