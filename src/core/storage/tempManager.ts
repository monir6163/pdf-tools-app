import { Directory, File, Paths } from 'expo-file-system';

/**
 * Temp manager: every job gets its own folder under cache/jobs/<id>.
 * Outputs are written there first, then moved into documents/files on
 * success (atomic write). Leftover job folders are deleted on app start.
 */

const JOBS_DIR = () => new Directory(Paths.cache, 'jobs');
export const FILES_DIR = () => new Directory(Paths.document, 'files');
export const THUMBS_DIR = () => new Directory(Paths.document, 'thumbs');

function ensureDir(dir: Directory): Directory {
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  return dir;
}

export function ensureAppDirs(): void {
  ensureDir(JOBS_DIR());
  ensureDir(FILES_DIR());
  ensureDir(THUMBS_DIR());
}

let counter = 0;
const newId = () => `${Date.now().toString(36)}-${(counter++).toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

export class TempWorkspace {
  readonly id = newId();
  readonly dir: Directory;

  constructor() {
    this.dir = ensureDir(new Directory(JOBS_DIR(), this.id));
  }

  file(name: string): File {
    return new File(this.dir, name);
  }

  dispose(): void {
    try {
      if (this.dir.exists) this.dir.delete();
    } catch {
      // Best effort; startup cleanup will retry.
    }
  }
}

/** Removes all job folders. Call on startup and from Settings > Clear cache. */
export function cleanAllTemp(): void {
  try {
    const dir = JOBS_DIR();
    if (dir.exists) dir.delete();
  } catch {
    // ignore
  }
  ensureDir(JOBS_DIR());
}

/** Also clears picker copies (DocumentPicker / ImagePicker write into cache). */
export function clearCache(): void {
  cleanAllTemp();
  try {
    for (const item of new Directory(Paths.cache).list()) {
      if (item instanceof Directory && item.name === 'jobs') continue;
      try {
        item.delete();
      } catch {
        // some system-owned entries may be locked
      }
    }
  } catch {
    // ignore
  }
  ensureDir(JOBS_DIR());
}

/** Moves a finished temp file into permanent storage under `finalName`. */
export function commitToFiles(temp: File, finalName: string): File {
  const dest = new File(ensureDir(FILES_DIR()), finalName);
  if (dest.exists) dest.delete();
  temp.moveSync(dest);
  return temp; // `move` updates the instance's uri to the new location
}
