import type { Attachment } from './types';

const DB = 'yk-setup-files';
const STORE = 'images';

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => { req.result.createObjectStore(STORE, { keyPath: 'id' }); };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function tx<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return open().then((db) => new Promise<T>((resolve, reject) => {
    const t = db.transaction(STORE, mode);
    const r = run(t.objectStore(STORE));
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
    t.oncomplete = () => db.close();
  }));
}

async function shrink(file: File): Promise<Blob> {
  try {
    const bmp = await createImageBitmap(file);
    const max = 1600;
    const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * k);
    c.height = Math.round(bmp.height * k);
    const ctx = c.getContext('2d');
    if (!ctx) return file;
    ctx.drawImage(bmp, 0, 0, c.width, c.height);
    bmp.close();
    const out = await new Promise<Blob | null>((res) => c.toBlob(res, 'image/jpeg', 0.86));
    return out ?? file;
  } catch {
    return file;
  }
}

export async function saveImage(file: File): Promise<Attachment> {
  const blob = await shrink(file);
  const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  await tx('readwrite', (s) => s.put({ id, blob, name: file.name || 'screenshot', createdAt: Date.now() }));
  return { id, name: file.name || 'screenshot' };
}

export async function getImage(id: string): Promise<Blob | null> {
  const row = await tx<{ blob: Blob } | undefined>('readonly', (s) => s.get(id) as IDBRequest<{ blob: Blob } | undefined>);
  return row ? row.blob : null;
}

export async function deleteImage(id: string): Promise<void> {
  await tx('readwrite', (s) => s.delete(id));
}
// yk-eof
