const view = document.getElementById('view');
const overlay = document.getElementById('overlay');
const file = document.getElementById('file');
let tab = 'fotos', screen = 'home', urls = [], ringIds = null, token = 0, last = {};

// Kleiner Helfer: Texte immer als Text einsetzen, nie als HTML.
function el(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  Object.assign(e, props);
  e.append(...kids.filter(Boolean));
  return e;
}
const btn = (text, cls, onclick) => el('button', { type: 'button', className: cls, textContent: text, onclick });
const tile = (title, sub, onclick, cls = 'tile') => {
  const b = btn(title, cls, onclick);
  if (sub) b.append(el('small', { textContent: sub }));
  return b;
};
const url = blob => { const u = URL.createObjectURL(blob); urls.push(u); return u; };
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
function pick(list, key) {
  const pool = list.length > 1 ? list.filter(x => x !== last[key]) : list;
  return (last[key] = pool[Math.floor(Math.random() * pool.length)]);
}

function show(newTab, newScreen = 'home') {
  tab = newTab; screen = newScreen;
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
  window.scrollTo(0, 0);
  render();
}
async function render() {
  const mine = ++token;
  if (!Store.loggedIn()) { view.replaceChildren(...loginForm()); return; }
  const nodes = tab === 'fotos' ? await (screen === 'all' ? allPhotos() : photoRing())
    : tab === 'date' ? await checklist('dates', 'Unsere Dates', 'Neue Date-Idee', 'Zufälliges Date wählen')
    : await food();
  if (mine !== token) return;
  view.replaceChildren(...nodes);
  // alte Bild-Adressen freigeben
  const used = new Set([...document.images].map(i => i.src));
  urls = urls.filter(u => used.has(u) || (URL.revokeObjectURL(u), false));
}

/* ---------- Anmeldung ---------- */
function loginForm() {
  const email = el('input', { type: 'email', placeholder: 'E-Mail', autocomplete: 'username', required: true });
  const password = el('input', { type: 'password', placeholder: 'Passwort', autocomplete: 'current-password', required: true });
  const info = el('p', { className: 'hint' });
  const go = el('button', { className: 'primary', textContent: 'Anmelden' });
  const form = el('form', { className: 'login', onsubmit: async e => {
    e.preventDefault();
    go.disabled = true; info.textContent = 'Einen Moment …';
    try {
      await Store.login(email.value.trim(), password.value);
      if (!await Store.isMember()) { Store.logout(); popup(el('h2', { textContent: 'Dieses Konto ist noch nicht freigeschaltet' }), btn('OK', 'primary', close)); return; }
      info.textContent = 'Übertrage vorhandene Daten …';
      await Store.migrate().catch(showError);
      ringIds = null; show('fotos');
    } catch (err) {
      go.disabled = false;
      info.textContent = err.status === 400 ? 'E-Mail oder Passwort stimmt nicht.' : 'Anmeldung nicht möglich. Internet prüfen. ' + err.message;
    }
  } }, email, password, go, info);
  return [el('h1', { textContent: 'Anmelden' }), form];
}

