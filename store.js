// Gemeinsamer Speicher bei Supabase. Dieser Schluessel darf oeffentlich sein,
// geschuetzt wird alles durch Login und die Regeln aus setup.sql.
const SUPABASE_URL = 'https://xonqqgjvssbnfjfzotno.supabase.co';
const SUPABASE_KEY = 'sb_publishable_JMZzVGRYEpGnCjKoqKKBsA_TNuhwhed';

const Store = (() => {
  const KIND = { photos: 'photo', dates: 'date', dishes: 'dish' };
  const SESSION = 'dates-session';
  const read = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
  const write = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  let session = read(SESSION), refreshing = null, db;

  /* ----- Zwischenspeicher auf dem iPhone ----- */
  const open = () => db || (db = new Promise((ok, no) => {
    const r = indexedDB.open('dates-app', 2);
    r.onupgradeneeded = () => ['photos', 'dates', 'dishes', 'cache'].forEach(n => {
      if (!r.result.objectStoreNames.contains(n)) r.result.createObjectStore(n, { keyPath: 'id' });
    });
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  }));
  const local = async (name, mode, fn) => {
    const d = await open();
    return new Promise((ok, no) => {
      const t = d.transaction(name, mode);
      const req = fn(t.objectStore(name));
      t.oncomplete = () => ok(req.result);
      t.onerror = t.onabort = () => no(t.error);
    });
  };

  /* ----- Anmeldung ----- */
  async function token(grant, body) {
    const r = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=${grant}`, {
      method: 'POST', headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (!r.ok) { const e = new Error('auth'); e.status = r.status; throw e; }
    const d = await r.json();
    session = { access: d.access_token, refresh: d.refresh_token, until: Date.now() + d.expires_in * 1000 };
    write(SESSION, session);
  }
  function logout() { session = null; write(SESSION, null); Store.onLogout(); }
  async function fresh() {
    if (!session) throw new Error('Bitte neu anmelden.');
    if (Date.now() < session.until - 60000) return;
    refreshing = refreshing || token('refresh_token', { refresh_token: session.refresh })
      .catch(e => { if (e.status === 400 || e.status === 401) logout(); throw e; })
      .finally(() => { refreshing = null; });
    await refreshing;
  }
  async function api(path, options = {}) {
    await fresh();
    const r = await fetch(SUPABASE_URL + path, { ...options,
      headers: { apikey: SUPABASE_KEY, Authorization: 'Bearer ' + session.access, ...options.headers } });
    if (!r.ok) {
      const e = new Error(`Server-Fehler ${r.status}: ${(await r.text()).slice(0, 160)}`);
      e.status = r.status; throw e;
    }
    return r;
  }

  /* ----- Listen ----- */
  async function all(name) {
    const key = 'dates-list-' + name;
    try {
      const rows = [];
      for (;;) { // der Server liefert hoechstens 1000 Zeilen auf einmal
        const part = await (await api(`/rest/v1/items?kind=eq.${KIND[name]}&select=id,text,done&order=id&limit=1000&offset=${rows.length}`)).json();
        rows.push(...part);
        if (part.length < 1000) break;
      }
      write(key, rows);
      return rows;
    } catch (e) {
      if (e instanceof TypeError && read(key)) return read(key); // ohne Internet: letzter Stand
      throw e;
    }
  }
  const save = (name, v) => api('/rest/v1/items?on_conflict=id', {
    method: 'POST', headers: { 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify({ id: v.id, kind: KIND[name], text: v.text || '', done: v.done || 0 }) });

  /* ----- Bilder ----- */
  const upload = (path, blob) => api('/storage/v1/object/photos/' + path, {
    method: 'POST', headers: { 'Content-Type': 'image/jpeg', 'x-upsert': 'true' }, body: blob });
  async function addPhoto(p) {
    await upload(`full/${p.id}.jpg`, p.full);
    await upload(`thumb/${p.id}.jpg`, p.thumb);
    await save('photos', { id: p.id });
    await local('cache', 'readwrite', s => s.put({ id: 'thumb/' + p.id, blob: p.thumb }));
  }
  async function image(size, id) {
    const key = `${size}/${id}`;
    const hit = await local('cache', 'readonly', s => s.get(key));
    if (hit) return hit.blob;
    const blob = await (await api(`/storage/v1/object/authenticated/photos/${key}.jpg`)).blob();
    await local('cache', 'readwrite', s => s.put({ id: key, blob })).catch(() => {});
    return blob;
  }
  async function remove(name, id) {
    await api('/rest/v1/items?id=eq.' + encodeURIComponent(id), { method: 'DELETE' });
    if (name !== 'photos') return;
    await api('/storage/v1/object/photos', { method: 'DELETE', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prefixes: [`full/${id}.jpg`, `thumb/${id}.jpg`] }) });
    for (const size of ['full', 'thumb']) await local('cache', 'readwrite', s => s.delete(`${size}/${id}`));
  }

  // Was vor dem Login nur auf dem iPhone lag, einmalig hochladen
  async function migrate() {
    for (const name of ['photos', 'dates', 'dishes']) {
      for (const v of await local(name, 'readonly', s => s.getAll())) {
        await (name === 'photos' ? addPhoto(v) : save(name, v));
        await local(name, 'readwrite', s => s.delete(v.id));
      }
    }
  }

  return {
    onLogout: () => {},
    loggedIn: () => !!session,
    login: (email, password) => token('password', { email, password }),
    isMember: async () => (await (await api('/rest/v1/rpc/is_member', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })).json()) === true,
    logout, all, addPhoto, image, remove, migrate,
    put: save,
    newId: () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8),
  };
})();
