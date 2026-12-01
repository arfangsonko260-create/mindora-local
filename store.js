/* Mindora : stockage.
   - Les données (paquets, fiches, cours, historique) sont dans IndexedDB, la base de données du navigateur.
   - Les préférences (objectif du jour, thème…) sont dans localStorage.
   - Si le navigateur refuse le stockage, l'appli continue en mémoire et prévient l'utilisateur.
   L'appli lit toujours la copie en mémoire (M.store.state) ; chaque modification est écrite dans IndexedDB. */
(function (M) {
  'use strict';

  const DB_NAME = 'mindora-local', DB_VERSION = 1;
  const STORES = ['decks', 'cards', 'notes', 'reviews', 'quizzes'];
  const state = { decks: [], cards: [], notes: [], reviews: [], quizzes: [] };
  const meta = {};
  let db = null, mode = 'memory', problem = '', onProblem = () => {};

  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const wrap = (req) => new Promise((ok, ko) => { req.onsuccess = () => ok(req.result); req.onerror = () => ko(req.error); });

  function open() {
    return new Promise((ok, ko) => {
      if (typeof indexedDB === 'undefined') return ko(new Error('IndexedDB indisponible'));
      let req;
      try { req = indexedDB.open(DB_NAME, DB_VERSION); } catch (e) { return ko(e); }
      req.onupgradeneeded = () => {
        for (const s of STORES) if (!req.result.objectStoreNames.contains(s)) req.result.createObjectStore(s, { keyPath: 'id' });
        if (!req.result.objectStoreNames.contains('meta')) req.result.createObjectStore('meta', { keyPath: 'key' });
      };
      req.onsuccess = () => ok(req.result);
      req.onerror = () => ko(req.error);
      req.onblocked = () => ko(new Error('Base de données bloquée'));
    });
  }

  async function init() {
    try {
      db = await Promise.race([open(), new Promise((_, ko) => setTimeout(() => ko(new Error('délai dépassé')), 3000))]);
      for (const s of STORES) state[s] = await wrap(db.transaction(s).objectStore(s).getAll());
      for (const row of await wrap(db.transaction('meta').objectStore('meta').getAll())) meta[row.key] = row.value;
      mode = 'indexeddb';
    } catch (e) { fallback(); }
    return mode;
  }

  function fallback() {
    db = null; mode = 'memory';
    problem = 'Ce navigateur ne permet pas la sauvegarde automatique : tes données seront perdues à la fermeture. Exporte une sauvegarde dans Réglages.';
    onProblem(problem);
  }

  function write(store, fn) {
    if (!db) return;
    try {
      const tx = db.transaction(store, 'readwrite');
      tx.onabort = fallback;
      fn(tx.objectStore(store));
    } catch (e) { fallback(); }
  }

  function put(store, obj) {
    if (!obj.id) obj.id = uid();
    const arr = state[store], i = arr.findIndex((o) => o.id === obj.id);
    if (i >= 0) arr[i] = obj; else arr.push(obj);
    write(store, (os) => os.put(obj));
    return obj;
  }

  function remove(store, id) {
    const i = state[store].findIndex((o) => o.id === id);
    if (i >= 0) state[store].splice(i, 1);
    write(store, (os) => os.delete(id));
  }

  function removeDeck(id) {
    for (const c of state.cards.filter((c) => c.deckId === id)) remove('cards', c.id);
    remove('decks', id);
  }

  function setMeta(key, value) { meta[key] = value; write('meta', (os) => os.put({ key, value })); }

  /* Remplace tout le contenu d'un seul coup. C'est une seule transaction IndexedDB : tout ou rien,
     donc jamais de sauvegarde à moitié restaurée si l'appli se ferme au mauvais moment.
     Le repère « seeded » évite que les exemples reviennent après un effacement. */
  function replaceAll(data) {
    for (const s of STORES) state[s] = data && Array.isArray(data[s]) ? data[s].slice() : [];
    for (const k of Object.keys(meta)) delete meta[k];
    meta.seeded = true;
    if (!db) return;
    try {
      const names = [...STORES, 'meta'];
      const tx = db.transaction(names, 'readwrite');
      tx.onabort = fallback;
      for (const s of names) tx.objectStore(s).clear();
      for (const s of STORES) for (const o of state[s]) tx.objectStore(s).put(o);
      tx.objectStore('meta').put({ key: 'seeded', value: true });
    } catch (e) { fallback(); }
  }
  const clearAll = () => replaceAll(null);

  // ---------- Sauvegarde / restauration ----------
  function exportData() {
    const out = { app: 'mindora-local', version: 1, exportedAt: new Date().toISOString() };
    for (const s of STORES) out[s] = state[s];
    return out;
  }

  function checkImport(obj) {
    if (!obj || obj.app !== 'mindora-local') throw new Error('Ce texte n’est pas une sauvegarde Mindora.');
    for (const s of STORES) if (!Array.isArray(obj[s])) throw new Error('Sauvegarde incomplète : la partie « ' + s + ' » manque.');
    const str = (v) => typeof v === 'string';
    const rules = {
      decks: (o) => str(o.name), cards: (o) => str(o.front) && str(o.back) && str(o.deckId),
      notes: (o) => str(o.title) && str(o.text), reviews: (o) => str(o.day) && str(o.cardId), quizzes: (o) => str(o.day),
    };
    for (const s of STORES) for (const o of obj[s]) if (!o || !str(o.id) || !rules[s](o)) throw new Error('Sauvegarde abîmée dans la partie « ' + s + ' ».');
  }

  function importData(obj) {
    checkImport(obj);
    replaceAll(obj);
  }

  // ---------- Préférences (localStorage) ----------
  const PREF_KEY = 'mindora.prefs', DEFAULTS = { goal: 20, newPerDay: 10, theme: 'auto' };
  let prefs = { ...DEFAULTS };
  const clamp = (v, lo, hi, d) => { v = Math.round(Number(v)); return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d; };
  const clean = (p) => ({
    goal: clamp(p.goal, 1, 500, DEFAULTS.goal),
    newPerDay: clamp(p.newPerDay, 0, 200, DEFAULTS.newPerDay),
    theme: ['auto', 'light', 'dark'].includes(p.theme) ? p.theme : 'auto',
  });
  function loadPrefs() {
    try { prefs = clean({ ...DEFAULTS, ...JSON.parse(localStorage.getItem(PREF_KEY) || '{}') }); } catch (e) { prefs = { ...DEFAULTS }; }
  }
  function savePrefs(p) {
    prefs = clean({ ...prefs, ...p });
    try { localStorage.setItem(PREF_KEY, JSON.stringify(prefs)); } catch (e) { /* tant pis : valable jusqu'à la fermeture */ }
    return prefs;
  }

  M.store = {
    state, meta, init, put, remove, removeDeck, setMeta, clearAll, exportData, importData,
    prefs: () => prefs, loadPrefs, savePrefs, mode: () => mode, problem: () => problem,
    onProblem: (f) => { onProblem = f; if (problem) f(problem); },
  };
})(window.M = window.M || {});
