// Liste an einem Projekt (Grundgarderobe): was man hat, wird abgehakt; „Fehlt mir“ ist der Einkaufszettel.
(function (root) {
  const KU = root.KU;
  const { h, oeffne, schliesse } = KU.dom;
  const app = () => KU.app;
  const ui = () => KU.uiSeiten;
  let fehlt = false;

  function fenster(id) {
    const el = h('div', { class: 'grundliste', 'data-ruhig': true });
    const tun = fn => { app().aendern(st => fn(st, app().jetzt())); zeigen(); };
    function zeigen() {
      const p = KU.stuecke.finde(app().state, id), { da, von } = KU.projekte.listeStand(p), l = p.liste.filter(x => !fehlt || !x.da);
      const gruppen = [...new Set(l.map(x => x.gruppe || ''))];
      el.replaceChildren(h('p', { class: 'leise' }, da + ' von ' + von + ' hast du'), h('div', { class: 'balken' }, h('div', { style: { width: (von ? da / von * 100 : 0) + '%', background: 'var(--matcha)' } })),
        p.farben ? h('div', { class: 'farbfaecher' }, p.farben.map(f => h('span', {}, h('i', { style: { background: f.farbe } }), f.name))) : '', p.notiz ? h('p', { class: 'projekt-notiz' }, p.notiz) : '',
        ui().chips([[false, 'Alles'], [true, 'Fehlt mir']], w => w === fehlt, w => { fehlt = w; zeigen(); }),
        ...gruppen.flatMap(g => [g ? h('h4', {}, g) : null, ...l.filter(x => (x.gruppe || '') === g).map(x => h('div', { class: 'plan-zeile' + (x.da ? ' da' : '') },
          h('button', { class: 'kreis-knopf klein' + (x.da ? ' an' : ''), style: { '--f': 'var(--matcha)' }, 'aria-pressed': String(!!x.da), 'aria-label': 'Habe ich: ' + x.text, onclick: () => tun((st, j) => KU.projekte.listeHaken(st, id, x.id, j)) }, x.da ? '✓' : ''),
          h('div', { class: 'grund-text' }, x.text, x.tipp ? h('small', {}, x.tipp) : null),
          h('button', { class: 'q-mehr', 'aria-label': x.text + ' von der Liste nehmen', title: 'Brauche ich nicht', onclick: () => tun((st, j) => KU.projekte.listeWeg(st, id, x.id, j)) }, '×')))]).filter(Boolean),
        l.length ? '' : h('p', { class: 'leise' }, 'Nichts mehr offen.'),
        ui().dazuFeld('liste-' + id, 'Etwas ergänzen', t => tun((st, j) => KU.projekte.listeDazu(st, id, t, j))));
    }
    zeigen();
    oeffne([el, h('div', { class: 'reihe-knoepfe' }, h('span', { class: 'dehnen' }), h('button', { class: 'knopf', onclick: schliesse }, 'Fertig'))], KU.stuecke.finde(app().state, id).titel);
  }

  root.KU.uiListe = { fenster };
})(typeof globalThis !== 'undefined' ? globalThis : this);