/* ---------- Fotos ---------- */
async function picture(img, id) {
  try { img.src = url(await Store.image('thumb', id)); } catch (e) { img.alt = '?'; }
}
async function photoRing() {
  const keys = (await Store.all('photos')).map(p => p.id);
  if (ringIds) ringIds = ringIds.filter(id => keys.includes(id));
  if (!ringIds || ringIds.length < Math.min(12, keys.length)) ringIds = shuffle(keys).slice(0, 12);
  const orbit = el('div', { id: 'orbit' });
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6;
    const img = ringIds[i] ? el('img', { alt: '' }) : el('span');
    if (ringIds[i]) picture(img, ringIds[i]);
    const slot = el('div', { className: 'slot' }, img);
    slot.style.left = 50 + 40 * Math.sin(a) + '%';
    slot.style.top = 50 - 40 * Math.cos(a) + '%';
    orbit.append(slot);
  }
  const center = btn('Alle Bilder', '', () => show('fotos', 'all'));
  center.id = 'center';
  return [el('div', { id: 'ring' }, orbit, center),
    keys.length ? null : el('p', { className: 'hint', textContent: 'Noch keine Bilder. Tippe auf die Mitte und dann auf das Plus.' }),
    btn('Abmelden', 'quiet', () => Store.logout())].filter(Boolean);
}
async function allPhotos() {
  const ids = (await Store.all('photos')).map(p => p.id).reverse();
  // Vorschaubilder erst laden, wenn sie in die Naehe des Bildschirms kommen
  const seen = new IntersectionObserver(list => list.forEach(x => {
    if (x.isIntersecting) { seen.unobserve(x.target); picture(x.target, x.target.dataset.id); }
  }), { rootMargin: '300px' });
  const grid = el('div', { className: 'photos' }, ...ids.map(id => {
    const img = el('img', { alt: '', onclick: () => openPhoto(id) });
    img.dataset.id = id; seen.observe(img);
    return img;
  }));
  const add = btn('+', 'fab', () => file.click());
  add.setAttribute('aria-label', 'Bilder hinzufügen');
  return [btn('‹ Zurück', 'back', () => show('fotos')), el('h1', { textContent: 'Alle Bilder' }),
    ids.length ? grid : el('p', { className: 'hint', textContent: 'Tippe auf das Plus, um Bilder hinzuzufügen.' }), add];
}
function scale(img, max) {
  const f = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
  const c = el('canvas', { width: Math.round(img.naturalWidth * f), height: Math.round(img.naturalHeight * f) });
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('Bild zu groß')), 'image/jpeg', .85));
}
file.onchange = async () => {
  const files = [...file.files];
  file.value = '';
  let failed = 0;
  for (let i = 0; i < files.length; i++) {
    popup(el('h2', { textContent: `Speichere Bild ${i + 1} von ${files.length}` }));
    const u = URL.createObjectURL(files[i]);
    try {
      const img = new Image(); img.src = u; await img.decode();
      await Store.addPhoto({ id: Store.newId(), full: await scale(img, 1800), thumb: await scale(img, 360) });
    } catch (e) { failed++; }
    URL.revokeObjectURL(u);
  }
  close();
  ringIds = null;
  await render();
  if (failed) popup(el('h2', { textContent: `${failed} Bild(er) konnten nicht gespeichert werden` }), btn('OK', 'primary', close));
};
async function openPhoto(id) {
  popup(el('h2', { textContent: 'Lade …' }));
  let blob;
  try { blob = await Store.image('full', id); } catch (e) { close(); showError(e); return; }
  let sure = false;
  const del = btn('Löschen', 'quiet', async () => {
    if (!sure) { sure = true; del.textContent = 'Wirklich löschen?'; return; }
    await Store.remove('photos', id);
    ringIds = null; close(); render();
  });
  popup(el('img', { src: url(blob), alt: 'Foto' }), btn('Schließen', 'primary', close), del);
}

/* ---------- Popup ---------- */
function popup(...kids) {
  overlay.className = '';
  overlay.replaceChildren(el('div', { className: 'box' }, ...kids));
  overlay.hidden = false;
}
function showError(e) {
  const text = e instanceof TypeError ? 'Keine Verbindung. Bitte Internet prüfen.' : e.message;
  popup(el('p', { textContent: 'Das hat nicht geklappt' }), el('p', { className: 'hint', textContent: text }), btn('OK', 'primary', close));
}
function close() { overlay.hidden = true; overlay.replaceChildren(); }
function result(label, draw) {
  const h = el('h2', { textContent: draw() });
  popup(el('p', { textContent: label }), h,
    btn('Passt!', 'primary', close), btn('Nochmal würfeln', 'quiet', () => h.textContent = draw()));
}

