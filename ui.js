/* Mindora : petits outils d'affichage (création d'éléments, icônes, messages, boutons de confirmation).
   Tout le texte saisi par l'utilisateur est inséré comme du texte, jamais comme du HTML. */
(function (M) {
  'use strict';
  const SVG_NS = 'http://www.w3.org/2000/svg';

  function append(el, kids) {
    for (const k of kids.flat(Infinity)) {
      if (k == null || k === false) continue;
      el.append(k instanceof Node ? k : document.createTextNode(String(k)));
    }
  }

  // h('button', { class: 'btn', onclick: fn }, 'Texte') -> un élément HTML
  function h(tag, props, ...kids) {
    const el = document.createElement(tag);
    const late = {};
    for (const [k, v] of Object.entries(props || {})) {
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'value' || k === 'checked' || k === 'disabled' || k === 'selected') late[k] = v;
      else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? '' : v);
    }
    append(el, kids);
    Object.assign(el, late);   // value / disabled après les enfants (utile pour <select>)
    return el;
  }

  function svg(tag, attrs, ...kids) {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs || {})) if (v != null && v !== false) el.setAttribute(k, v);
    append(el, kids);
    return el;
  }

  const ICONS = {
    home: ['M3 11l9-8 9 8', 'M5 10v10h5v-6h4v6h5V10'],
    layers: ['M12 3l9 5-9 5-9-5z', 'M3 13l9 5 9-5'],
    book: ['M5 4h13a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H7a2 2 0 0 1-2-2z', 'M9 8h6', 'M9 12h6'],
    quiz: ['M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z', 'M9.6 9.3a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1.1 1-1.1 1.7', 'M12 17.2h.01'],
    chart: ['M5 20v-9', 'M12 20V4', 'M19 20v-6'],
    sliders: ['M4 7h9', 'M17 7h3', 'M4 17h3', 'M11 17h9', 'M15 5v4', 'M9 15v4'],
    back: ['M15 5l-7 7 7 7'],
    check: ['M5 12.5l4.5 4.5L19 7.5'],
    cross: ['M6 6l12 12', 'M18 6L6 18'],
    chev: ['M9 5l7 7-7 7'],
    plus: ['M12 5v14', 'M5 12h14'],
  };
  function icon(name, size) {
    return svg('svg', {
      viewBox: '0 0 24 24', width: size || 22, height: size || 22, fill: 'none', stroke: 'currentColor',
      'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true', class: 'icon',
    }, ICONS[name].map((d) => svg('path', { d })));
  }

  // ---------- Message court en bas de l'écran ----------
  let toastTimer = 0;
  function toast(msg) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 3400);
  }

  // Bouton en deux temps : un premier appui demande confirmation, le second exécute l'action.
  function confirmButton(label, confirmLabel, onConfirm, cls) {
    let armed = false, timer = 0;
    const b = h('button', { type: 'button', class: 'btn ' + (cls || 'ghost') }, label);
    function reset() { armed = false; b.textContent = label; b.classList.remove('danger'); }
    b.addEventListener('click', () => {
      if (!armed) { armed = true; b.textContent = confirmLabel; b.classList.add('danger'); timer = setTimeout(reset, 4000); return; }
      clearTimeout(timer); reset(); onConfirm();
    });
    return b;
  }

  // ---------- Petits formats ----------
  const plural = (n, one, many) => (n > 1 ? many : one);
  const fr = (day, opts) => M.logic.parseDay(day).toLocaleDateString('fr-FR', opts);
  const longDate = (day) => fr(day, { weekday: 'long', day: 'numeric', month: 'long' });
  const shortDate = (day) => fr(day, { day: 'numeric', month: 'short' });
  const pill = (text, kind) => h('span', { class: 'pill' + (kind ? ' ' + kind : '') }, text);
  const field = (label, control, hint) => h('label', { class: 'field' }, h('span', { class: 'label' }, label), control, hint ? h('span', { class: 'hint' }, hint) : null);

  function emptyState(title, text, action) {
    return h('div', { class: 'card empty' }, h('h2', null, title), text ? h('p', { class: 'muted' }, text) : null, action || null);
  }

  // Barre de progression (la largeur est posée par le code, pas écrite dans le HTML)
  function meter(value, max, label) {
    const bar = h('i');
    bar.style.width = Math.max(0, Math.min(100, (100 * value) / Math.max(1, max))) + '%';
    return h('div', {
      class: 'meter', role: 'progressbar', 'aria-label': label,
      'aria-valuemin': 0, 'aria-valuemax': max, 'aria-valuenow': Math.min(value, max),
    }, bar);
  }

  const tile = (label, value) => h('div', { class: 'tile' }, h('span', { class: 'num' }, value), h('span', { class: 'label' }, label));

  // ---------- Fichiers et presse-papiers ----------
  function download(filename, text, type) {
    const url = URL.createObjectURL(new Blob([text], { type: type || 'text/plain' }));
    const a = h('a', { href: url, download: filename });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
  }
  async function copyText(text) {
    try { await navigator.clipboard.writeText(text); return true; } catch (e) { return false; }
  }
  function readFile(file) {
    return new Promise((ok, ko) => {
      const r = new FileReader();
      r.onload = () => ok(String(r.result));
      r.onerror = () => ko(r.error);
      r.readAsText(file, 'UTF-8');
    });
  }

  M.ui = { h, svg, icon, toast, confirmButton, plural, longDate, shortDate, pill, field, emptyState, meter, tile, download, copyText, readFile };
})(window.M = window.M || {});
