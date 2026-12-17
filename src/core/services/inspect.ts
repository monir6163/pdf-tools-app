import { getEngine } from '../engine';
import { JobError, toJobError } from '../jobs/types';
import { readBytes } from './output';

/** Reads page count and checks encryption for a picked PDF. */
export async function inspectPdf(uri: string, name: string): Promise<{ pageCount: number }> {
  try {
    const bytes = await readBytes(uri);
    if (bytes.byteLength === 0) throw new JobError('emptyFile', undefined, name);
    const info = await getEngine(bytes.byteLength).info(bytes);
    if (info.encrypted) throw new JobError('encrypted', undefined, name);
    return { pageCount: info.pageCount };
  } catch (e) {
    const err = toJobError(e);
    throw new JobError(err.code, err.message, err.fileName ?? name);
  }
}
