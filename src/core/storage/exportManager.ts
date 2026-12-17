import { Directory, File } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

const MIME: Record<string, string> = {
  pdf: 'application/pdf',
  zip: 'application/zip',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  md: 'text/markdown',
  txt: 'text/plain',
};

const UTI: Record<string, string> = {
  pdf: 'com.adobe.pdf',
  zip: 'public.zip-archive',
  jpg: 'public.jpeg',
  jpeg: 'public.jpeg',
  png: 'public.png',
};

const extOf = (name: string) => name.split('.').pop()?.toLowerCase() ?? '';
export const mimeOf = (name: string) => MIME[extOf(name)] ?? 'application/octet-stream';

export async function shareFile(uri: string, name: string): Promise<void> {
  if (!(await Sharing.isAvailableAsync())) throw new Error('sharing-unavailable');
  await Sharing.shareAsync(uri, {
    mimeType: mimeOf(name),
    UTI: UTI[extOf(name)],
    dialogTitle: name,
  });
}

/** Opens the file in the system viewer (Quick Look on iOS, ACTION_VIEW on Android). */
export async function openFile(uri: string, name: string): Promise<void> {
  const file = new File(uri);
  try {
    await file.preview({ title: name, mimeType: mimeOf(name) });
  } catch {
    // No viewer installed (Android) → fall back to the share sheet / "Open with".
    await shareFile(uri, name);
  }
}

/**
 * Saves a copy outside the sandbox, only on explicit user action.
 * Android: Storage Access Framework folder picker. iOS: share sheet → "Save to Files".
 * Returns false if the user cancelled.
 */
export async function saveToDevice(uri: string, name: string): Promise<boolean> {
  if (Platform.OS !== 'android') {
    await shareFile(uri, name);
    return true;
  }
  let dir: Directory;
  try {
    dir = await Directory.pickDirectoryAsync();
  } catch {
    return false; // cancelled
  }
  const src = new File(uri);
  const dest = dir.createFile(name, mimeOf(name));
  await dest.write(await src.bytes());
  return true;
}
