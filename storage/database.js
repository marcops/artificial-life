import { pack } from './format.js';

export function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('artificial-life', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('worlds');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export function readSave(db) {
  return new Promise((resolve, reject) => {
    const request = db.transaction('worlds').objectStore('worlds').get('current');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export function writeSave(db, world) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction('worlds', 'readwrite');
    tx.objectStore('worlds').put(pack(world), 'current');
    tx.oncomplete = resolve;
    tx.onabort = () => reject(tx.error);
  });
}
