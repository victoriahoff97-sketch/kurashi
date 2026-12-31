// Weitere Ansichten für die Startseite am Tablet: kleine Fassungen anderer Seiten, über „＋ Ansicht“ dazugeholt.
// Welche dastehen und wo, merkt sich kaesten.js; hier steht nur, was in ihnen zu sehen ist.
(function (root) {
  const KU = root.KU;
  const { h, oeffne, schliesse } = KU.dom;
  const app = () => KU.app;
  const ui = () => KU.uiSeiten;
  const leise = t => h('p', { class: 'leise' }, t);
  const karte = (titel, ziel, ...inhalt) => ui().karte([titel, h('a', { class: 'link', href: ziel, 'aria-label': titel + ': zur ganzen Seite' }, 'Öffnen')], ...inhalt);

  function buecher() {
    const l = KU.buecher.geordnet(app().state, app().heute().slice(0, 4)).laeuft;
    return karte('Ich lese gerade', '#/buecher', l.length ? h('div', { class: 'laeuft-reihe' }, l.map(KU.uiBuecher.laeuftKarte)) : leise('Gerade liegt kein Buch auf dem Nachttisch.'));
  }

  function naechste(titel, ziel, arten, fenster) {
    const l = KU.was.naechste(app().state, arten, 3, app().heute());
    return karte(titel, ziel, l.length ? h('div', { class: 'weg-buecher als-naechstes' }, l.map(x => KU.uiWas.kachel(x, fenster))) : leise('Dafür ist noch nichts gesammelt.'));
  }

  // Heute und die sechs Tage danach, auch über den Sonntag hinaus
  function woche() {
    const P = KU.wochenplan, s = app().state, heute = app().heute();
    const tage = [...P.woche(s, heute), ...P.woche(s, KU.zeit.plusTage(heute, 7))].filter(t => t.tag >= heute).slice(0, 7);
    const zeile = t => {
      const was = [...t.unterwegs.map(r => r.titel), ...[...t.feste.filter(f => f.von !== null).map(f => [f.von, f.name]), ...t.termine.map(x => [x.von, x.eintrag.titel])].sort((a, b) => a[0] - b[0]).map(([m, n]) => P.uhr(m) + ' ' + n), ...t.feste.filter(f => f.von === null).map(f => f.name), ...t.ohne.map(x => x.eintrag.titel)];
      return h('a', { class: 'av-tag' + (t.tag === heute ? ' heute' : ''), href: '#/woche' }, h('strong', {}, KU.turnus.KURZ[KU.zeit.wochentag(t.tag)] + ' ' + Number(t.tag.slice(8))),
        h('span', {}, was.length ? was.map(x => h('span', {}, x)) : h('span', { class: 'leise' }, { zuhause: 'Homeoffice', buero: 'Büro', frei: 'Frei' }[t.ort] || 'nichts geplant')));
    };
    return karte('Die nächsten 7 Tage', '#/woche', h('div', { class: 'av-woche' }, tage.map(zeile)));
  }

  function reise() {
    const r = KU.reisen.geordnet(app().state, app().heute()).kommend[0];
    return karte('Nächste Reise', '#/reisen', r ? KU.uiReisen.feld(r) : leise('Noch keine Reise angelegt.'));
  }

  function haushalt() {
    const l = KU.haushalt.uebersicht(app().state, app().heute()).dran;
    return karte('Haushalt', '#/haushalt', l.length ? l.slice(0, 5).map(x => h('div', { class: 'av-zeile' },
      h('button', { class: 'kreis-knopf klein', 'aria-label': 'Heute gemacht: ' + x.eintrag.titel, onclick: () => KU.uiHaushalt.heuteGemacht(x.eintrag) }),
      h('button', { class: 'av-name', onclick: () => KU.uiHaushalt.fenster(x.eintrag) }, x.eintrag.titel, h('small', {}, 'zuletzt ' + KU.haushalt.vorText(x.vor))))) : leise('Gerade ist nichts dran.'));
  }

  const ALLE = [
    ['buecher', 'Ich lese gerade', 'Dein Buch mit Seitenstand', buecher],
    ['schauen', 'Als Nächstes schauen', 'Filme von deiner Liste', () => naechste('Als Nächstes schauen', '#/filme', ['film'], KU.uiFilme.fenster)],
    ['erleben', 'Als Nächstes erleben', 'Essen gehen, Unternehmungen, Rezepte', () => naechste('Als Nächstes erleben', '#/erleben', ['essen', 'ausflug', 'rezept'], KU.uiErleben.fenster)],
    ['woche', 'Die nächsten 7 Tage', 'Termine und wo du arbeitest', woche],
    ['training', 'Training der Woche', 'Was geplant und geschafft ist', () => karte('Training der Woche', '#/training', KU.uiTraining.wochenReihe(app().state, app().heute()))],
    ['reise', 'Nächste Reise', 'Mit Bild und Countdown', reise],
    ['haushalt', 'Haushalt', 'Was gerade dran ist', haushalt],
    ['quartal', 'Dieses Vierteljahr', 'Dein Weg durchs Jahr', () => KU.uiQuartal.jetzt() || karte('Dieses Vierteljahr', '#/jahr', leise('Hier steht dein Plan, sobald das Jahr beginnt.'))],
  ];
  const NAMEN = Object.fromEntries(ALLE.map(([id, name]) => [id, name]));
  const zeigen = id => ALLE.find(x => x[0] === id)[3]();

  const setze = alles => { KU.kaesten.merken(alles); app().zeichnen(); };
  const weg = id => setze(KU.kaesten.weg(KU.kaesten.lesen(), id));
  // Neues kommt ans Ende der kürzesten Spalte, da stört es am wenigsten
  function dazu(id) {
    const hoch = sp => { const l = [...sp.querySelectorAll(':scope > [data-kasten]')].pop(); return l ? l.getBoundingClientRect().bottom : 0; };
    const kurz = [...document.querySelectorAll('.heute-blatt [data-spalte]')].sort((a, b) => hoch(a) - hoch(b))[0];
    setze(KU.kaesten.verschieben(KU.kaesten.lesen(), true, id, kurz ? kurz.getAttribute('data-spalte') : 'rechts', null));
  }

  function waehlen() {
    let neu = null;
    const el = h('div', { class: 'wahl zwei' }), malen = () => {
      const da = KU.kaesten.gewaehlt(KU.kaesten.lesen());
      el.replaceChildren(...ALLE.map(([id, name, satz]) => { const an = da.includes(id);
        return h('button', { class: 'wahl-knopf' + (an ? ' an' : ''), 'aria-pressed': String(an), onclick: () => { if (an) { weg(id); if (neu === id) neu = null; } else { dazu(id); neu = id; } malen(); } }, h('strong', {}, (an ? '✓ ' : '') + name), h('small', {}, satz)); }));
    };
    malen();
    const fertig = () => { schliesse(); const k = neu && document.querySelector('[data-kasten="' + neu + '"]'); if (k) k.scrollIntoView({ block: 'center', behavior: 'smooth' }); };
    oeffne([leise('Antippen holt eine Ansicht auf die Startseite, noch einmal nimmt sie wieder weg. Verschieben kannst du sie am kleinen Balken.'), el,
      h('div', { class: 'reihe-knoepfe' }, h('span', { class: 'dehnen' }), h('button', { class: 'knopf haupt', onclick: fertig }, 'Fertig'))], 'Was soll auf die Startseite?');
  }

  root.KU.uiAnsichten = { NAMEN, zeigen, weg, waehlen };
})(typeof globalThis !== 'undefined' ? globalThis : this);
