// Gemeinsames der Seiten Reisen, Training, Bücher, Haushalt: Reiter, Wege vom Handy dorthin, kleine Bausteine.
(function (root) {
  const KU = root.KU;
  const { h, oeffne, schliesse } = KU.dom;
  const SEITEN = [['projekte', 'Projekte'], ['reisen', 'Reisen'], ['training', 'Training'], ['buecher', 'Bücher'], ['filme', 'Filme'], ['erleben', 'Erleben'], ['haushalt', 'Haushalt']];
  const breit = () => window.matchMedia('(min-width: 900px)').matches;

  // Am Handy gibt es für diese Seiten keinen eigenen Reiter, sie hängen an „Jahr“
  function reiter(name) {
    const n = name === 'sport' ? 'training' : name === 'weg' ? 'jahr' : name;
    return !breit() && SEITEN.some(([id]) => id === n) ? 'jahr' : n;
  }
  const leiste = () => h('div', { class: 'seiten-leiste nur-schmal' }, SEITEN.map(([id, name]) => h('a', { class: 'pille', href: '#/' + id }, name)));

  // Kleiner Weg von der Karte auf Heute zur passenden Seite
  function zurKarte(e, halt) {
    const s = KU.app.state;
    const t = KU.training.uebungen(s).length && KU.training.gewohnheit(s);
    const ziel = t && (t.id === e.id || KU.training.workouts(s).some(w => w.hakt && w.hakt === e.schluessel)) ? ['training', 'Übungen'] : e.schluessel === 'lesen' && KU.stuecke.liste(s, 'buch').some(b => b.stand === 'laeuft') ? ['buecher', 'Buch'] : KU.projekte.name(s, e) ? ['projekte', 'Projekt'] : null;
    const idee = !ziel && KU.stuecke.liste(s, 'erlebnis').length ? KU.was.anlass(e.titel) : null;
    if (idee) return h('a', Object.assign({ class: 'karten-weg', href: '#/erleben?was=' + idee.wer + (idee.name ? '&wer=' + encodeURIComponent(idee.name) : '') }, halt), 'Ideen ›');
    return ziel ? h('a', Object.assign({ class: 'karten-weg', href: '#/' + ziel[0] }, halt), ziel[1] + ' ›') : null;
  }

  const kopf = (titel, ...rest) => h('div', { class: 'seiten-kopf' }, h('div', {}, h('a', { class: 'link zurueck-link nur-schmal', href: '#/jahr' }, '‹ Jahr'), h('h1', { class: 'tag-titel' }, titel)), rest);
  const spalten = (...sp) => h('div', { class: 'seiten-blatt n' + sp.length }, sp.map(x => h('div', { class: 'seiten-spalte' }, x)));
  const karte = (titel, ...inhalt) => h('div', { class: 'karte' }, titel ? h('h3', {}, titel) : null, inhalt);
  const feld = (name, el) => h('label', { class: 'feld' }, h('span', {}, name), el);
  const knoepfe = (text, ok, ...links) => h('div', { class: 'reihe-knoepfe' }, links, h('span', { class: 'dehnen' }), h('button', { class: 'knopf', type: 'button', onclick: schliesse }, 'Abbrechen'), h('button', { class: 'knopf haupt', type: 'button', onclick: ok }, text));
  const chips = (werte, istAn, wahl, klasse = '') => h('div', { class: 'wahl-chips ' + klasse }, werte.map(([w, t]) => h('button', { type: 'button', class: 'wahl-chip', 'aria-pressed': String(istAn(w)), onclick: () => wahl(w) }, t)));

  // Auswahl, die sich im Fenster selbst neu zeichnet; mehrfach = mehrere zugleich
  function wahlFeld(werte, anfang, mehrfach, dabei) {
    let wert = anfang;
    const el = h('div', {});
    const zeigen = () => { el.innerHTML = ''; el.append(chips(werte, w => (mehrfach ? wert.includes(w) : wert === w), w => { wert = mehrfach ? (wert.includes(w) ? wert.filter(x => x !== w) : [...wert, w]) : w; zeigen(); if (dabei) dabei(wert); })); };
    zeigen();
    return { el, wert: () => wert };
  }

  // Feld mit ＋: nach dem Eintragen steht der Cursor wieder darin
  function dazuFeld(marke, platzhalter, fn) {
    const f = h('input', { type: 'text', placeholder: platzhalter, 'data-dazu': marke, 'aria-label': platzhalter, enterkeyhint: 'done' });
    const los = () => {
      if (!f.value.trim()) return f.focus();
      fn(f.value);
      const neu = document.querySelector('[data-dazu="' + marke + '"]');
      if (neu) neu.focus({ preventScroll: true });
    };
    f.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); los(); } });
    return h('div', { class: 'dazu-feld' }, f, h('button', { class: 'ziel-plus', type: 'button', 'aria-label': 'Hinzufügen', onclick: los }, '＋'));
  }

  function sicher(frage, ja, fn) {
    oeffne(h('div', { class: 'reihe-knoepfe' }, h('button', { class: 'knopf', onclick: schliesse }, 'Behalten'), h('button', { class: 'knopf haupt', onclick: () => { schliesse(); fn(); } }, ja)), frage);
  }

  root.KU.uiSeiten = { reiter, leiste, zurKarte, kopf, spalten, karte, feld, knoepfe, chips, wahlFeld, dazuFeld, sicher };
})(typeof globalThis !== 'undefined' ? globalThis : this);
