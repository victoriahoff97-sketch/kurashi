// Heute-Seite: die ruhige Karte nach einer langen Pause und „Ich bin krank“.
(function (root) {
  const KU = root.KU;
  const { h, oeffne, schliesse, melde } = KU.dom;
  const app = () => KU.app;

  function karte(tag) {
    const e = KU.wieder.plan(app().state, tag).frage;
    if (!e) return null;
    const n = KU.wieder.geschafft(app().state, e.id, tag), klein = e.mini && e.mini.trim();
    const sagen = (wahl, text) => { app().aendern(s => KU.wieder.antworten(s, e.id, wahl, app().jetzt())); if (text) melde(text); };
    return h('div', { class: 'karte wieder' }, h('h3', {}, e.titel + ': wieder reinkommen'),
      h('p', {}, 'Du musst nichts nachholen.' + (klein ? ' Heute reicht: ' + klein + '.' : '')), n > 1 ? h('p', { class: 'leise' }, 'Dieses Jahr hast du das schon ' + n + '-mal gemacht. Das bleibt.') : null,
      h('div', { class: 'reihe-knoepfe' }, h('button', { class: 'link', onclick: () => sagen('ruht', 'Ruht. In einer Woche frage ich noch einmal.') }, 'Gerade nicht'), h('button', { class: 'knopf', onclick: () => sagen('morgen', 'Morgen ist auch gut.') }, 'Morgen'),
        h('button', { class: 'knopf haupt', onclick: () => sagen('heute') }, 'Mach ich heute')));
  }

  function krankKarte(tag) {
    const k = KU.wieder.krankAm(app().state, tag);
    if (!k) return null;
    return h('div', { class: 'karte wieder' }, h('h3', {}, 'Du bist krank'), h('p', {}, 'Alles außer Terminen und Fristen ruht. Diese Tage zählen nicht als verpasst, und danach geht es klein weiter.'),
      h('div', { class: 'reihe-knoepfe' }, k.von < tag ? h('span', { class: 'leise' }, 'seit ' + KU.zeit.datumLang(k.von)) : null, h('span', { class: 'dehnen' }),
        h('button', { class: 'knopf haupt', onclick: () => { schliesse(); app().aendern(s => KU.wieder.gesund(s, app().jetzt())); melde('Schön, dass du wieder da bist.'); } }, 'Wieder gesund')));
  }

  function krankFenster() {
    const heute = app().heute(), seit = h('input', { type: 'date', value: heute, max: heute });
    oeffne([h('p', {}, 'Bis du „Wieder gesund“ antippst, ruht alles außer Terminen und Fristen.'), KU.uiSeiten.feld('Krank seit', seit),
      KU.uiSeiten.knoepfe('Alles ruhen lassen', () => { schliesse(); app().aendern(s => KU.wieder.krankMelden(s, seit.value, app().jetzt())); melde('Gute Besserung.'); })], 'Ich bin krank');
  }
  const krankKnopf = () => h('button', { class: 'link krank-knopf', onclick: () => { schliesse(); krankFenster(); } }, 'Ich bin krank');

  root.KU.uiWieder = { karte, krankKarte, krankKnopf };
})(typeof globalThis !== 'undefined' ? globalThis : this);
