/* Mindora : logique pure (sans écran).
   Dates, répétition espacée SM-2, file de révision, quiz, résumé par extraction,
   import de fiches et statistiques. Ce fichier peut aussi être testé avec Node. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else (root.M = root.M || {}).logic = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // ---------- Dates : on travaille avec le jour local, au format AAAA-MM-JJ ----------
  const pad = (n) => String(n).padStart(2, '0');
  const dayStr = (d) => { d = d || new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  const parseDay = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };
  const addDays = (s, n) => { const d = parseDay(s); d.setDate(d.getDate() + n); return dayStr(d); };
  const diffDays = (a, b) => Math.round((parseDay(a) - parseDay(b)) / 86400000);

  // ---------- Répétition espacée : algorithme SM-2 ----------
  const MATURE_DAYS = 21; // une fiche est « acquise » quand son intervalle atteint 21 jours
  const GRADES = [
    { key: 'again', label: 'À revoir', q: 1 },
    { key: 'hard', label: 'Difficile', q: 3 },
    { key: 'good', label: 'Bien', q: 4 },
    { key: 'easy', label: 'Facile', q: 5 },
  ];

  /* q = note de 0 à 5. Sous 3 : la fiche repart de zéro et revient demain.
     À partir de 3 : 1 jour, puis 6 jours, puis intervalle × facilité. */
  function schedule(card, q, today) {
    let reps = card.reps || 0, interval = card.interval || 0, ease = card.ease || 2.5, lapses = card.lapses || 0;
    if (q < 3) {
      reps = 0; interval = 1; lapses += 1;
    } else {
      interval = reps === 0 ? 1 : reps === 1 ? 6 : Math.max(1, Math.round(interval * ease));
      reps += 1;
      ease = Math.max(1.3, ease + 0.1 - (5 - q) * (0.08 + (5 - q) * 0.02));
    }
    return { reps, interval, ease: Math.round(ease * 100) / 100, lapses, due: addDays(today, interval) };
  }

  function fmtInterval(days) {
    if (days <= 0) return 'maintenant';
    if (days === 1) return 'demain';
    if (days < 30) return days + ' j';
    if (days < 365) return Math.round(days / 30) + ' mois';
    const y = Math.round((days / 365) * 10) / 10;
    return String(y).replace('.', ',') + (y >= 2 ? ' ans' : ' an');
  }

  // ---------- File de révision ----------
  const dueCards = (cards, today) => cards.filter((c) => c.due && c.due <= today);
  const newCards = (cards) => cards.filter((c) => !c.due);

  /* pool = fiches à étudier, all = toutes les fiches (la limite de nouvelles fiches est globale). */
  function buildQueue(pool, all, today, newPerDay) {
    const due = dueCards(pool, today).sort((a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : 0));
    const introduced = all.filter((c) => c.introduced === today).length;
    const room = Math.max(0, newPerDay - introduced);
    const fresh = newCards(pool).sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0)).slice(0, room);
    return due.concat(fresh);
  }

  function maturity(cards) {
    let nouvelles = 0, apprentissage = 0, acquises = 0;
    for (const c of cards) {
      if (!c.due) nouvelles++;
      else if ((c.interval || 0) >= MATURE_DAYS) acquises++;
      else apprentissage++;
    }
    return { nouvelles, apprentissage, acquises };
  }

  // ---------- Quiz à choix multiples, fabriqué à partir des fiches ----------
  function shuffle(arr, rng) {
    rng = rng || Math.random;
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  const norm = (s) => String(s).trim().toLowerCase();
  const distinctBacks = (cards) => new Set(cards.map((c) => norm(c.back))).size;
  const canQuiz = (cards) => distinctBacks(cards) >= 4;

  function makeQuiz(cards, n, rng) {
    const pool = shuffle(cards, rng).slice(0, n);
    const backs = [...new Map(cards.map((c) => [norm(c.back), c.back])).values()];
    return pool.map((c) => {
      const wrong = shuffle(backs.filter((b) => norm(b) !== norm(c.back)), rng).slice(0, 3);
      const options = shuffle([c.back, ...wrong], rng);
      return { cardId: c.id, question: c.front, options, answer: options.indexOf(c.back) };
    });
  }

  // ---------- Import de fiches : une fiche par ligne « question :: réponse » ----------
  function parseCards(text) {
    const cards = [];
    let skipped = 0;
    for (const raw of String(text).replace(/\r/g, '').split('\n')) {
      const line = raw.trim();
      if (!line) continue;
      let front = '', back = '';
      for (const sep of ['::', '\t', ';']) {
        const i = line.indexOf(sep);
        if (i > 0) { front = line.slice(0, i).trim(); back = line.slice(i + sep.length).trim(); break; }
      }
      if (front && back) cards.push({ front, back }); else skipped++;
    }
    return { cards, skipped };
  }

  // ---------- Résumé par extraction (ce n'est pas de l'IA) ----------
  // Principe : on compte les mots importants du texte, puis on garde les phrases qui en contiennent le plus.
  const strip = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '');
  const STOP = new Set(strip(('a ai as au aux avec avoir ce ces cet cette ceci cela ça celui celle ceux celles chaque comme comment dans de des du donc dont ' +
    'elle elles en encore entre est et étaient était étant été être eu eux fait faire fois il ils je la le les leur leurs lui ma mais me même mes moi mon ne ni nos notre nous ' +
    'on ont ou où par parce pas peu peut plus pour pourquoi quand que quel quelle quelles quels qui sa sans se ses si sont sous sur ta te tes toi ton tous tout toute toutes très tu ' +
    'un une vos votre vous y aussi ainsi alors après avant bien cependant déjà puis selon sera seront soit tandis suis es sommes êtes avons avez ici là c d j l m n s t qu lors lorsque ' +
    'vers chez depuis pendant afin car or sinon dès peuvent faut doit doivent permet permettent ensuite quelques autres autre autres plusieurs notamment').toLowerCase()).split(' '));
  const words = (text) => text.toLowerCase().match(/[a-zà-öø-ÿœæ0-9]+/g) || [];
  const stem = (w) => (w.length > 4 ? w.replace(/(s|x)$/, '') : w);
  const isContent = (n) => n.length >= 3 && !STOP.has(n) && !/^\d+$/.test(n);

  function sentences(text) {
    const out = [];
    for (const line of String(text).replace(/\r/g, '').split(/\n+/)) {
      const prot = line.trim()
        .replace(/\b(M|Mme|Mlle|Dr|Pr|St|Ste|cf|env|vs|art|fig)\./g, '$1\u0001')   // abréviations
        .replace(/(\d)\.(\d)/g, '$1\u0001$2');                                      // nombres décimaux
      if (!prot) continue;
      for (const part of prot.match(/[^.!?…]+[.!?…]*\s*/g) || []) {
        const s = part.replace(/\u0001/g, '.').trim();
        if (s) out.push(s);
      }
    }
    return out;
  }

  function summarize(text, count) {
    const sents = sentences(text).filter((s) => words(s).filter((w) => isContent(strip(w))).length >= 3);
    const freq = new Map(), forms = new Map();
    for (const w of words(text)) {
      const n = strip(w);
      if (!isContent(n)) continue;
      const k = stem(n);
      freq.set(k, (freq.get(k) || 0) + 1);
      const f = forms.get(k) || new Map();
      f.set(w, (f.get(w) || 0) + 1);
      forms.set(k, f);
    }
    let max = 1;
    for (const v of freq.values()) if (v > max) max = v;
    const scored = sents.map((s, i) => {
      const ks = words(s).map(strip).filter(isContent).map(stem);
      const sum = ks.reduce((a, k) => a + (freq.get(k) || 0) / max, 0);
      let score = sum / Math.pow(ks.length || 1, 0.75);
      if (i === 0) score *= 1.15;              // la première phrase pose souvent le sujet
      if (ks.length > 40) score *= 0.7;        // on évite les phrases interminables
      return { i, s, score };
    });
    const n = Math.max(1, Math.min(count || 3, scored.length));
    const summary = scored.slice().sort((a, b) => b.score - a.score).slice(0, n).sort((a, b) => a.i - b.i).map((x) => x.s);
    const keywords = [...freq.entries()]
      .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))
      .slice(0, 8)
      .map(([k, c]) => ({ word: [...forms.get(k).entries()].sort((a, b) => b[1] - a[1])[0][0], count: c }));
    return { summary, keywords, sentenceCount: sents.length };
  }

  const wordCount = (text) => (String(text).match(/\S+/g) || []).length;

  // ---------- Statistiques ----------
  function streak(daySet, today) {
    let d = daySet.has(today) ? today : addDays(today, -1), n = 0;
    while (daySet.has(d)) { n++; d = addDays(d, -1); }
    return n;
  }
  const lastDays = (n, today) => Array.from({ length: n }, (_, i) => addDays(today, i - (n - 1)));
  function countBy(items, key) {
    const m = new Map();
    for (const it of items) m.set(it[key], (m.get(it[key]) || 0) + 1);
    return m;
  }
  function niceMax(v) {
    for (const s of [5, 10, 20, 30, 50, 100, 200, 500, 1000, 2000, 5000]) if (v <= s) return s;
    return Math.ceil(v / 1000) * 1000;
  }

  return {
    dayStr, parseDay, addDays, diffDays, MATURE_DAYS, GRADES, schedule, fmtInterval,
    dueCards, newCards, buildQueue, maturity, shuffle, canQuiz, makeQuiz, parseCards,
    sentences, summarize, wordCount, streak, lastDays, countBy, niceMax,
  };
});
