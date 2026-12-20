/**
 * The sampler's audio, kept in the browser's IndexedDB by content hash. Nothing is uploaded: the project JSON only
 * holds the id, and the same file loaded twice is stored once.
 */
const DB = 'loopwise-samples';
const STORE = 'samples';

export interface StoredSample {
  id: string;
  name: string;
  /** The file as loaded (or a WAV of a resample), decoded again on the next visit. */
  bytes: ArrayBuffer;
  added: number;
}

function open(): Promise<IDBDatabase> {
  return new Promise((ok, fail) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'id' });
    req.onsuccess = () => ok(req.result);
    req.onerror = () => fail(req.error);
  });
}

async function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  try {
    return await new Promise<T>((ok, fail) => {
      const req = fn(db.transaction(STORE, mode).objectStore(STORE));
      req.onsuccess = () => ok(req.result);
      req.onerror = () => fail(req.error);
    });
  } finally {
    db.close();
  }
}

export const saveSample = (s: StoredSample) => run('readwrite', (st) => st.put(s)).then(() => undefined);
export const loadSample = (id: string) => run<StoredSample | undefined>('readonly', (st) => st.get(id));

/** A short, stable id for some bytes: the first 16 bytes of their SHA-256, in hex. */
export async function sampleIdFor(bytes: ArrayBuffer): Promise<string> {
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  return [...hash.slice(0, 16)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
