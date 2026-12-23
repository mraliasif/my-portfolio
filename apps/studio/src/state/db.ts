import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { Preset } from './presets.ts';
import type { Settings } from './settings.ts';

export interface Project {
  id: string;
  /** Track title, editable. */
  title: string;
  fileName: string;
  fileSize: number;
  fileType: string;
  duration: number;
  createdAt: number;
  updatedAt: number;
  settings: Settings;
  presetId: string | null;
  /** Coarse outline for thumbnails, 0..1. */
  outline: number[];
}

export interface Creation {
  id: string;
  projectId: string | null;
  fileName: string;
  format: 'wav' | 'mp3';
  quality: 'standard' | 'high';
  size: number;
  duration: number;
  createdAt: number;
  summary: string[];
  outline: number[];
}

interface Schema extends DBSchema {
  projects: { key: string; value: Project };
  files: { key: string; value: Blob };
  creations: { key: string; value: Creation };
  renders: { key: string; value: Blob };
  presets: { key: string; value: Preset & { createdAt: number } };
}

let handle: Promise<IDBPDatabase<Schema>> | null = null;
export const db = () =>
  (handle ??= openDB<Schema>('slowed-reverb-studio', 1, {
    upgrade(d) {
      d.createObjectStore('projects', { keyPath: 'id' });
      d.createObjectStore('files');
      d.createObjectStore('creations', { keyPath: 'id' });
      d.createObjectStore('renders');
      d.createObjectStore('presets', { keyPath: 'id' });
    },
  }));

export async function putProject(p: Project, file?: Blob) {
  const d = await db();
  const tx = d.transaction(['projects', 'files'], 'readwrite');
  await Promise.all([
    tx.objectStore('projects').put(p),
    file ? tx.objectStore('files').put(file, p.id) : null,
    tx.done,
  ]);
}

export async function removeProject(id: string) {
  const d = await db();
  const tx = d.transaction(['projects', 'files'], 'readwrite');
  await Promise.all([tx.objectStore('projects').delete(id), tx.objectStore('files').delete(id), tx.done]);
}

export async function putCreation(c: Creation, blob: Blob) {
  const d = await db();
  const tx = d.transaction(['creations', 'renders'], 'readwrite');
  await Promise.all([tx.objectStore('creations').put(c), tx.objectStore('renders').put(blob, c.id), tx.done]);
}

export async function removeCreation(id: string) {
  const d = await db();
  const tx = d.transaction(['creations', 'renders'], 'readwrite');
  await Promise.all([tx.objectStore('creations').delete(id), tx.objectStore('renders').delete(id), tx.done]);
}
