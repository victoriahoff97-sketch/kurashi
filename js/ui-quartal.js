// Der Weg durchs Jahr auf der Jahresseite: vier Quartale nebeneinander, am Handy eins mit den vier Jahreszeiten zum Umschalten.
(function (root) {
  const KU = root.KU;
  const { h, oeffne, schliesse } = KU.dom;
  const app = () => KU.app;
  const ui = () => KU.uiSeiten;
  const Q = () => KU.quartal;
  const aendern = fn => app().aendern(st => fn(st, app().jetzt()));
  const FARBEN = ['momo', 'sakura', 'sora', 'daidai'];
  let gewaehlt = null;

  const WEGE = { projekt: '#/projekte', buecher: '#/buecher', essen: '#/erleben' };
  function punkt(q, p) {
    const s = app().state, st = Q().stand(s, q, p), heute = app().heute();
    const perlen = st.perlen ? h('div', { class: 'q-perlen' }, st.perlen.map((x, i) => (p.art === 'zaehler'
      ? h('button', { class: 'q-perle ' + x, 'aria-label': p.text + ' ' + (i + 1) + (x ? ', antippen nimmt das letzte Mal zurück' : ''), onclick: () => aendern((y, j) => Q().zaehlen(y, q.id, p.id, !x, heute, j)) })
      : h('i', { class: 'q-perle ' + x })))) : null;
    const pr = p.art === 'projekt' && KU.stuecke.finde(s, p.projekt), text = h('span', {}, p.text, st.text ? h('small', {}, st.text) : null);
    const oben = p.art === 'haken' ? h('button', { class: 'q-text', 'aria-pressed': String(st.fertig), onclick: () => aendern((y, j) => Q().abhaken(y, q.id, p.id, heute, j)) }, h('span', { class: 'kreis-knopf klein' + (st.fertig ? ' an' : ''), 'aria-hidden': 'true' }, st.fertig ? '✓' : ''), text)
      : pr && pr.liste ? h('button', { class: 'q-text', onclick: () => KU.uiListe.fenster(pr.id) }, h('span', { class: 'q-zeichen', 'aria-hidden': 'true' }, st.fertig ? '✓' : '›'), text)
      : h(WEGE[p.art] ? 'a' : 'div', { class: 'q-text', href: WEGE[p.art] || null }, h('span', { class: 'q-zeichen', 'aria-hidden': 'true' }, st.fertig ? '✓' : WEGE[p.art] ? '›' : '·'), text);
    return h('div', { class: 'q-punkt' + (st.fertig ? ' fertig' : '') }, oben, perlen);
  }

  function fenster(q) {
    const titel = h('input', { type: 'text', value: q.titel }), satz = h('input', { type: 'text', value: q.satz || '' }), liste = h('div', {});
    let zeilen = [];
    const dazu = (id, text) => {
      const feld = h('input', { type: 'text', value: text, 'aria-label': 'Punkt' }), z = { id, feld };
      z.el = h('div', { class: 'sammel-neu' }, feld, h('button', { type: 'button', class: 'knopf rund', 'aria-label': 'Punkt entfernen', onclick: () => { zeilen = zeilen.filter(y => y !== z); z.el.remove(); } }, '×'));
      zeilen.push(z); liste.append(z.el);
      return feld;
    };
    q.punkte.forEach(p => dazu(p.id, p.text));
    const ok = () => { if (!titel.value.trim()) return titel.focus(); schliesse(); aendern((st, j) => Q().bearbeiten(st, q.id, { titel: titel.value, satz: satz.value, zeilen: zeilen.map(z => ({ id: z.id, text: z.feld.value })) }, j)); };
    oeffne([h('div', { 'data-ruhig': true }), ui().feld('Worum es geht', titel), ui().feld('Ein Satz dazu', satz), h('div', { class: 'feld' }, h('span', {}, 'Was du dir vornimmst'), liste, h('button', { type: 'button', class: 'link', onclick: () => dazu(null, '').focus() }, '＋ Punkt')),
      ui().knoepfe('Speichern', ok)], q.nr ? Q().NAMEN[q.nr - 1] : 'Das ganze Jahr über');
  }

  const zeichen = nr => h('span', { class: 'q-bild', html: KU.zeichen.jahreszeit(nr) });
  function karte(q, jetzt) {
    const lage = q.nr === jetzt ? ' jetzt' : q.nr < jetzt ? ' war' : '';
    return h('section', { class: 'quartal' + lage, style: { '--f': 'var(--' + FARBEN[q.nr - 1] + ')' } },
      h('div', { class: 'q-kopf' }, zeichen(q.nr), h('div', {}, h('small', {}, Q().NAMEN[q.nr - 1]), h('h3', {}, q.titel)), h('button', { class: 'q-mehr', 'aria-label': q.titel + ' bearbeiten', title: 'Bearbeiten', onclick: () => fenster(q) }, '⋯')),
      q.satz ? h('p', { class: 'leise' }, q.satz) : null, q.punkte.map(p => punkt(q, p)));
  }

  function block(breit) {
    const heute = app().heute(), jahr = Q().planJahr(heute), alle = Q().liste(app().state, jahr), viertel = alle.filter(q => q.nr), ganz = alle.find(q => !q.nr);
    if (!viertel.length) return null;
    const jetzt = Q().jetzt(heute), offen = viertel.find(q => q.nr === (gewaehlt || jetzt)) || viertel[0];
    const reiter = breit ? null : h('div', { class: 'q-reiter' }, viertel.map(q => h('button', { 'aria-pressed': String(q === offen), class: q.nr === jetzt ? 'jetzt' : '', style: { '--f': 'var(--' + FARBEN[q.nr - 1] + ')' }, onclick: () => { gewaehlt = q.nr; app().zeichnen(); } }, zeichen(q.nr), Q().KURZ[q.nr - 1])));
    return h('div', { class: 'quartale-block' }, reiter, h('div', { class: 'quartale' }, (breit ? viertel : [offen]).map(q => karte(q, jetzt))),
      ganz ? h('section', { class: 'quartal ganz', style: { '--f': 'var(--matcha)' } }, h('div', { class: 'q-kopf' }, h('h3', {}, ganz.titel), h('button', { class: 'q-mehr', 'aria-label': ganz.titel + ' bearbeiten', title: 'Bearbeiten', onclick: () => fenster(ganz) }, '⋯')), h('div', { class: 'q-ganz' }, ganz.punkte.map(p => punkt(ganz, p)))) : null);
  }

  // Nur das laufende Viertel, für die Startseite
  function jetzt() {
    const heute = app().heute(), nr = Q().jetzt(heute), q = Q().liste(app().state, Q().planJahr(heute)).find(x => x.nr && x.nr === (nr || 1));
    return q ? h('div', { class: 'quartale-block' }, karte(q, nr)) : null;
  }

  root.KU.uiQuartal = { block, jetzt };
})(typeof globalThis !== 'undefined' ? globalThis : this);
