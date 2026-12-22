// Demnächst: was in den nächsten Tagen kommt – kurz auf der Heute-Seite, ausführlich als eigene Ansicht.
(function (root) {
  const KU = root.KU;
  const { h, melde } = KU.dom;
  const app = () => KU.app;
  const TAGE_KURZ = 7;
  const TAGE_LANG = 60;
  let ganzesJahr = false;

  function zeile(x) {
    const s = app().state;
    const e = x.eintrag;
    const heute = app().heute();
    const farbe = KU.tracker.farbe(s, e.bereich || !e.gruppe ? e : s.eintraege.find(p => p.id === e.gruppe) || e);
    const n = KU.zeit.abstand(heute, x.tag);
    const wann = n === 1 ? 'Morgen' : KU.turnus.KURZ[KU.zeit.wochentag(x.tag)] + ' ' + Number(x.tag.slice(8)) + '.' + Number(x.tag.slice(5, 7)) + '.';
    // Schon erledigt? Vorgezogen abhaken zählt für diesen Tag
    const schon = () => {
      const extra = e.turnus ? { fuer: x.tag } : {};
      if (e.gruppe) app().aendern(st => KU.reihe.unterErledigen(st, e.id, app().jetzt(), extra));
      else KU.uiHeute.haken(e, heute, extra);
      if (!e.menge && !e.frosch) melde('✓ ' + e.titel + ' – vorgezogen');
    };
    return h('div', { class: 'plan-zeile', style: { '--f': 'var(--' + farbe + ')' } },
      h('span', { class: 'plan-tag' }, wann),
      h('button', { class: 'plan-titel', title: 'Bearbeiten', onclick: () => KU.uiEintrag.formular(s.eintraege.find(y => y.id === e.id)) }, e.titel, KU.turnus.text(e) ? h('small', {}, KU.turnus.text(e)) : null),
      h('button', { class: 'kreis-knopf klein', 'aria-label': 'Schon erledigt: ' + e.titel, onclick: schon }));
  }

  // Auf der Heute-Seite: die nächsten 7 Tage, höchstens 4 Zeilen
  function kurz() {
    const liste = KU.reihe.vorschau(app().state, app().heute(), TAGE_KURZ);
    return h('div', { class: 'karte demnaechst' },
      h('h3', { class: 'plan-kopf' }, 'Demnächst', h('a', { class: 'link', href: '#/demnaechst' }, liste.length > 4 ? 'alle ' + liste.length + ' ›' : 'mehr ›')),
      liste.length ? liste.slice(0, 4).map(zeile) : h('p', { class: 'leise' }, 'In den nächsten 7 Tagen steht nichts Festes an.'));
  }

  function geburtstagsHinweis() {
    const n = KU.turnus.einmaligeGeburtstage(app().state).length;
    if (!n) return null;
    return h('div', { class: 'karte' }, h('h3', {}, n + (n === 1 ? ' Geburtstag steht' : ' Geburtstage stehen') + ' nur einmal drin'),
      h('p', { class: 'leise' }, 'Umgestellt kommen sie jedes Jahr am selben Tag, mit der Geschenkfrage 4 Wochen vorher.'),
      h('button', { class: 'knopf haupt', onclick: () => { app().aendern(s => KU.turnus.jaehrlichMachen(s, app().jetzt())); melde('Geburtstage kommen jetzt jedes Jahr'); } }, 'Jedes Jahr wiederholen'));
  }

  function render(el) {
    const heute = app().heute();
    const z = KU.zeit;
    // Wöchentliches nur für 2 Wochen zeigen, sonst verdeckt es die Termine
    const nah = z.plusTage(heute, 14);
    const liste = KU.reihe.vorschau(app().state, heute, ganzesJahr ? 366 : TAGE_LANG)
      .filter(x => x.tag <= nah || !(x.eintrag.turnus && x.eintrag.turnus.art === 'wochentage') );
    el.append(h('a', { class: 'link', href: '#/heute' }, '‹ Heute'), h('h1', { class: 'tag-titel' }, 'Demnächst'),
      h('button', { class: 'knopf haupt', onclick: () => KU.uiEintrag.schnellOeffnen('datum') }, '＋ Etwas planen'));
    const hinweis = geburtstagsHinweis();
    if (hinweis) el.append(hinweis);
    const woche = z.montag(heute), naechste = z.plusTage(woche, 7), danach = z.plusTage(woche, 14);
    const gruppen = new Map();
    for (const x of liste) {
      const m = z.monat(x.tag);
      const name = x.tag < naechste ? 'Diese Woche' : x.tag < danach ? 'Nächste Woche' : z.monatName(m) + (m.slice(0, 4) !== heute.slice(0, 4) ? ' ' + m.slice(0, 4) : '');
      if (!gruppen.has(name)) gruppen.set(name, []);
      gruppen.get(name).push(x);
    }
    for (const [name, xs] of gruppen) el.append(h('div', { class: 'karte' }, h('h3', {}, name), xs.map(zeile)));
    if (!liste.length) el.append(h('p', { class: 'leise' }, 'Hier erscheinen Termine, feste Tage und alles, was seltener als alle paar Tage dran ist.'));
    el.append(h('p', { class: 'leise klein' }, 'Titel antippen: bearbeiten oder verschieben · Kreis: schon erledigt. Wöchentliches steht hier nur für die nächsten 14 Tage.'),
      h('button', { class: 'link', onclick: () => { ganzesJahr = !ganzesJahr; app().zeichnen(); } }, ganzesJahr ? 'Nur 2 Monate zeigen' : 'Das ganze Jahr zeigen'));
  }

  root.KU.uiPlan = { render, kurz, geburtstagsHinweis };
})(typeof globalThis !== 'undefined' ? globalThis : this);
