/* Mindora : écrans Cours (résumé), Progrès et Réglages. */
(function (M) {
  'use strict';
  const { h, svg, icon, toast, confirmButton, plural, shortDate, pill, field, emptyState, tile, download, copyText, readFile } = M.ui;
  const L = M.logic, S = M.store;

  const today = () => L.dayStr();
  const link = (href, cls, ...kids) => h('a', { href, class: cls }, ...kids);
  const deckName = (id) => { const d = S.state.decks.find((x) => x.id === id); return d ? d.name : 'Paquet supprimé'; };
  const fiches = (n) => n + ' ' + plural(n, 'fiche', 'fiches');

  // ---------- Liste des cours ----------
  function notes() {
    const input = h('input', { id: 'note-title', type: 'text', maxlength: 80, placeholder: 'Titre du cours, par exemple : Chapitre 2, la photosynthèse', 'aria-label': 'Titre du nouveau cours', autocomplete: 'off', required: true });
    const form = h('form', {
      class: 'row-form',
      onsubmit: (e) => {
        e.preventDefault();
        const title = input.value.trim();
        if (!title) return;
        const n = S.put('notes', { title, text: '', updatedAt: Date.now() });
        location.hash = '#cours-' + n.id;
      },
    }, input, h('button', { class: 'btn primary', type: 'submit' }, 'Créer'));
    const list = S.state.notes.slice().sort((a, b) => b.updatedAt - a.updatedAt);
    return h('div', { class: 'stack' },
      h('h1', null, 'Mes cours'),
      h('p', { class: 'muted' }, 'Colle ou importe un texte de cours (fichier .txt ou .md). Mindora en tire un résumé et les mots importants.'),
      form,
      list.length
        ? h('div', { class: 'list' }, list.map((n) => h('a', { class: 'listitem', href: '#cours-' + n.id },
          h('span', { class: 'grow' }, h('strong', null, n.title), n.sample ? ' ' : null, n.sample ? pill('Exemple') : null,
            h('span', { class: 'sub' }, L.wordCount(n.text) + ' mots · ' + shortDate(L.dayStr(new Date(n.updatedAt))))),
          icon('chev', 18))))
        : emptyState('Aucun cours', 'Crée un cours avec le champ ci-dessus.'));
  }

  // ---------- Un cours : texte, import, résumé ----------
  function note(id) {
    const n0 = S.state.notes.find((x) => x.id === id);
    if (!n0) return emptyState('Introuvable', 'Ce cours n’existe plus.', link('#cours', 'btn primary', 'Voir mes cours'));

    const title = h('input', { id: 'note-name', type: 'text', maxlength: 80, value: n0.title, 'aria-label': 'Titre du cours' });
    const text = h('textarea', { id: 'note-text', rows: 14, placeholder: 'Colle ici ton cours…', 'aria-label': 'Texte du cours' });
    text.value = n0.text;
    const info = h('p', { class: 'muted' });
    const saved = h('span', { class: 'muted', role: 'status' });
    let timer = 0;

    function count() {
      const w = L.wordCount(text.value);
      info.textContent = w + ' ' + plural(w, 'mot', 'mots') + (w ? ' · lecture ≈ ' + Math.max(1, Math.round(w / 200)) + ' min' : '');
    }
    function save() {
      clearTimeout(timer); timer = 0;
      const cur = S.state.notes.find((x) => x.id === id);
      if (!cur) return;
      S.put('notes', { ...cur, title: title.value.trim() || 'Sans titre', text: text.value, updatedAt: Date.now() });
      saved.textContent = 'Enregistré';
    }
    function later() { saved.textContent = ''; clearTimeout(timer); timer = setTimeout(save, 600); count(); }
    text.addEventListener('input', later);
    title.addEventListener('input', later);
    M.cleanup.push(() => { if (timer) save(); });   // on n'oublie pas la dernière frappe en quittant l'écran

    const file = h('input', {
      id: 'note-file', type: 'file', accept: '.txt,.md,text/plain,text/markdown', class: 'sr-only',
      onchange: async (e) => {
        const f = e.target.files[0];
        e.target.value = '';
        if (!f) return;
        if (f.size > 2e6) { toast('Fichier trop gros (2 Mo au maximum).'); return; }
        try {
          const t = await readFile(f);
          text.value = text.value.trim() ? text.value.replace(/\s+$/, '') + '\n\n' + t : t;
          save(); count();
          toast('Fichier importé');
        } catch (err) { toast('Impossible de lire ce fichier.'); }
      },
    });

    const rangeLabel = h('span', { class: 'label' }, 'Phrases à garder : 3');
    const range = h('input', { id: 'sum-count', type: 'range', min: 1, max: 10, value: 3, 'aria-label': 'Nombre de phrases du résumé' });
    range.addEventListener('input', () => { rangeLabel.textContent = 'Phrases à garder : ' + range.value; });
    const out = h('div', { class: 'stack tight', 'aria-live': 'polite' });

    function summarize() {
      const r = L.summarize(text.value, Number(range.value));
      if (!r.summary.length) {
        out.replaceChildren(h('p', { class: 'muted' }, 'Le texte est trop court pour être résumé. Colle au moins quelques phrases.'));
        return;
      }
      out.replaceChildren(
        h('h3', null, 'Résumé'),
        h('ol', { class: 'sumlist' }, r.summary.map((s) => h('li', null, s))),
        h('h3', null, 'Mots importants'),
        h('div', { class: 'chips' }, r.keywords.map((k) => h('span', { class: 'chip' }, k.word, h('small', null, ' ×' + k.count)))),
        h('div', { class: 'row' }, h('button', {
          class: 'btn', type: 'button',
          onclick: async () => toast((await copyText(r.summary.join('\n'))) ? 'Résumé copié' : 'Copie impossible : sélectionne le texte à la main.'),
        }, 'Copier le résumé')),
        h('p', { class: 'hint' }, 'Résumé automatique : Mindora garde les phrases qui contiennent le plus de mots importants. Ce n’est pas de l’intelligence artificielle : relis-le toujours avec ton cours.'));
    }

    count();
    return h('div', { class: 'stack' },
      link('#cours', 'backlink', icon('back', 18), 'Cours'),
      h('div', { class: 'stack tight' },
        field('Titre', title), field('Texte du cours', text), info,
        h('div', { class: 'row between wrap' }, h('div', { class: 'row' }, file, h('label', { class: 'btn', for: 'note-file' }, 'Importer un fichier texte')), saved)),
      h('section', { class: 'card stack tight' },
        h('h2', null, 'Résumer ce cours'),
        h('label', { class: 'field', for: 'sum-count' }, rangeLabel, range),
        h('button', { class: 'btn primary', type: 'button', onclick: summarize }, 'Résumer'),
        out),
      confirmButton('Supprimer ce cours', 'Confirmer la suppression', () => {
        clearTimeout(timer); timer = 0;
        S.remove('notes', id);
        toast('Cours supprimé');
        location.hash = '#cours';
      }, 'ghost'));
  }

  // ---------- Progression ----------
  function chart(days, byDay, goal, t) {
    const W = 340, H = 160, left = 30, right = 6, top = 18, bottom = 28;
    const base = H - bottom, plotH = base - top, slot = (W - left - right) / days.length, bw = Math.min(14, slot * 0.62);
    const counts = days.map((d) => byDay.get(d) || 0);
    const ymax = L.niceMax(Math.max(1, ...counts));
    const y = (v) => top + plotH * (1 - v / ymax);
    const label = 'Révisions par jour sur les 14 derniers jours : ' + days.map((d, i) => shortDate(d) + ' ' + counts[i]).join(', ');
    const parts = [];
    [0, ymax / 2, ymax].forEach((v) => {
      parts.push(svg('line', { class: 'grid', x1: left, x2: W - right, y1: y(v), y2: y(v) }));
      parts.push(svg('text', { class: 'tick', x: left - 5, y: y(v) + 3, 'text-anchor': 'end' }, String(Math.round(v * 10) / 10)));
    });
    if (goal <= ymax) {
      parts.push(svg('line', { class: 'goal', x1: left, x2: W - right, y1: y(goal), y2: y(goal) }));
    }
    days.forEach((d, i) => {
      const cx = left + slot * i + slot / 2, v = counts[i], isToday = d === t;
      if (v > 0) {
        parts.push(svg('rect', { class: 'bar' + (isToday ? ' today' : ''), x: cx - bw / 2, y: y(v), width: bw, height: base - y(v), rx: 2 }));
        parts.push(svg('text', { class: 'val', x: cx, y: y(v) - 3, 'text-anchor': 'middle' }, String(v)));
      }
      parts.push(svg('text', { class: 'tick' + (isToday ? ' now' : ''), x: cx, y: H - 10, 'text-anchor': 'middle' }, String(L.parseDay(d).getDate())));
    });
    return svg('svg', { class: 'chart', viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': label }, parts);
  }

  function maturityBar(m, total) {
    if (!total) return h('p', { class: 'muted' }, 'Pas encore de fiches.');
    const parts = [['nouvelles', 'Nouvelles', m.nouvelles], ['apprentissage', 'En apprentissage', m.apprentissage], ['acquises', 'Acquises (21 jours et plus)', m.acquises]];
    const bar = h('div', { class: 'stackbar', role: 'img', 'aria-label': parts.map(([, l, v]) => l + ' : ' + v).join(', ') },
      parts.map(([k, , v]) => { if (!v) return null; const s = h('span', { class: 'seg ' + k }); s.style.flexGrow = String(v); return s; }));
    const legend = h('ul', { class: 'legend' }, parts.map(([k, l, v]) => h('li', null, h('span', { class: 'dot ' + k }), l + ' : ' + v)));
    return h('div', { class: 'stack tight' }, bar, legend);
  }

  function progress() {
    const t = today(), p = S.prefs(), R = S.state.reviews, cards = S.state.cards;
    const byDay = L.countBy(R, 'day');
    const week = R.filter((r) => r.day >= L.addDays(t, -6));
    const rate = week.length ? Math.round((100 * week.filter((r) => r.q >= 3).length) / week.length) : null;
    const m = L.maturity(cards);
    const streak = L.streak(new Set(R.map((r) => r.day)), t);

    const perDeck = S.state.decks.length
      ? h('section', { class: 'stack tight' }, h('h2', null, 'Par paquet'),
        h('div', { class: 'list' }, S.state.decks.map((d) => {
          const cs = S.state.cards.filter((c) => c.deckId === d.id), dm = L.maturity(cs);
          const pct = cs.length ? Math.round((100 * dm.acquises) / cs.length) : 0;
          return h('a', { class: 'listitem', href: '#paquet-' + d.id },
            h('span', { class: 'grow' }, h('strong', null, d.name), h('span', { class: 'sub' }, fiches(cs.length) + ' · ' + dm.acquises + ' ' + plural(dm.acquises, 'acquise', 'acquises') + ' (' + pct + ' %)')),
            icon('chev', 18));
        })))
      : null;

    const quizzes = S.state.quizzes.slice(-6).reverse();
    const perQuiz = quizzes.length
      ? h('section', { class: 'stack tight' }, h('h2', null, 'Derniers quiz'),
        h('div', { class: 'list' }, quizzes.map((q) => h('div', { class: 'listitem' },
          h('span', { class: 'grow' }, h('strong', null, q.deckId ? deckName(q.deckId) : 'Tous mes paquets'), h('span', { class: 'sub' }, shortDate(q.day))),
          h('strong', { class: 'num' }, q.score + ' / ' + q.total)))))
      : null;

    return h('div', { class: 'stack' },
      h('h1', null, 'Ma progression'),
      h('div', { class: 'tiles' },
        tile('Aujourd’hui', (byDay.get(t) || 0) + ' / ' + p.goal),
        tile('Série', streak + ' ' + plural(streak, 'jour', 'jours')),
        tile('Réussite sur 7 jours', rate == null ? '–' : rate + ' %'),
        tile('Fiches acquises', m.acquises + ' / ' + cards.length)),
      h('section', { class: 'card stack tight' }, h('h2', null, 'Révisions des 14 derniers jours'), chart(L.lastDays(14, t), byDay, p.goal, t),
        h('p', { class: 'hint' }, 'La ligne pointillée marque ton objectif quotidien quand il rentre dans le graphique.')),
      h('section', { class: 'card stack tight' }, h('h2', null, 'Où en sont tes fiches'), maturityBar(m, cards.length)),
      perDeck, perQuiz);
  }

  // ---------- Réglages ----------
  function settings() {
    const p = S.prefs();
    const goal = h('input', { id: 'pref-goal', type: 'number', min: 1, max: 500, inputmode: 'numeric', value: p.goal });
    const newN = h('input', { id: 'pref-new', type: 'number', min: 0, max: 200, inputmode: 'numeric', value: p.newPerDay });
    const theme = h('select', { id: 'pref-theme' }, [['auto', 'Automatique (comme le téléphone)'], ['light', 'Clair'], ['dark', 'Sombre']].map(([v, l]) => h('option', { value: v }, l)));
    theme.value = p.theme;
    const saveBtn = h('button', {
      class: 'btn primary', type: 'button',
      onclick: () => {
        const q = S.savePrefs({ goal: goal.value, newPerDay: newN.value, theme: theme.value });
        goal.value = q.goal; newN.value = q.newPerDay;
        M.applyTheme();
        toast('Réglages enregistrés');
      },
    }, 'Enregistrer les réglages');

    const area = h('textarea', { id: 'backup-text', rows: 5, placeholder: 'Colle ici le texte d’une sauvegarde Mindora pour la restaurer', 'aria-label': 'Texte de sauvegarde' });
    const fileIn = h('input', {
      id: 'backup-file', type: 'file', accept: '.json,application/json', class: 'sr-only',
      onchange: async (e) => {
        const f = e.target.files[0];
        e.target.value = '';
        if (!f) return;
        if (f.size > 20e6) { toast('Fichier trop gros.'); return; }
        try { area.value = await readFile(f); toast('Fichier lu. Appuie sur « Restaurer » pour l’appliquer.'); } catch (err) { toast('Impossible de lire ce fichier.'); }
      },
    });
    const exportBtn = h('button', {
      class: 'btn primary', type: 'button',
      onclick: () => {
        download('mindora-sauvegarde-' + today() + '.json', JSON.stringify(S.exportData(), null, 1), 'application/json');
        toast('Sauvegarde exportée. Si le téléchargement est bloqué, utilise « Copier le texte ».');
      },
    }, 'Exporter un fichier');
    const copyBtn = h('button', {
      class: 'btn', type: 'button',
      onclick: async () => {
        const json = JSON.stringify(S.exportData());
        if (await copyText(json)) toast('Sauvegarde copiée : colle-la dans une note ou un message à toi-même.');
        else { area.value = json; area.select(); toast('Copie impossible : sélectionne le texte affiché et copie-le.'); }
      },
    }, 'Copier le texte');
    const restoreBtn = confirmButton('Restaurer cette sauvegarde', 'Confirmer : remplace tout', () => {
      try { S.importData(JSON.parse(area.value)); area.value = ''; toast('Sauvegarde restaurée.'); M.render(); }
      catch (e) { toast(e instanceof SyntaxError ? 'Ce texte n’est pas lisible : il est incomplet ou modifié.' : e.message); }
    }, 'ghost');

    const active = S.mode() === 'indexeddb';
    return h('div', { class: 'stack' },
      link('#accueil', 'backlink', icon('back', 18), 'Accueil'),
      h('h1', null, 'Réglages'),
      h('section', { class: 'card stack tight' }, h('h2', null, 'Étude'),
        field('Objectif du jour (fiches revues)', goal), field('Nouvelles fiches par jour', newN, 'Les fiches jamais vues arrivent au compte-gouttes pour ne pas t’assommer.'),
        field('Thème', theme), saveBtn),
      h('section', { class: 'card stack tight' }, h('h2', null, 'Sauvegarde'),
        h('p', { class: active ? 'status ok' : 'status warn' }, active ? 'Sauvegarde automatique active dans ce navigateur.' : 'Sauvegarde automatique indisponible : exporte tes données régulièrement.'),
        h('p', { class: 'muted' }, 'Tes données restent sur cet appareil. Exporte-les pour les garder en sécurité ou les passer sur un autre appareil.'),
        h('div', { class: 'row' }, exportBtn, copyBtn),
        area,
        h('div', { class: 'row' }, fileIn, h('label', { class: 'btn', for: 'backup-file' }, 'Choisir un fichier'), restoreBtn)),
      h('section', { class: 'card stack tight' }, h('h2', null, 'Données'),
        h('div', { class: 'row' },
          h('button', { class: 'btn ghost', type: 'button', onclick: () => { M.sample.add(); toast('Exemples ajoutés'); } }, 'Ajouter les exemples'),
          confirmButton('Tout effacer', 'Confirmer : tout effacer', () => { S.clearAll(); toast('Toutes les données ont été effacées.'); M.render(); }, 'ghost'))),
      h('details', { class: 'card' }, h('summary', null, 'À propos de Mindora'),
        h('div', { class: 'stack tight pad-top' },
          h('p', null, 'Mindora local, version 1.0. Fonctionne sans compte et sans connexion une fois la page chargée.'),
          h('p', null, 'Les révisions utilisent l’algorithme SM-2 : une fiche réussie revient après 1 jour, puis 6 jours, puis l’intervalle est multiplié par un coefficient propre à la fiche. Une fiche ratée revient demain.'),
          h('p', null, 'Cette version ne contient ni assistant IA, ni lecture de PDF ou d’images, ni import YouTube. Rien de cela n’est simulé.'))));
  }

  M.views = Object.assign(M.views || {}, { notes, note, progress, settings });
})(window.M = window.M || {});
