// Suchen und Filtern auf den Sammelseiten: ein Knopf, dahinter ein Fenster mit höchstens vier Feldern. Gewählt steht auf dem Knopf, das ✕ daneben räumt auf.
(function (root) {
  const KU = root.KU;
  const { h, oeffne, schliesse } = KU.dom;
  const app = () => KU.app;
  const SYM = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M7 12h10M10 17h4"/></svg>';
  const kurz = t => t.replace(/^\u2003/, '').replace(/ · \d+$/, '');

  // felder: [{id, name, werte: [[wert, text]…]}]; was: 'Film' / 'Filme'; zahl: () => wie viele gerade passen
  function knopf(wahl, felder, [einer, viele], zahl) {
    const an = KU.filtern.aktiv(wahl), zeichnen = () => app().zeichnen();
    const text = [wahl.suche.trim() ? '„' + wahl.suche.trim() + '“' : null, ...felder.filter(f => wahl[f.id]).map(f => kurz((f.werte.find(w => w[0] === wahl[f.id]) || ['', '?'])[1]))].filter(Boolean).join(', ');
    const leeren = () => { for (const k of Object.keys(wahl)) wahl[k] = ''; };
    function oeffnen() {
      const fertig = h('button', { class: 'knopf haupt', type: 'button', onclick: schliesse }), stand = () => { const n = zahl(); fertig.textContent = n ? n + ' ' + (n === 1 ? einer : viele) + ' zeigen' : 'Nichts gefunden'; };
      const suche = h('input', { type: 'search', value: wahl.suche, placeholder: 'Titel oder Stichwort', enterkeyhint: 'search', oninput: () => { wahl.suche = suche.value; zeichnen(); stand(); }, onkeydown: e => { if (e.key === 'Enter') schliesse(); } });
      const waehler = felder.map(f => h('label', { class: 'feld' }, h('span', {}, f.name), h('select', { onchange: e => { wahl[f.id] = e.target.value; zeichnen(); stand(); } }, [['', 'Egal'], ...f.werte].map(([w, t]) => h('option', { value: w, selected: wahl[f.id] === w }, t)))));
      stand();
      oeffne(h('div', { 'data-ruhig': true, 'data-sofort': true }, h('label', { class: 'feld' }, h('span', {}, 'Suchen'), suche), waehler,
        h('div', { class: 'reihe-knoepfe' }, h('button', { class: 'link', type: 'button', onclick: () => { leeren(); schliesse(); zeichnen(); } }, 'Zurücksetzen'), h('span', { class: 'dehnen' }), fertig)), 'Suchen und filtern');
    }
    return h('div', { class: 'filter-paar' }, h('button', { class: 'filter-knopf' + (an ? ' an' : ''), type: 'button', 'aria-label': an ? 'Filter: ' + text : 'Suchen und filtern', onclick: oeffnen }, h('span', { class: 'filter-bild', html: SYM }), h('span', { class: 'filter-text' }, an ? text : 'Filtern')),
      an ? h('button', { class: 'filter-weg', type: 'button', 'aria-label': 'Filter aufheben', onclick: () => { leeren(); zeichnen(); } }, '✕') : null);
  }

  root.KU.uiFilter = { knopf };
})(typeof globalThis !== 'undefined' ? globalThis : this);
