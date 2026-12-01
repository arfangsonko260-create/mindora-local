/* Mindora : écrans d'étude. Accueil, paquets, fiches, séance de révision et quiz. */
(function (M) {
  'use strict';
  const { h, icon, toast, confirmButton, plural, longDate, shortDate, pill, field, emptyState, meter, tile } = M.ui;
  const L = M.logic, S = M.store;

  const today = () => L.dayStr();
  const cardsOf = (deckId) => S.state.cards.filter((c) => c.deckId === deckId);
  const deckOf = (id) => S.state.decks.find((d) => d.id === id);
  const deckName = (id) => (deckOf(id) || {}).name || 'Paquet supprimé';
  const link = (href, cls, ...kids) => h('a', { href, class: cls }, ...kids);
  const blankCard = (deckId, front, back, hint, createdAt) => ({
    deckId, front, back, hint: hint || '', createdAt, due: null, interval: 0, ease: 2.5, reps: 0, lapses: 0, lastReview: null, introduced: null,
  });
  const notFound = () => emptyState('Introuvable', 'Ce paquet n’existe plus.', link('#paquets', 'btn primary', 'Voir mes paquets'));

  function deckLine(d) {
    const cs = cardsOf(d.id), due = L.dueCards(cs, today()).length;
    return h('a', { class: 'listitem', href: '#paquet-' + d.id },
      h('span', { class: 'grow' },
        h('strong', null, d.name), d.sample ? ' ' : null, d.sample ? pill('Exemple') : null,
        h('span', { class: 'sub' }, cs.length + ' ' + plural(cs.length, 'fiche', 'fiches') + (due ? ' · ' + due + ' à réviser' : ''))),
      icon('chev', 18));
  }

  // ---------- Accueil ----------
  function home() {
    const t = today(), p = S.prefs(), cards = S.state.cards;
    const queue = L.buildQueue(cards, cards, t, p.newPerDay);
    const dueN = L.dueCards(cards, t).length, newN = queue.length - dueN;
    const done = S.state.reviews.filter((r) => r.day === t).length;
    const streak = L.streak(new Set(S.state.reviews.map((r) => r.day)), t);

    const hero = h('section', { class: 'card hero' },
      h('p', { class: 'eyebrow' }, longDate(t)),
      h('h1', null, queue.length ? queue.length + ' ' + plural(queue.length, 'fiche', 'fiches') + ' à réviser' : 'Rien à réviser pour l’instant'),
      h('p', { class: 'muted' }, queue.length
        ? dueN + ' à revoir · ' + newN + ' ' + plural(newN, 'nouvelle', 'nouvelles')
        : cards.length ? 'Reviens demain, ou ajoute de nouvelles fiches.' : 'Crée un paquet et ajoute tes premières fiches.'),
      queue.length ? link('#reviser', 'btn primary', 'Commencer la séance') : link('#paquets', 'btn primary', cards.length ? 'Voir mes paquets' : 'Créer un paquet'));

    const goal = h('section', { class: 'card stack tight' },
      h('div', { class: 'row between' }, h('h2', null, 'Objectif du jour'), h('strong', { class: 'num' }, done + ' / ' + p.goal)),
      meter(done, p.goal, 'Objectif du jour'),
      h('p', { class: 'muted' }, streak ? 'Série en cours : ' + streak + ' ' + plural(streak, 'jour', 'jours') + ' de suite.' : 'Révise aujourd’hui pour démarrer une série.'));

    const decks = h('section', { class: 'stack tight' },
      h('div', { class: 'row between' }, h('h2', null, 'Mes paquets'), link('#paquets', 'textlink', 'Tout voir')),
      S.state.decks.length
        ? h('div', { class: 'list' }, S.state.decks.slice(0, 5).map(deckLine))
        : emptyState('Aucun paquet', 'Un paquet regroupe des fiches sur un même sujet.', link('#paquets', 'btn primary', 'Créer un paquet')));

    return h('div', { class: 'stack' }, hero, goal, decks);
  }

  // ---------- Liste des paquets ----------
  function decks() {
    const input = h('input', { id: 'deck-name', type: 'text', maxlength: 60, placeholder: 'Nom du paquet, par exemple : Histoire, chapitre 3', 'aria-label': 'Nom du nouveau paquet', autocomplete: 'off', required: true });
    const form = h('form', {
      class: 'row-form',
      onsubmit: (e) => {
        e.preventDefault();
        const name = input.value.trim();
        if (!name) return;
        const d = S.put('decks', { name, createdAt: Date.now() });
        location.hash = '#paquet-' + d.id;
      },
    }, input, h('button', { class: 'btn primary', type: 'submit' }, 'Créer'));
    return h('div', { class: 'stack' },
      h('h1', null, 'Mes paquets'),
      h('p', { class: 'muted' }, 'Un paquet regroupe des fiches sur un même sujet.'),
      form,
      S.state.decks.length ? h('div', { class: 'list' }, S.state.decks.map(deckLine)) : emptyState('Aucun paquet', 'Crée ton premier paquet avec le champ ci-dessus.'));
  }

  // ---------- Un paquet : fiches, ajout, import ----------
  function deck(id) {
    const d = deckOf(id);
    if (!d) return notFound();
    let editId = null;
    const title = h('h1', null, d.name);
    const statsEl = h('div', { class: 'tiles' });
    const listEl = h('div', { class: 'list' });

    const front = h('textarea', { id: 'card-front', rows: 2, placeholder: 'Question ou mot', 'aria-label': 'Recto de la fiche' });
    const back = h('textarea', { id: 'card-back', rows: 2, placeholder: 'Réponse', 'aria-label': 'Verso de la fiche' });
    const hint = h('input', { id: 'card-hint', type: 'text', placeholder: 'Complément affiché avec la réponse (facultatif)', 'aria-label': 'Complément', autocomplete: 'off' });
    const submitBtn = h('button', { class: 'btn primary', type: 'submit' }, 'Ajouter la fiche');
    const cancelBtn = h('button', { class: 'btn ghost', type: 'button', hidden: true, onclick: () => resetForm() }, 'Annuler');

    function resetForm() {
      editId = null;
      front.value = back.value = hint.value = '';
      submitBtn.textContent = 'Ajouter la fiche';
      cancelBtn.hidden = true;
    }
    function edit(c) {
      editId = c.id;
      front.value = c.front; back.value = c.back; hint.value = c.hint || '';
      submitBtn.textContent = 'Enregistrer';
      cancelBtn.hidden = false;
      form.scrollIntoView({ behavior: 'smooth', block: 'center' });
      front.focus();
    }

    const form = h('form', {
      class: 'stack tight',
      onsubmit: (e) => {
        e.preventDefault();
        const f = front.value.trim(), b = back.value.trim();
        if (!f || !b) { toast('Remplis la question et la réponse.'); return; }
        if (editId) {
          const old = S.state.cards.find((c) => c.id === editId);
          S.put('cards', { ...old, front: f, back: b, hint: hint.value.trim() });
          toast('Fiche modifiée');
        } else {
          S.put('cards', blankCard(id, f, b, hint.value.trim(), Date.now()));
          toast('Fiche ajoutée');
        }
        resetForm(); paint(); front.focus();
      },
    }, front, back, hint, h('div', { class: 'row' }, submitBtn, cancelBtn));

    function cardRow(c) {
      const t = today();
      const status = !c.due ? pill('Nouvelle') : c.due <= t ? pill('À revoir', 'warn') : pill('Prochaine : ' + L.fmtInterval(L.diffDays(c.due, t)), 'ok');
      return h('div', { class: 'listitem' },
        h('div', { class: 'grow' },
          h('strong', null, c.front), h('span', { class: 'sub' }, c.back),
          c.hint ? h('span', { class: 'sub' }, 'Complément : ' + c.hint) : null,
          h('span', { class: 'sub' }, status)),
        h('div', { class: 'row-actions' },
          h('button', { class: 'btn ghost small', type: 'button', onclick: () => edit(c) }, 'Modifier'),
          confirmButton('Supprimer', 'Confirmer ?', () => { S.remove('cards', c.id); if (editId === c.id) resetForm(); paint(); toast('Fiche supprimée'); }, 'ghost small')));
    }

    function paint() {
      const cs = cardsOf(id), m = L.maturity(cs);
      statsEl.replaceChildren(tile('Fiches', cs.length), tile('À réviser', L.dueCards(cs, today()).length), tile('Nouvelles', m.nouvelles), tile('Acquises', m.acquises));
      listEl.replaceChildren(...(cs.length ? cs.map(cardRow) : [h('p', { class: 'muted pad' }, 'Aucune fiche pour l’instant.')]));
    }

    const bulk = h('textarea', { id: 'bulk-text', rows: 6, placeholder: 'Capitale du Mali :: Bamako\nCapitale du Niger :: Niamey', 'aria-label': 'Fiches à importer, une par ligne' });
    const bulkBtn = h('button', {
      class: 'btn primary', type: 'button',
      onclick: () => {
        const r = L.parseCards(bulk.value);
        if (!r.cards.length) { toast('Aucune fiche trouvée. Écris une fiche par ligne : question :: réponse'); return; }
        const now = Date.now();
        r.cards.forEach((c, i) => S.put('cards', blankCard(id, c.front, c.back, '', now + i)));
        bulk.value = '';
        paint();
        toast(r.cards.length + ' ' + plural(r.cards.length, 'fiche ajoutée', 'fiches ajoutées') + (r.skipped ? ' · ' + r.skipped + ' ' + plural(r.skipped, 'ligne ignorée', 'lignes ignorées') : ''));
      },
    }, 'Ajouter ces fiches');

    const nameInput = h('input', { id: 'deck-rename', type: 'text', maxlength: 60, value: d.name, 'aria-label': 'Nom du paquet' });
    const options = h('details', { class: 'card' },
      h('summary', null, 'Options du paquet'),
      h('div', { class: 'stack tight pad-top' },
        h('div', { class: 'row-form' }, nameInput, h('button', {
          class: 'btn ghost', type: 'button',
          onclick: () => { const n = nameInput.value.trim(); if (!n) return; S.put('decks', { ...deckOf(id), name: n }); title.textContent = n; toast('Nom modifié'); },
        }, 'Renommer')),
        confirmButton('Supprimer ce paquet et ses fiches', 'Confirmer la suppression', () => { S.removeDeck(id); toast('Paquet supprimé'); location.hash = '#paquets'; }, 'ghost')));

    const root = h('div', { class: 'stack' },
      link('#paquets', 'backlink', icon('back', 18), 'Paquets'),
      h('div', { class: 'row between wrap' }, title, d.sample ? pill('Exemple') : null),
      statsEl,
      h('div', { class: 'row' }, link('#reviser-' + id, 'btn primary', 'Réviser ce paquet'), link('#quiz-' + id, 'btn', 'Faire un quiz')),
      h('section', { class: 'card stack tight' }, h('h2', null, 'Nouvelle fiche'), form),
      h('details', { class: 'card' }, h('summary', null, 'Importer plusieurs fiches'),
        h('div', { class: 'stack tight pad-top' },
          h('p', { class: 'muted' }, 'Une fiche par ligne, au format question :: réponse. Une tabulation ou un point-virgule fonctionne aussi.'),
          bulk, bulkBtn)),
      h('section', { class: 'stack tight' }, h('h2', null, 'Fiches'), listEl),
      options);
    paint();
    return root;
  }

  // ---------- Séance de révision ----------
  function review(deckId) {
    if (deckId && !deckOf(deckId)) return notFound();
    const t = today(), p = S.prefs();
    const pool = deckId ? cardsOf(deckId) : S.state.cards;
    const queue = L.buildQueue(pool, S.state.cards, t, p.newPerDay);
    const total = queue.length, results = [];
    let done = 0, shown = false;
    const root = h('div', { class: 'stack' });
    const backLink = link(deckId ? '#paquet-' + deckId : '#accueil', 'backlink', icon('back', 18), deckId ? 'Paquet' : 'Accueil');

    function reveal() { shown = true; paint(); }

    function grade(q) {
      const card = queue.shift();
      const next = { ...card, ...L.schedule(card, q, t), lastReview: Date.now(), introduced: card.introduced || t };
      S.put('cards', next);
      S.put('reviews', { ts: Date.now(), day: t, cardId: card.id, deckId: card.deckId, q });
      results.push(q);
      if (q < 3) queue.push(next); else done++;   // une fiche ratée revient plus tard dans la séance
      shown = false;
      paint();
    }

    function paint() {
      root.replaceChildren(backLink);
      if (!total) {
        root.append(emptyState('Rien à réviser', 'Toutes les fiches sont à jour. Reviens demain ou ajoute des fiches.', link('#paquets', 'btn primary', 'Voir mes paquets')));
        return;
      }
      if (!queue.length) {
        const good = results.filter((q) => q >= 3).length;
        root.append(h('section', { class: 'card hero' },
          h('p', { class: 'eyebrow' }, 'Séance terminée'),
          h('h1', null, total + ' ' + plural(total, 'fiche revue', 'fiches revues')),
          h('p', { class: 'muted' }, good + ' sur ' + results.length + ' ' + plural(results.length, 'réponse réussie', 'réponses réussies') + '.'),
          h('div', { class: 'row' }, link('#accueil', 'btn primary', 'Retour à l’accueil'), link('#progres', 'btn', 'Voir ma progression'))));
        return;
      }
      const card = queue[0];
      root.append(
        h('div', { class: 'row between muted' }, h('span', null, done + ' / ' + total), h('span', null, queue.length + ' ' + plural(queue.length, 'restante', 'restantes'))),
        meter(done, total, 'Avancement de la séance'),
        h('div', { class: 'card flash' },
          h('p', { class: 'eyebrow' }, deckName(card.deckId)),
          h('p', { class: 'qtext' }, card.front),
          shown ? h('div', { class: 'answer' }, h('p', { class: 'atext' }, card.back), card.hint ? h('p', { class: 'muted' }, card.hint) : null) : null));
      if (!shown) {
        root.append(h('button', { class: 'btn primary big', type: 'button', onclick: reveal }, 'Afficher la réponse'));
      } else {
        root.append(h('div', { class: 'grades' }, L.GRADES.map((g, i) =>
          h('button', { class: 'grade ' + g.key, type: 'button', title: 'Touche ' + (i + 1), onclick: () => grade(g.q) },
            h('strong', null, g.label),
            h('span', null, g.q < 3 ? 'revient ici' : L.fmtInterval(L.schedule(card, g.q, t).interval))))));
      }
    }

    // Clavier (ordinateur) : espace ou entrée pour la réponse, 1 à 4 pour noter
    function onKey(e) {
      if (e.target !== document.body || !queue.length) return;
      if (!shown && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); reveal(); }
      else if (shown && ['1', '2', '3', '4'].includes(e.key)) grade(L.GRADES[Number(e.key) - 1].q);
    }
    document.addEventListener('keydown', onKey);
    M.cleanup.push(() => document.removeEventListener('keydown', onKey));

    paint();
    return root;
  }

  // ---------- Quiz ----------
  function quiz(deckId) {
    const root = h('div', { class: 'stack' });
    let sel = deckId && deckOf(deckId) ? deckId : 'all', n = 10;

    function history() {
      const rows = S.state.quizzes.slice(-5).reverse();
      if (!rows.length) return null;
      return h('section', { class: 'stack tight' }, h('h2', null, 'Derniers quiz'),
        h('div', { class: 'list' }, rows.map((q) => h('div', { class: 'listitem' },
          h('span', { class: 'grow' }, h('strong', null, q.deckId ? deckName(q.deckId) : 'Tous mes paquets'), h('span', { class: 'sub' }, shortDate(q.day))),
          h('strong', { class: 'num' }, q.score + ' / ' + q.total)))));
    }

    function setup() {
      const deckSel = h('select', { id: 'quiz-deck', 'aria-label': 'Paquet', onchange: (e) => { sel = e.target.value; } },
        h('option', { value: 'all' }, 'Tous mes paquets'), S.state.decks.map((d) => h('option', { value: d.id }, d.name)));
      deckSel.value = sel;
      const nSel = h('select', { id: 'quiz-n', 'aria-label': 'Nombre de questions', onchange: (e) => { n = Number(e.target.value); } },
        [5, 10, 15, 20].map((v) => h('option', { value: v }, v + ' questions')));
      nSel.value = String(n);
      root.replaceChildren(
        h('h1', null, 'Quiz'),
        h('p', { class: 'muted' }, 'Des questions à choix multiples fabriquées avec tes fiches. Il faut au moins 4 réponses différentes dans le paquet.'),
        h('div', { class: 'card stack tight' }, field('Paquet', deckSel), field('Nombre de questions', nSel), h('button', { class: 'btn primary', type: 'button', onclick: start }, 'Commencer le quiz')),
        history());
    }

    function start() {
      const cs = sel === 'all' ? S.state.cards : cardsOf(sel);
      if (!L.canQuiz(cs)) { toast('Il faut au moins 4 réponses différentes pour faire un quiz.'); return; }
      play(L.makeQuiz(cs, Math.min(n, cs.length)));
    }

    function play(qs) {
      let i = 0, score = 0;
      const missed = [];

      function end() {
        S.put('quizzes', { ts: Date.now(), day: today(), deckId: sel === 'all' ? null : sel, score, total: qs.length });
        root.replaceChildren(
          h('section', { class: 'card hero' },
            h('p', { class: 'eyebrow' }, 'Quiz terminé'),
            h('h1', null, score + ' / ' + qs.length),
            h('p', { class: 'muted' }, Math.round((100 * score) / qs.length) + ' % de bonnes réponses.'),
            h('div', { class: 'row' }, h('button', { class: 'btn primary', type: 'button', onclick: start }, 'Rejouer'), h('button', { class: 'btn', type: 'button', onclick: setup }, 'Changer de paquet'))),
          missed.length
            ? h('section', { class: 'stack tight' }, h('h2', null, 'À retravailler'),
              h('div', { class: 'list' }, missed.map((q) => h('div', { class: 'listitem' }, h('div', { class: 'grow' }, h('strong', null, q.question), h('span', { class: 'sub' }, q.options[q.answer]))))))
            : h('p', { class: 'muted' }, 'Aucune erreur sur ce quiz.'));
      }

      function ask() {
        const q = qs[i];
        let answered = false;
        const feedback = h('div', { class: 'feedback', role: 'status' });
        const next = h('button', { class: 'btn primary', type: 'button', hidden: true, onclick: () => { i++; if (i < qs.length) ask(); else end(); } },
          i + 1 < qs.length ? 'Question suivante' : 'Voir le score');
        const opts = q.options.map((o, k) => h('button', { type: 'button', class: 'option', onclick: () => choose(k) }, h('span', { class: 'mark' }), h('span', null, o)));

        function choose(k) {
          if (answered) return;
          answered = true;
          const right = k === q.answer;
          if (right) score++; else missed.push(q);
          opts.forEach((b, j) => {
            b.disabled = true;
            if (j === q.answer) { b.classList.add('correct'); b.querySelector('.mark').append(icon('check', 16)); }
            else if (j === k) { b.classList.add('wrong'); b.querySelector('.mark').append(icon('cross', 16)); }
          });
          feedback.textContent = right ? 'Bonne réponse.' : 'Mauvaise réponse. La bonne réponse : ' + q.options[q.answer];
          feedback.className = 'feedback ' + (right ? 'good' : 'bad');
          next.hidden = false;
          next.focus();
        }

        root.replaceChildren(
          h('div', { class: 'row between muted' }, h('span', null, 'Question ' + (i + 1) + ' / ' + qs.length), h('span', null, score + ' ' + plural(score, 'point', 'points'))),
          meter(i, qs.length, 'Avancement du quiz'),
          h('div', { class: 'card' }, h('p', { class: 'qtext' }, q.question)),
          h('div', { class: 'stack tight' }, opts), feedback, next);
      }
      ask();
    }

    setup();
    return root;
  }

  M.views = Object.assign(M.views || {}, { home, decks, deck, review, quiz });
})(window.M = window.M || {});
