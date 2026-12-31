// Was machen wir? Das Fenster mit drei Vorschlägen, dazu die Kacheln mit Kreis, die Sterne und „Als Nächstes“ für Erleben und Filme.
(function (root) {
  const KU = root.KU;
  const { h, oeffne, schliesse, melde } = KU.dom;
  const app = () => KU.app;
  const ui = () => KU.uiSeiten;
  const W = () => KU.was;
  const aendern = fn => app().aendern(st => fn(st, app().jetzt()));
  const ARTNAME = { film: 'Film', essen: 'Essen gehen', ausflug: 'Unternehmen', rezept: 'Kochen' };

  const sterne = n => (n ? h('small', { class: 'sterne', 'aria-label': n + ' von 5 Sternen' }, '★'.repeat(n)) : null);

  function bewerten(x) {
    const wahl = sterneWahl(x.sterne), fazit = h('textarea', { rows: '2', maxlength: '300', placeholder: 'Ein, zwei Sätze, wenn du magst', 'aria-label': 'Wie war es?' }, x.fazit || '');
    const ok = () => { schliesse(); aendern((st, j) => W().bewerten(st, x.id, { sterne: wahl.wert(), fazit: fazit.value }, j)); };
    oeffne([h('p', { class: 'leise bewerten-titel', 'data-ruhig': true }, x.titel), wahl.el, fazit,
      h('div', { class: 'reihe-knoepfe' }, h('button', { class: 'link', type: 'button', onclick: schliesse }, 'Überspringen'), h('span', { class: 'dehnen' }), h('button', { class: 'knopf haupt', type: 'button', onclick: ok }, 'Speichern'))], 'Wie war’s?');
  }

  // Fünf Sterne zum Antippen, noch einmal derselbe nimmt sie zurück; dabei(n) läuft bei jeder Änderung
  function sterneWahl(anfang, dabei) {
    let wert = anfang || 0;
    const el = h('div', { class: 'sterne-wahl', role: 'group', 'aria-label': 'Sterne' });
    const zeigen = () => el.replaceChildren(...[1, 2, 3, 4, 5].map(n => h('button', { type: 'button', class: n <= Math.round(wert) ? 'an' : '', 'aria-pressed': String(n === Math.round(wert)), 'aria-label': n + (n === 1 ? ' Stern' : ' Sterne'), onclick: () => { wert = wert === n ? 0 : n; zeigen(); if (dabei) dabei(wert); } }, '★')));
    zeigen();
    return { el, wert: () => wert, setzen: n => { wert = n || 0; zeigen(); } };
  }

  // Gemachtes: Bild, Sterne und der eigene Satz nebeneinander
  const rueckblick = (x, oeffnen) => h('button', { class: 'rueckblick', onclick: () => oeffnen(x) }, h('span', { class: 'rueckblick-bild' }, KU.uiCover.cover(x)),
    h('span', { class: 'rueckblick-text' }, h('strong', {}, x.titel), h('small', {}, sterne(x.sterne), x.sterne ? ' ' : null, KU.zeit.datumLang(W().fertig(x))), x.fazit ? h('span', { class: 'rueckblick-satz' }, x.fazit) : null));

  function abhaken(x) {
    aendern((st, j) => W().abhaken(st, x.id, app().heute(), j));
    melde('✓ ' + x.titel, ['Rückgängig', () => { schliesse(); aendern((st, j) => W().abhaken(st, x.id, null, j)); }]);
    bewerten(x);
  }

  // Wo es läuft: ein kleines Zeichen je Dienst unten auf dem Plakat
  const dienste = x => { const l = KU.streaming.zeichen(x); return l.length ? h('span', { class: 'dienste' }, l.map(([, name, bild]) => h('span', { role: 'img', 'aria-label': 'Läuft bei ' + name, title: name, html: bild }))) : null; };

  // Bild und Name öffnen das Fenster, der Kreis hakt ab
  function kachel(x, oeffnen) {
    const f = W().fertig(x);
    return h('div', { class: 'plan-kachel' },
      h('button', { class: 'plan-buch' + (f ? ' gelesen' : ''), 'aria-label': x.titel + (f ? ', gemacht' : ''), onclick: () => oeffnen(x) },
        h('span', { class: 'plan-bild' }, KU.uiCover.cover(x), dienste(x), f ? h('span', { class: 'plan-haken' }, '✓') : null), h('span', { class: 'plan-text' }, h('span', { class: 'plan-name' }, x.titel), sterne(f && x.sterne))),
      f ? null : h('button', { class: 'plan-kreis', 'aria-label': 'Abhaken: ' + x.titel, onclick: () => abhaken(x) }, h('span', { 'aria-hidden': 'true' })));
  }

  // Oben auf der Seite: Offenes oder Abgehaktes, daneben „Was machen wir?“
  function leiste(marke, offen, fertig, name, setzen, filter) {
    return h('div', { class: 'was-leiste' }, h('div', { class: 'was-links' }, ui().chips([[false, 'Offen · ' + offen], [true, name + ' · ' + fertig]], w => w === marke, setzen), filter || null),
      h('button', { class: 'knopf haupt', onclick: () => fenster() }, 'Was machen wir?'));
  }

  function naechste(arten, oeffnen) {
    const l = W().naechste(app().state, arten, window.matchMedia('(min-width: 900px)').matches ? 8 : 4, app().heute());
    return l.length > 1 ? ui().karte('Als Nächstes', h('div', { class: 'weg-buecher als-naechstes' }, l.map(x => kachel(x, oeffnen)))) : null;
  }

  function wieWars() {
    const l = W().wieWars(app().state, app().heute());
    return l.length ? ui().karte('Hat es geklappt?', l.slice(0, 3).map(({ eintrag: e, x }) => h('div', { class: 'vorschlag' }, h('div', {}, h('strong', {}, x.titel), h('small', {}, KU.zeit.wochentagName(e.termin) + ', ' + KU.zeit.datumLang(e.termin))),
      h('div', { class: 'vorschlag-knoepfe' }, h('button', { class: 'link', onclick: () => aendern((st, j) => W().beantworten(st, e.id, false, j)) }, 'Nein'), h('button', { class: 'pille klein', onclick: () => { aendern((st, j) => W().beantworten(st, e.id, true, j)); bewerten(x); } }, 'Ja'))))) : null;
  }

  function fenster({ wer = 'paar', name = '' } = {}) {
    const w = { wer, name, wo: 'egal', runde: 0 }, ort = h('div', {});
    const zeigen = () => {
      const l = W().vorschlaege(app().state, { wo: w.wo, runde: w.runde, salz: w.wer }, app().heute());
      ort.replaceChildren(ui().chips(W().WER, x => x === w.wer, x => { w.wer = x; w.runde = 0; zeigen(); }), ui().chips(W().WO, x => x === w.wo, x => { w.wo = x; w.runde = 0; zeigen(); }),
        l.length ? h('div', { class: 'was-drei' }, l.map(x => h('button', { class: 'was-idee', onclick: () => planen(x, w) }, h('span', { class: 'was-bild' }, KU.uiCover.cover(x), dienste(x)), h('strong', {}, x.titel), h('small', {}, x.wo || ARTNAME[W().sorte(x)]))))
          : h('p', { class: 'leise' }, 'Dafür ist noch nichts gesammelt.'),
        h('div', { class: 'reihe-knoepfe' }, h('button', { class: 'knopf', onclick: schliesse }, 'Schließen'), l.length === 3 ? h('button', { class: 'knopf haupt', onclick: () => { w.runde++; zeigen(); } }, 'Andere zeigen') : null));
    };
    zeigen();
    oeffne(ort, 'Was machen wir?').querySelector('.fenster').classList.add('was-fenster');
  }

  function planen(x, w) {
    const heute = app().heute(), z = KU.zeit, tag = h('input', { type: 'date', value: heute, min: heute }), uhr = h('input', { type: 'time', value: '' }), mit = h('input', { type: 'text', value: w.name, placeholder: 'Name' });
    // Heute, morgen und die nächsten Abende zum Antippen; jedes andere Datum über das Feld
    const tage = Array.from({ length: 7 }, (_, i) => z.plusTage(heute, i)), chips = h('div', {});
    const zeige = () => chips.replaceChildren(ui().chips(tage.map((t, i) => [t, i === 0 ? 'Heute' : i === 1 ? 'Morgen' : KU.turnus.KURZ[z.wochentag(t)] + ' ' + Number(t.slice(8)) + '.']), t => t === tag.value, t => { tag.value = t; zeige(); }));
    tag.addEventListener('change', zeige);
    zeige();
    const ok = () => {
      if (!tag.value) return tag.focus();
      schliesse();
      aendern((st, j) => W().planen(st, x.id, { wer: w.wer, name: mit.value, tag: tag.value, uhrzeit: uhr.value }, j));
      melde('Steht am ' + z.wochentagName(tag.value) + ' bei deinen Terminen.');
    };
    oeffne([h('div', { class: 'buch-kopf', 'data-ruhig': true }, h('div', { class: 'buch-kopf-bild' }, KU.uiCover.cover(x)), h('div', {}, h('p', { class: 'leise' }, [ARTNAME[W().sorte(x)], x.wo].filter(Boolean).join(' · ')),
      (x.quelle || '').startsWith('https://') ? h('a', { class: 'link', href: x.quelle, target: '_blank', rel: 'noopener noreferrer' }, 'Beitrag auf Instagram ansehen') : null)),
    h('div', { class: 'feld' }, h('span', {}, 'Wann?'), chips), h('div', { class: 'feld-reihe' }, ui().feld('Tag', tag), ui().feld('Uhrzeit, wenn du magst', uhr)), w.wer === 'freunde' ? ui().feld('Mit wem?', mit) : null,
    h('div', { class: 'reihe-knoepfe' }, h('button', { class: 'link', onclick: () => fenster(w) }, 'Zurück'), h('span', { class: 'dehnen' }), h('button', { class: 'knopf haupt', onclick: ok }, 'Als Termin eintragen'))], x.titel);
  }

  // Von Heute aus: #/erleben?was=freunde&wer=Name
  function ausAdresse() {
    const m = /[?&]was=(paar|freunde|allein)(?:&wer=([^&]*))?/.exec(location.hash);
    if (!m) return;
    history.replaceState(null, '', '#/erleben');
    setTimeout(() => fenster({ wer: m[1], name: decodeURIComponent(m[2] || '') }), 0);
  }

  root.KU.uiWas = { kachel, rueckblick, sterneWahl, leiste, naechste, wieWars, fenster, bewerten, ausAdresse };
})(typeof globalThis !== 'undefined' ? globalThis : this);
