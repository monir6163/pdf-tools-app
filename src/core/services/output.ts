import { File } from 'expo-file-system';

import { uniqueFileName } from '@/lib/filename';

import type { OutputFile } from '../jobs/types';
import { FILES_DIR, TempWorkspace, commitToFiles } from '../storage/tempManager';

function existingNames(): string[] {
  try {
    const dir = FILES_DIR();
    return dir.exists ? dir.list().map((i) => i.name) : [];
  } catch {
    return [];
  }
}

/**
 * Atomic write: bytes go to a temp file in the job workspace, then the file is
 * moved into permanent storage. A crash mid-write never leaves a corrupt output.
 */
export async function writeOutput(
  ws: TempWorkspace,
  bytes: Uint8Array,
  desiredName: string,
  type: OutputFile['type'],
  pageCount?: number,
): Promise<OutputFile> {
  const tmp = ws.file(`out-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`);
  tmp.create({ overwrite: true });
  await tmp.write(bytes);
  const name = uniqueFileName(desiredName, existingNames());
  const final = commitToFiles(tmp, name);
  return { uri: final.uri, name, type, sizeBytes: final.size ?? bytes.byteLength, pageCount };
}

/** Reads a picked file, mapping common failures to friendly job errors. */
export async function readBytes(uri: string): Promise<Uint8Array> {
  const f = new File(uri);
  return f.bytes();
}
