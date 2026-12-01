/* Mindora : démarrage et navigation.
   Chaque écran a une adresse (#accueil, #paquet-xxx, #cours, #progres…) : le bouton « retour » du téléphone fonctionne. */
(function (M) {
  'use strict';
  const { h, icon } = M.ui;
  const S = M.store;
  M.cleanup = [];   // fonctions à lancer quand on quitte un écran

  const TABS = [['accueil', 'Accueil', 'home'], ['paquets', 'Paquets', 'layers'], ['cours', 'Cours', 'book'], ['quiz', 'Quiz', 'quiz'], ['progres', 'Progrès', 'chart']];
  const TAB_OF = { accueil: 'accueil', reviser: 'accueil', paquets: 'paquets', paquet: 'paquets', cours: 'cours', quiz: 'quiz', progres: 'progres' };
  const ROUTES = {
    accueil: () => M.views.home(),
    reviser: (a) => M.views.review(a),
    paquets: () => M.views.decks(),
    paquet: (a) => M.views.deck(a),
    cours: (a) => (a ? M.views.note(a) : M.views.notes()),
    quiz: (a) => M.views.quiz(a),
    progres: () => M.views.progress(),
    reglages: () => M.views.settings(),
  };

  // Thème : « automatique » suit le téléphone ; clair/sombre forcent l'un des deux.
  let themeSetHere = false;
  M.applyTheme = function () {
    const t = S.prefs().theme, root = document.documentElement;
    if (t === 'light' || t === 'dark') { root.setAttribute('data-theme', t); themeSetHere = true; }
    else if (themeSetHere) { root.removeAttribute('data-theme'); themeSetHere = false; }
  };

  function parseHash() {
    let raw = '';
    try { raw = decodeURIComponent(location.hash.slice(1)); } catch (e) { raw = ''; }
    const i = raw.indexOf('-');
    return i < 0 ? { name: raw || 'accueil', arg: '' } : { name: raw.slice(0, i), arg: raw.slice(i + 1) };
  }

  M.render = function () {
    for (const f of M.cleanup.splice(0)) { try { f(); } catch (e) { console.error(e); } }
    const { name, arg } = parseHash();
    const view = document.getElementById('view');
    let node;
    try {
      node = (ROUTES[name] || ROUTES.accueil)(arg);
    } catch (e) {
      console.error(e);
      node = M.ui.emptyState('Oups, une erreur est survenue', 'Retourne à l’accueil et réessaie. Tes données ne sont pas perdues.', h('a', { class: 'btn primary', href: '#accueil' }, 'Retour à l’accueil'));
    }
    view.replaceChildren(node);
    for (const a of document.querySelectorAll('#tabbar a')) {
      const on = a.dataset.tab === TAB_OF[name];
      a.classList.toggle('active', on);
      if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    }
    window.scrollTo(0, 0);
    view.focus({ preventScroll: true });
  };

  function showBanner(msg) {
    const b = document.getElementById('banner');
    b.textContent = msg;
    b.hidden = false;
  }

  async function boot() {
    S.loadPrefs();
    M.applyTheme();
    document.getElementById('tabbar').replaceChildren(...TABS.map(([key, label, ic]) =>
      h('a', { href: '#' + key, 'data-tab': key, class: 'tab' }, icon(ic, 22), h('span', null, label))));
    document.getElementById('settings-link').append(icon('sliders', 22));
    S.onProblem(showBanner);
    await S.init();
    M.sample.seedOnce();
    window.addEventListener('hashchange', M.render);
    M.render();
  }
  boot();
})(window.M = window.M || {});
