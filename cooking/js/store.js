// Everything is saved on the device (IndexedDB), so the app works with no signal.
// Each record carries updatedAt so a cloud sync can be added on top later.

const DB_NAME = 'stovetop';
const DB_VERSION = 1;
let dbPromise;

function db() {
  dbPromise ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const d = req.result;
      if (!d.objectStoreNames.contains('recipes')) d.createObjectStore('recipes', { keyPath: 'id' });
      if (!d.objectStoreNames.contains('meta')) d.createObjectStore('meta');
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

async function tx(store, mode, fn) {
  const d = await db();
  return new Promise((resolve, reject) => {
    const t = d.transaction(store, mode);
    const s = t.objectStore(store);
    let result;
    const r = fn(s);
    if (r && 'onsuccess' in r) r.onsuccess = () => { result = r.result; };
    t.oncomplete = () => resolve(result);
    t.onerror = () => reject(t.error);
  });
}

export const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));

export const recipes = {
  all: () => tx('recipes', 'readonly', (s) => s.getAll()).then((list) => (list || []).filter((r) => !r.deleted)),
  get: (id) => tx('recipes', 'readonly', (s) => s.get(id)),
  async save(r) {
    const rec = { ...r, id: r.id || uid(), updatedAt: Date.now(), createdAt: r.createdAt || Date.now() };
    await tx('recipes', 'readwrite', (s) => s.put(rec));
    return rec;
  },
  // soft delete keeps a tombstone so a future sync knows it was removed
  async remove(id) {
    const r = await recipes.get(id);
    if (r) await tx('recipes', 'readwrite', (s) => s.put({ id, deleted: true, updatedAt: Date.now() }));
  },
};

export const meta = {
  get: (key, fallback) => tx('meta', 'readonly', (s) => s.get(key)).then((v) => v ?? fallback),
  set: (key, value) => tx('meta', 'readwrite', (s) => s.put(value, key)),
};

export async function exportAll() {
  const all = await tx('recipes', 'readonly', (s) => s.getAll());
  return {
    app: 'stovetop', version: 1, exportedAt: new Date().toISOString(),
    recipes: all.filter((r) => !r.deleted),
    plan: await meta.get('plan', {}),
    grocery: await meta.get('grocery', []),
  };
}

export async function importAll(data) {
  if (!data || data.app !== 'stovetop') throw new Error('That file is not a Stovetop backup.');
  for (const r of data.recipes || []) await tx('recipes', 'readwrite', (s) => s.put(r));
  if (data.plan) await meta.set('plan', { ...(await meta.get('plan', {})), ...data.plan });
  if (data.grocery) await meta.set('grocery', data.grocery);
  return (data.recipes || []).length;
}
