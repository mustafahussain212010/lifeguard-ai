// Uploaded files are kept in the browser's IndexedDB so they can be previewed and
// downloaded again. Swap these three functions for a storage bucket later.
const DB_NAME = "lifeguard-files";
const STORE = "files";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Could not open file storage"));
  });
}

async function run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>) {
  const db = await openDb();
  try {
    return await new Promise<T>((resolve, reject) => {
      const request = work(db.transaction(STORE, mode).objectStore(STORE));
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error ?? new Error("File storage failed"));
    });
  } finally {
    db.close();
  }
}

export async function saveFile(key: string, file: Blob): Promise<void> {
  await run("readwrite", (store) => store.put(file, key));
}

export async function getFile(key: string): Promise<Blob | undefined> {
  const value = await run<unknown>("readonly", (store) => store.get(key));
  return value instanceof Blob ? value : undefined;
}

export async function deleteFile(key: string): Promise<void> {
  await run("readwrite", (store) => store.delete(key));
}

export async function clearFiles(prefix: string): Promise<void> {
  const keys = await run("readonly", (store) => store.getAllKeys());
  for (const key of keys) {
    if (typeof key === "string" && key.startsWith(prefix)) await deleteFile(key);
  }
}

export function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
