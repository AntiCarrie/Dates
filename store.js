// Speicher auf dem iPhone. Fuer OneDrive spaeter wird nur diese Datei erweitert.
const Store = (() => {
  let db;
  const open = () => db || (db = new Promise((ok, no) => {
    const r = indexedDB.open('dates-app', 1);
    r.onupgradeneeded = () => ['photos', 'dates', 'dishes'].forEach(n =>
      r.result.createObjectStore(n, { keyPath: 'id' }));
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  }));
  const run = async (name, mode, fn) => {
    const d = await open();
    return new Promise((ok, no) => {
      const t = d.transaction(name, mode);
      const req = fn(t.objectStore(name));
      t.oncomplete = () => ok(req.result);
      t.onerror = t.onabort = () => no(t.error);
    });
  };
  const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  return {
    newId,
    all: n => run(n, 'readonly', s => s.getAll()),
    keys: n => run(n, 'readonly', s => s.getAllKeys()),
    get: (n, id) => run(n, 'readonly', s => s.get(id)),
    put: (n, v) => run(n, 'readwrite', s => s.put(v)),
    remove: (n, id) => run(n, 'readwrite', s => s.delete(id)),
  };
})();
