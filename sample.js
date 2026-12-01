/* Mindora : données d'exemple.
   Elles sont ajoutées une seule fois, au premier lancement, et marquées « Exemple ».
   On peut les supprimer comme n'importe quel paquet ou cours. */
(function (M) {
  'use strict';

  const CARDS = [
    ['Capitale du Sénégal ?', 'Dakar'],
    ['Capitale du Mali ?', 'Bamako'],
    ['Capitale du Burkina Faso ?', 'Ouagadougou'],
    ['Capitale du Niger ?', 'Niamey'],
    ['Capitale de la Guinée ?', 'Conakry'],
    ['Capitale de la Gambie ?', 'Banjul'],
    ['Capitale de la Mauritanie ?', 'Nouakchott'],
    ['Capitale du Togo ?', 'Lomé'],
    ['Capitale du Ghana ?', 'Accra'],
    ['Capitale du Nigeria ?', 'Abuja', 'Lagos est la plus grande ville du pays.'],
    ['Capitale de la Côte d’Ivoire ?', 'Yamoussoukro', 'Abidjan est la plus grande ville du pays.'],
    ['Capitale du Bénin ?', 'Porto-Novo', 'Le gouvernement siège à Cotonou.'],
    ['Capitale de la Sierra Leone ?', 'Freetown'],
    ['Capitale du Liberia ?', 'Monrovia'],
    ['Capitale de la Guinée-Bissau ?', 'Bissau'],
    ['Capitale du Cap-Vert ?', 'Praia'],
  ];

  const NOTE = 'La répétition espacée est une méthode de révision qui consiste à revoir une information à des intervalles de plus en plus longs. ' +
    'Elle s’appuie sur la courbe de l’oubli, décrite par le psychologue Hermann Ebbinghaus à la fin du XIXe siècle. ' +
    'Sans révision, la mémoire d’une information s’affaiblit rapidement dans les jours qui suivent son apprentissage. ' +
    'Chaque révision réussie ralentit cet oubli et permet d’attendre plus longtemps avant la révision suivante.\n\n' +
    'Les applications de fiches utilisent des algorithmes comme SM-2 pour calculer la date de la prochaine révision. ' +
    'Si la réponse est correcte, l’intervalle augmente ; si elle est fausse, la fiche revient dès le lendemain. ' +
    'Il vaut mieux réviser un peu chaque jour que beaucoup la veille de l’examen. ' +
    'Se tester activement, au lieu de relire, renforce aussi la mémorisation.';

  function add() {
    const S = M.store, now = Date.now();
    const deck = S.put('decks', { name: 'Exemple : capitales d’Afrique de l’Ouest', createdAt: now, sample: true });
    CARDS.forEach(([front, back, hint], i) => S.put('cards', {
      deckId: deck.id, front, back, hint: hint || '', createdAt: now + i,
      due: null, interval: 0, ease: 2.5, reps: 0, lapses: 0, lastReview: null, introduced: null,
    }));
    S.put('notes', { title: 'Exemple : la répétition espacée', text: NOTE, updatedAt: now, sample: true });
    return deck;
  }

  function seedOnce() {
    if (M.store.meta.seeded) return;
    add();
    M.store.setMeta('seeded', true);
  }

  M.sample = { add, seedOnce };
})(window.M = window.M || {});
