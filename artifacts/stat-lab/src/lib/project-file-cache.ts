import * as XLSX from 'xlsx';
import { toDataset, toDatasetFromMatrix } from '@/lib/dataset';
import type { Dataset, ProjectFile } from '@/lib/workspace-types';

const DB_NAME = 'statlab-project-files-v1';
const STORE_NAME = 'datasets';
const DB_VERSION = 1;

export type CachedProjectFile = {
  /** Content fingerprint from the API — refetch when this changes. */
  sha256: string;
  versionId?: string;
  name: string;
  dataset: Dataset;
  cachedAt: string;
};

const memoryCache = new Map<string, CachedProjectFile>();

function cacheKey(file: Pick<ProjectFile, 'sha256' | 'versionId' | 'id'>): string | null {
  const sha = String(file.sha256 ?? '').trim();
  if (sha) return `sha:${sha}`;
  const versionId = String(file.versionId ?? file.id ?? '').trim();
  return versionId ? `ver:${versionId}` : null;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'key' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Failed to open file cache'));
  });
}

async function idbGet(key: string): Promise<CachedProjectFile | null> {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(key);
      req.onsuccess = () => {
        const row = req.result as { key: string; entry: CachedProjectFile } | undefined;
        resolve(row?.entry ?? null);
      };
      req.onerror = () => reject(req.error ?? new Error('Cache read failed'));
    });
  } catch {
    return null;
  }
}

async function idbSet(key: string, entry: CachedProjectFile): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put({ key, entry });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Cache write failed'));
    });
  } catch {
    // Best-effort persistence.
  }
}

async function idbClear(): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Cache clear failed'));
    });
  } catch {
    // ignore
  }
}

export async function clearProjectFileCache() {
  memoryCache.clear();
  await idbClear();
}

export async function readCachedProjectFile(
  file: Pick<ProjectFile, 'sha256' | 'versionId' | 'id'>,
): Promise<CachedProjectFile | null> {
  const key = cacheKey(file);
  if (!key) return null;
  const fromMemory = memoryCache.get(key);
  if (fromMemory) {
    if (file.sha256 && fromMemory.sha256 && fromMemory.sha256 !== file.sha256) {
      memoryCache.delete(key);
    } else {
      return fromMemory;
    }
  }
  const fromDisk = await idbGet(key);
  if (!fromDisk) return null;
  if (file.sha256 && fromDisk.sha256 && fromDisk.sha256 !== file.sha256) {
    return null;
  }
  memoryCache.set(key, fromDisk);
  return fromDisk;
}

export async function writeCachedProjectFile(
  file: Pick<ProjectFile, 'sha256' | 'versionId' | 'id' | 'name'>,
  dataset: Dataset,
): Promise<void> {
  const key = cacheKey(file);
  if (!key || !file.sha256) return;
  const entry: CachedProjectFile = {
    sha256: String(file.sha256),
    versionId: file.versionId != null ? String(file.versionId) : undefined,
    name: file.name,
    dataset,
    cachedAt: new Date().toISOString(),
  };
  memoryCache.set(key, entry);
  await idbSet(key, entry);
}

function guessNameFromLink(fileLink: string, fallback: string) {
  try {
    const path = new URL(fileLink).pathname;
    const leaf = decodeURIComponent(path.split('/').pop() || '');
    return leaf || fallback;
  } catch {
    return fallback;
  }
}

function fileProxyUrl(link: string) {
  const base = String(import.meta.env.BASE_URL || '/').replace(/\/?$/, '/');
  return `${base}__file_proxy?url=${encodeURIComponent(link)}`;
}

/**
 * Fetch bytes for a GET /projects `files[].fileLink`.
 * Tries the link directly, then a same-origin Vite proxy (avoids storage CORS in local/preview).
 */
async function fetchFileLinkBlob(link: string): Promise<Blob> {
  const attempt = async (url: string, init?: RequestInit) => {
    const response = await fetch(url, init);
    if (!response.ok) {
      throw new Error(`Failed to load file (${response.status}). The link may have expired — refresh projects.`);
    }
    return response.blob();
  };

  try {
    return await attempt(link, { mode: 'cors', credentials: 'omit' });
  } catch (directError) {
    try {
      return await attempt(fileProxyUrl(link), { credentials: 'same-origin' });
    } catch {
      const message = directError instanceof Error ? directError.message : 'Failed to load file.';
      if (/Failed to fetch|NetworkError|CORS|cors/i.test(message)) {
        throw new Error(
          'Could not load this file from storage (browser blocked the request). Refresh projects and try again.',
        );
      }
      throw directError instanceof Error ? directError : new Error(message);
    }
  }
}

/** Parse fetched bytes/text into a Dataset using the same rules as local import. */
export async function parseRemoteProjectBlob(
  blob: Blob,
  displayName: string,
  fileLink?: string,
): Promise<Dataset> {
  const nameHint = displayName || guessNameFromLink(fileLink || '', 'dataset');
  const lower = nameHint.toLowerCase();
  const typeHint = (blob.type || '').toLowerCase();

  if (/\.(xlsx|xls)$/i.test(lower) || typeHint.includes('spreadsheet') || typeHint.includes('excel')) {
    const workbook = XLSX.read(await blob.arrayBuffer(), { type: 'array', cellDates: true });
    const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
    if (!firstSheet) throw new Error('This workbook does not contain a readable sheet.');
    const matrix = XLSX.utils.sheet_to_json<unknown[]>(firstSheet, { header: 1, defval: '', raw: false });
    return toDatasetFromMatrix(matrix, nameHint);
  }

  const text = await blob.text();
  const delimiter = /\.tsv$/i.test(lower) || typeHint.includes('tab-separated') ? '\t' : ',';
  return toDataset(text, nameHint, delimiter);
}

export function hasHydratedDataset(file: Pick<ProjectFile, 'dataset'> | null | undefined): boolean {
  return Boolean(file?.dataset?.columns?.length && (file.dataset.rows?.length ?? 0) > 0);
}

/**
 * Load a project file for the Data view.
 * Prefer GET /projects `files[].fileLink` when the dataset is not already hydrated locally.
 */
export async function loadProjectFileDataset(file: ProjectFile): Promise<Dataset> {
  if (hasHydratedDataset(file) && file.dataset) {
    if (file.sha256) {
      await writeCachedProjectFile(file, file.dataset);
    }
    return file.dataset;
  }

  const cached = await readCachedProjectFile(file);
  if (cached?.dataset && hasHydratedDataset({ dataset: cached.dataset })) {
    return cached.dataset;
  }

  const link = String(file.fileLink ?? '').trim();
  if (!link) {
    throw new Error('This file has no download link yet. Refresh projects and try again.');
  }

  const blob = await fetchFileLinkBlob(link);
  const dataset = await parseRemoteProjectBlob(blob, file.name, link);
  if (!dataset.rows.length || !dataset.columns.length) {
    throw new Error('No rows or columns were found in the remote file.');
  }

  if (file.sha256) {
    await writeCachedProjectFile(file, dataset);
  }
  return dataset;
}
