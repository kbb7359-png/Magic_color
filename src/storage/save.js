import { newSave, validateSave } from '../core/progress.js';

const NAME = 'magic-color-v1';
const STORE = 'progress';

function open() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error('Sauvegarde bloquée par un autre onglet.'));
  });
}

function read(db, key) {
  return new Promise((resolve, reject) => {
    const operation = db.transaction(STORE).objectStore(STORE).get(key);
    operation.onsuccess = () => resolve(operation.result);
    operation.onerror = () => reject(operation.error);
  });
}

function write(db, value, replace) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    const store = tx.objectStore(STORE);
    const previous = store.get('current');
    previous.onsuccess = () => {
      if (replace) store.delete('backup');
      else if (previous.result) store.put(previous.result, 'backup');
      store.put(value, 'current');
    };
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error || new Error('Écriture annulée.'));
    tx.onerror = () => reject(tx.error);
  });
}

export async function makeStorage(catalog, notify) {
  let db;
  let state;
  let local = false;
  try {
    db = await open();
    db.onversionchange = () => db.close();
    for (const key of ['current', 'backup']) {
      try {
        const candidate = await read(db, key);
        if (candidate == null) continue;
        state = validateSave(candidate, catalog);
        if (key === 'backup') notify('La sauvegarde précédente a été récupérée.');
        break;
      } catch {
        if (key === 'backup') notify('La sauvegarde locale est illisible. Tu peux importer un fichier.');
      }
    }
  } catch {
    try {
      local = true;
      const candidate = localStorage.getItem(NAME);
      if (candidate) state = validateSave(JSON.parse(candidate), catalog);
    } catch {
      notify('Le stockage local est indisponible. Garde une copie depuis les paramètres.');
    }
  }
  let queue = Promise.resolve();
  return {
    state: state ?? newSave(),
    save(next, { replace = false } = {}) {
      const snapshot = JSON.parse(JSON.stringify(next));
      queue = queue.catch(() => {}).then(async () => {
        if (db) await write(db, snapshot, replace);
        else if (local) localStorage.setItem(NAME, JSON.stringify(snapshot));
        else throw new Error('Stockage indisponible.');
      });
      return queue;
    },
    flush: () => queue,
  };
}
