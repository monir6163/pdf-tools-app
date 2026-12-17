import AsyncStorage from '@react-native-async-storage/async-storage';
import { File } from 'expo-file-system';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { OutputFile, ToolId } from '@/core/jobs/types';

export interface FileRecord {
  id: string;
  name: string;
  /** file:// URI inside the app document directory */
  path: string;
  type: 'pdf' | 'image' | 'zip' | 'doc';
  sizeBytes: number;
  pageCount?: number;
  createdAt: number;
  sourceTool: ToolId;
  thumbnailPath?: string;
}

interface FileIndexState {
  files: FileRecord[];
  add: (outputs: OutputFile[], tool: ToolId) => FileRecord[];
  remove: (ids: string[]) => void;
  rename: (id: string, newName: string) => FileRecord | undefined;
  /** Drops entries whose file no longer exists on disk. */
  reconcile: () => void;
}

const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

export const useFileIndex = create<FileIndexState>()(
  persist(
    (set, get) => ({
      files: [],
      add: (outputs, tool) => {
        const now = Date.now();
        const records: FileRecord[] = outputs.map((o, i) => ({
          id: newId(),
          name: o.name,
          path: o.uri,
          type: o.type,
          sizeBytes: o.sizeBytes,
          pageCount: o.pageCount,
          createdAt: now + i,
          sourceTool: tool,
        }));
        set((s) => ({ files: [...records, ...s.files] }));
        return records;
      },
      remove: (ids) => {
        const del = new Set(ids);
        for (const f of get().files) {
          if (!del.has(f.id)) continue;
          try {
            const file = new File(f.path);
            if (file.exists) file.delete();
          } catch {
            // already gone
          }
        }
        set((s) => ({ files: s.files.filter((f) => !del.has(f.id)) }));
      },
      rename: (id, newName) => {
        const rec = get().files.find((f) => f.id === id);
        if (!rec) return undefined;
        const file = new File(rec.path);
        file.rename(newName);
        const updated = { ...rec, name: newName, path: file.uri };
        set((s) => ({ files: s.files.map((f) => (f.id === id ? updated : f)) }));
        return updated;
      },
      reconcile: () => {
        set((s) => ({
          files: s.files.filter((f) => {
            try {
              return new File(f.path).exists;
            } catch {
              return false;
            }
          }),
        }));
      },
    }),
    {
      name: 'file-index-v1',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({ files: s.files }),
    },
  ),
);
