// Wasserzähler auf Heute: ein Glas, das sich mit jedem Tipp füllt. Auf dem Wasser geht nach und nach eine Seerose auf.
(function (root) {
  const KU = root.KU;
  const { h } = KU.dom;
  const app = () => KU.app;
  const W = () => KU.wasser;
  const OBEN = 34, UNTEN = 140; // Wasserspiegel im Bild: volles und leeres Glas
  let zuletzt = null; // {tag, anteil}: von dort steigt das Wasser

  // Eine Seerose von der Seite; auf = 0 (Knospe) bis 1 (offen)
  function rose(auf) {
    const blatt = (grad, laenge, breite, farbe) => '<path transform="rotate(' + (grad * (0.12 + 0.88 * auf)).toFixed(1) + ')" d="M0 0C' + -breite + ' ' + -laenge * 0.35 + ' ' + -breite * 0.8 + ' ' + -laenge * 0.8 + ' 0 ' + -laenge + 'C' + breite * 0.8 + ' ' + -laenge * 0.8 + ' ' + breite + ' ' + -laenge * 0.35 + ' 0 0z" fill="' + farbe + '"/>';
    return '<ellipse cx="-9" cy="1.500" rx="17" ry="3.400" fill="#5d8f5a"/><ellipse cx="13" cy="2.500" rx="13" ry="2.700" fill="#4b7b4e"/>' +
      '<g transform="scale(' + (0.62 + 0.38 * auf).toFixed(2) + ')">' + [[-74, 19, 5], [74, 19, 5], [-50, 23, 6], [50, 23, 6]].map(([g, l, b]) => blatt(g, l, b, '#e295ac')).join('') +
      (auf > 0.6 ? '<circle cy="-9" r="4.500" fill="#f2c763"/>' : '') + [[-27, 24, 6.500], [27, 24, 6.500], [0, 23, 6.500]].map(([g, l, b]) => blatt(g, l * (auf > 0.6 && !g ? 0.72 : 1), b, g ? '#f0b2c2' : '#f8d3dc')).join('') + '</g>';
  }

  const welle = (y, hoch) => 'M-120 ' + y + [0, 1, 2, 3, 4, 5].map(() => 'q15 ' + -hoch + ' 30 0t30 0').join('') + 'V170H-120z';
  function glas(auf) {
    return '<svg viewBox="0 0 120 152" aria-hidden="true"><defs><clipPath id="glas-innen"><path d="M15 10L24.500 131Q25.500 141 36 141H84Q94.500 141 95.500 131L105 10z"/></clipPath>' +
      '<linearGradient id="glas-wasser" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--wasser-hell)"/><stop offset="1" stop-color="var(--wasser-tief)"/></linearGradient></defs>' +
      '<path d="M12 7L22 132Q23.500 145 36 145H84Q96.500 145 98 132L108 7" fill="var(--glas)" stroke="none"/>' +
      '<g clip-path="url(#glas-innen)"><g class="glas-stand"><path class="glas-welle hinten" d="' + welle(0, 5) + '"/><path class="glas-welle vorn" d="' + welle(2, 4) + '"/></g></g>' +
      '<g class="glas-stand"><g class="glas-rose" transform="translate(60 4) scale(1.45)">' + rose(auf) + '</g></g>' +
      '<path d="M12 7L22 132Q23.500 145 36 145H84Q96.500 145 98 132L108 7" fill="none" stroke="var(--glas-rand)" stroke-width="2.500" stroke-linecap="round" stroke-linejoin="round"/><path d="M24 24L31 112" stroke="#fff" stroke-opacity=".28" stroke-width="3.500" stroke-linecap="round"/></svg>';
  }

  function zielFenster() {
    const z = W().ziel(app().state);
    KU.dom.oeffne([h('p', { class: 'leise' }, 'Ein Glas sind 0,25 Liter.'), h('div', { class: 'wahl' }, W().ZIELE.map(n => h('button', { class: 'wahl-knopf' + (n === z ? ' an' : ''), onclick: () => { KU.dom.schliesse(); app().aendern(s => W().zielSetzen(s, n, app().jetzt())); } },
      h('strong', {}, n + ' Gläser'), h('span', {}, W().liter(n) + ' Liter'))))], 'Wie viel willst du am Tag trinken?');
  }

  function karte(tag) {
    const s = app().state;
    if (!W().da(s)) return null;
    const n = W().glaeser(s, tag), z = W().ziel(s), anteil = Math.min(1, n / z), fertig = n >= z, stunde = KU.zeit.tagUndStunde(app().jetzt()).stunde;
    const um = d => app().aendern(st => W().dazu(st, tag, d, app().jetzt()));
    const bild = h('button', { class: 'glas' + (n ? '' : ' leer') + (fertig ? ' voll' : ''), 'aria-label': 'Ein Glas getrunken', onclick: () => um(1), html: glas(anteil) });
    const hoehe = a => bild.style.setProperty('--stand', (UNTEN - a * (UNTEN - OBEN)).toFixed(1) + 'px');
    const vorher = zuletzt && zuletzt.tag === tag ? zuletzt.anteil : anteil;
    zuletzt = { tag, anteil };
    hoehe(vorher);
    if (vorher !== anteil) requestAnimationFrame(() => requestAnimationFrame(() => hoehe(anteil)));
    const satz = fertig ? 'Geschafft. Deine Seerose blüht.' : n < W().bisJetzt(s, stunde) ? 'Jetzt wäre ein Glas gut.' : n ? W().liter(n) + ' von ' + W().liter(z) + ' Litern' : 'Tipp aufs Glas, wenn du eins getrunken hast.';
    return h('div', { class: 'karte wasser-karte', role: 'group', 'aria-label': 'Wasser' }, bild,
      h('div', { class: 'wasser-text' }, h('span', { class: 'wasser-name' }, 'Wasser'),
        h('button', { class: 'wasser-zahl', 'aria-label': n + ' von ' + z + ' Gläsern, Ziel ändern', onclick: zielFenster }, h('strong', {}, String(n)), ' von ' + z + ' Gläsern'),
        h('span', { class: 'wasser-satz', 'aria-live': 'polite' }, satz),
        h('div', { class: 'wasser-woche', 'aria-hidden': 'true' }, W().woche(s, tag).map(x => h('span', { class: (x.geschafft ? 'voll' : '') + (x.tag === tag ? ' heute' : '') }, h('i', { style: { '--a': Math.min(100, Math.round((x.n / z) * 100)) + '%' } }), KU.zeit.wochentagName(x.tag).slice(0, 2))))),
      h('div', { class: 'wasser-knoepfe' }, h('button', { class: 'knopf haupt', 'aria-label': 'Ein Glas dazu', onclick: () => um(1) }, '＋', h('span', {}, ' Glas')),
        n ? h('button', { class: 'knopf rund', 'aria-label': 'Ein Glas weniger', onclick: () => um(-1) }, '−') : null));
  }

  root.KU.uiWasser = { karte, glas, OBEN, UNTEN }; // glas: auch für die Bilder des Widgets (tools/widget-glas.html)
})(typeof globalThis !== 'undefined' ? globalThis : this);