/* ---------- Listen (Dates und Wunschgerichte) ---------- */
async function checklist(store, title, placeholder, randomLabel) {
  const items = [...await Store.all(store)].sort((a, b) => a.done - b.done || a.id.localeCompare(b.id));
  const add = () => {
    const input = el('input', { placeholder, maxLength: 120, enterKeyHint: 'done' });
    const save = async e => {
      e.preventDefault();
      const text = input.value.trim();
      if (!text) { input.focus(); return; }
      await Store.put(store, { id: Store.newId(), text, done: 0 });
      close(); render();
    };
    popup(el('form', { onsubmit: save }, input,
      el('button', { className: 'primary', textContent: 'Speichern' })), btn('Abbrechen', 'quiet', close));
    overlay.className = 'top'; // damit die Tastatur nichts verdeckt
    input.focus();
  };
  const plus = btn('+', 'plus', add);
  plus.setAttribute('aria-label', placeholder);
  const rows = items.map(it => {
    const check = btn(it.done ? '✓' : '', 'check', async () => { await Store.put(store, { ...it, done: it.done ? 0 : 1 }); render(); });
    check.setAttribute('aria-label', 'Abhaken: ' + it.text);
    let sure = false;
    const del = btn('×', 'del', async () => {
      if (!sure) { sure = true; del.textContent = 'Löschen?'; return; }
      await Store.remove(store, it.id); render();
    });
    del.setAttribute('aria-label', 'Löschen: ' + it.text);
    return el('div', { className: it.done ? 'row done' : 'row' }, check, el('span', { className: 'text', textContent: it.text }), del);
  });
  const open = items.filter(i => !i.done).map(i => i.text);
  return [el('div', { className: 'head' }, el('h1', { textContent: title }), plus),
    ...(rows.length ? rows : [el('p', { className: 'hint', textContent: 'Noch leer. Tippe auf das Plus.' })]),
    open.length ? btn(randomLabel, 'primary', () => result('Wie wäre es mit', () => pick(open, store))) : null].filter(Boolean);
}

/* ---------- Essen ---------- */
async function food() {
  const names = Object.keys(COUNTRIES);
  const back = to => btn('‹ Zurück', 'back', () => show('essen', to));
  const h1 = t => el('h1', { textContent: t });
  const dish = (label, list, key) => result(label, () => pick(list, key));
  if (screen === 'cook') return [back('home'), h1('Selber kochen'),
    tile('Länderküche ›', '', () => show('essen', 'cookCountries')),
    el('div', { className: 'grid' }, ...Object.keys(CATEGORIES).map(c => tile(c, '', () => dish(c, CATEGORIES[c], c)))),
    tile('Unsere Wunschgerichte ›', 'Wollen wir mal machen', () => show('essen', 'wishes')),
    btn('Zufällig wählen', 'primary', () => dish('Heute kochen wir', [...Object.values(COUNTRIES), ...Object.values(CATEGORIES)].flat(), 'all'))];
  if (screen === 'cookCountries') return [back('cook'), h1('Länderküche'),
    el('div', { className: 'grid' }, ...names.map(n => tile(n, '', () => dish(n, COUNTRIES[n], n)))),
    btn('Zufälliges Land', 'primary', () => result('Heute kochen wir', () => {
      const n = pick(names, 'land'); return `${n}: ${pick(COUNTRIES[n], n)}`; }))];
  if (screen === 'wishes') return [back('cook'),
    ...await checklist('dishes', 'Unsere Wunschgerichte', 'Neues Gericht', 'Zufälliges Gericht wählen')];
  if (screen === 'out') return [back('home'), h1('Essen gehen'),
    el('div', { className: 'grid' }, ...names.map(n => tile(n, '', () => popup(el('p', { textContent: 'Heute gehen wir essen' }), el('h2', { textContent: n }), btn('Passt!', 'primary', close))))),
    btn('Zufällig wählen', 'primary', () => result('Heute gehen wir essen', () => pick(names, 'out')))];
  return [h1('Was essen wir?'),
    tile('Selber kochen', 'Heute am Herd', () => show('essen', 'cook'), 'tile tall'),
    tile('Essen gehen', 'Heute lassen wir kochen', () => show('essen', 'out'), 'tile tall')];
}

/* ---------- Start ---------- */
document.querySelectorAll('#tabs button').forEach(b => b.onclick = () => show(b.dataset.tab));
window.addEventListener('unhandledrejection', e => showError(e.reason));
Store.onLogout = () => { ringIds = null; close(); render(); };
// Jedes Mal beim Oeffnen: neue Bilder und aktueller Stand der Listen
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && overlay.hidden && Store.loggedIn()) { ringIds = null; render(); }
});
if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
show('fotos');
