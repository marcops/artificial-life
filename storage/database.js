import { pack } from './format.js';

export function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('artificial-life', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('worlds');
    request.onsuccess = () => resolve({ db: request.result, revision: 0 });
    request.onerror = () => reject(request.error);
  });
}

export function readSave(storage) {
  return new Promise((resolve, reject) => {
    const tx = storage.db.transaction('worlds');
    const store = tx.objectStore('worlds');
    const revision = store.get('revision');
    const current = store.get('current');
    tx.oncomplete = () => {
      storage.revision = revision.result ?? 0;
      resolve(current.result);
    };
    tx.onabort = () => reject(tx.error);
  });
}

// The revision check and both writes must commit together, even across tabs.
export function writeSave(storage, world, replace = false) {
  return new Promise((resolve, reject) => {
    const tx = storage.db.transaction('worlds', 'readwrite');
    const store = tx.objectStore('worlds');
    const revision = store.get('revision');
    let next;
    revision.onsuccess = () => {
      const current = revision.result ?? 0;
      if (!replace && current !== storage.revision) {
        tx.abort();
        resolve(false);
        return;
      }
      next = current + 1;
      store.put(next, 'revision');
    };
    store.put(pack(world), 'current');
    tx.oncomplete = () => {
      storage.revision = next;
      resolve(true);
    };
    tx.onabort = () => reject(tx.error);
  });
}
