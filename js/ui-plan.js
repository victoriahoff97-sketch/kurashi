// Aufgaben: die Ablage (alles Offene an einem Ort) und was demnächst kommt. „Demnächst“ steht kurz auch auf der Heute-Seite.
(function (root) {
  const KU = root.KU;
  const { h, melde } = KU.dom;
  const app = () => KU.app;
  const TAGE_LANG = 60;
  let ganzesJahr = false;
  let kleinkram = false;
  let reiter = 'abgelegt';
  let fertigOffen = false;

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
    const klein = [e.verabredung ? (e.uhrzeit ? KU.wochenplan.zeitText(e) + ' Uhr' : 'Termin') : e.frist ? 'spätestens dann' : null, KU.turnus.text(e)].filter(Boolean).join(' · ');
    return h('div', { class: 'plan-zeile' + (e.verabredung ? ' ist-termin' : ''), style: { '--f': 'var(--' + farbe + ')' } },
      h('span', { class: 'plan-tag' }, wann),
      h('button', { class: 'plan-titel', title: 'Bearbeiten', onclick: () => KU.uiEintrag.formular(s.eintraege.find(y => y.id === e.id)) }, e.titel, klein ? h('small', {}, klein) : null),
      e.verabredung ? null : h('button', { class: 'kreis-knopf klein', 'aria-label': 'Schon erledigt: ' + e.titel, onclick: schon }));
  }

  // Auf der Heute-Seite: die nächsten 7 Tage, höchstens 4 Zeilen
  function geburtstagsHinweis() {
    const n = KU.turnus.einmaligeGeburtstage(app().state).length;
    if (!n) return null;
    return h('div', { class: 'karte' }, h('h3', {}, n + (n === 1 ? ' Geburtstag steht' : ' Geburtstage stehen') + ' nur einmal drin'),
      h('p', { class: 'leise' }, 'Umgestellt kommen sie jedes Jahr am selben Tag, mit der Geschenkfrage 4 Wochen vorher.'),
      h('button', { class: 'knopf haupt', onclick: () => { app().aendern(s => KU.turnus.jaehrlichMachen(s, app().jetzt())); melde('Geburtstage kommen jetzt jedes Jahr'); } }, 'Jedes Jahr wiederholen'));
  }

  // Einträge mit unpassendem Abstand: Vorschlag annehmen oder so lassen
  function vorschlagsKarte() {
    const liste = KU.turnus.vorschlaege(app().state, app().heute());
    const geburtstage = geburtstagsHinweis();
    if (!liste.length) return geburtstage;
    return h('div', {}, geburtstage, h('div', { class: 'karte' }, h('h3', {}, 'Passendere Abstände'),
      liste.map(v => h('div', { class: 'vorschlag' },
        h('div', {}, h('strong', {}, v.titel), h('small', {}, 'bisher: ' + v.alt), h('small', { class: 'neu' }, 'besser: ' + v.neu)),
        h('div', { class: 'vorschlag-knoepfe' },
          h('button', { class: 'link', onclick: () => app().aendern(s => KU.turnus.vorschlagAblehnen(s, v.id, app().jetzt())) }, 'So lassen'),
          h('button', { class: 'pille klein', onclick: () => { app().aendern(s => KU.turnus.vorschlagAnnehmen(s, v.id, app().jetzt())); melde('Umgestellt: ' + v.neu); } }, 'Umstellen'))))));
  }

  // Mit „So lassen“ weggeklickte Vorschläge: noch einmal ansehen und alle übernehmen (nur in den Einstellungen)
  function abgelehnteLink() {
    const liste = KU.turnus.vorschlaege(app().state, app().heute(), true);
    if (!liste.length) return null;
    const oeffnen = () => KU.dom.oeffne([
      liste.map(v => h('div', { class: 'vorschlag' }, h('div', {}, h('strong', {}, v.titel), h('small', {}, 'bisher: ' + v.alt), h('small', { class: 'neu' }, 'besser: ' + v.neu)))),
      h('div', { class: 'reihe-knoepfe' }, h('button', { class: 'knopf', onclick: KU.dom.schliesse }, 'Abbrechen'),
        h('button', { class: 'knopf haupt', onclick: () => { KU.dom.schliesse(); app().aendern(s => KU.turnus.abgelehnteAnnehmen(s, app().jetzt())); melde(liste.length === 1 ? '1 Abstand umgestellt' : liste.length + ' Abstände umgestellt'); } }, 'Alle übernehmen'))], 'Passendere Abstände');
    return h('button', { class: 'link', onclick: oeffnen }, liste.length === 1 ? '1 weggeklickter Vorschlag für Abstände ›' : liste.length + ' weggeklickte Vorschläge für Abstände ›');
  }

  // Etwas Abgelegtes: abhaken, bearbeiten oder in den heutigen Tag holen; Termine und Geplantes zeigen ihren Tag
  function sammelZeile(e) {
    const s = app().state;
    const heute = app().heute();
    const t = s.tage[heute] || {};
    const b = s.einstellungen.bereiche.find(x => x.id === e.bereich);
    const weg = !e.verabredung && KU.bewerbung.alle(s).find(z => z.id === e.zielId);
    const naht = e.frist && e.termin <= KU.zeit.plusTage(heute, e.vorlauf || 0); // steht schon auf Heute
    const geplant = e.termin && e.termin > heute && !e.frist;
    const heuteDran = e.frist ? naht : !!e.termin;
    const steht = !geplant && !(t.nicht || []).includes(e.id) && (heuteDran || [...(t.reihe || []), ...(t.extra || [])].includes(e.id));
    const tage = e.termin ? KU.zeit.abstand(e.termin, heute) : 0;
    const klein = [e.verabredung ? (e.uhrzeit ? KU.wochenplan.zeitText(e) + ' Uhr' : 'Termin') : null, filter === undefined && b ? b.name : null, weg ? 'Bewerbung: ' + weg.titel : null, e.frosch ? 'Frosch' : null, e.frist ? KU.zeit.fristText(e.termin, heute) : tage > 0 ? 'seit ' + (tage === 1 ? 'gestern' : tage + ' Tagen') + ' fällig' : null].filter(Boolean).join(' · ');
    const wann = geplant ? (tage === -1 ? 'morgen' : (tage > -7 ? KU.turnus.KURZ[KU.zeit.wochentag(e.termin)] + ' ' : '') + Number(e.termin.slice(8)) + '.' + Number(e.termin.slice(5, 7)) + '.') : steht ? (e.termin && !e.frist ? 'heute' : 'steht heute') : null;
    return h('div', { class: 'plan-zeile', style: { '--f': 'var(--' + KU.tracker.farbe(s, e) + ')' } },
      e.verabredung ? h('span', { class: 'termin-punkt', 'aria-hidden': 'true' })
        : h('button', { class: 'kreis-knopf klein', 'aria-label': 'Erledigt: ' + e.titel, onclick: () => { KU.uiHeute.haken(e, heute); if (!e.frosch) melde('✓ ' + e.titel); } }),
      h('button', { class: 'plan-titel', title: 'Bearbeiten', onclick: () => KU.uiEintrag.formular(e) }, e.titel, klein ? h('small', {}, klein) : null),
      wann ? h('span', { class: 'steht-heute' }, wann)
        : h('button', { class: 'pille klein', onclick: () => { app().aendern(st => KU.reihe.holen(st, heute, e.id, app().jetzt())); melde('Steht jetzt bei Heute'); } }, '→ Heute'));
  }

  // Lose To-dos, die wohl zu einer Reise oder einem Projekt gehören
  function zuordnenKarte() {
    const liste = KU.zuordnen.vorschlaege(app().state, app().heute());
    if (!liste.length) return null;
    return h('div', { class: 'karte' }, h('h3', {}, 'Gehört das zusammen?'), liste.slice(0, 5).map(({ eintrag: e, ziel }) => h('div', { class: 'vorschlag' },
      h('div', {}, h('strong', {}, e.titel), h('small', { class: 'neu' }, (ziel.art === 'reise' ? 'zur Reise „' : 'zum Projekt „') + ziel.name + '“')),
      h('div', { class: 'vorschlag-knoepfe' }, h('button', { class: 'link', onclick: () => app().aendern(s => KU.zuordnen.soLassen(s, e.id, app().jetzt())) }, 'Nein'),
        h('button', { class: 'pille klein', onclick: () => { app().aendern(s => KU.zuordnen.verschieben(s, e.id, ziel, app().jetzt())); melde('Liegt jetzt bei „' + ziel.name + '“.'); } }, 'Dazulegen')))));
  }

  const SPAETER_KURZ = 4;
  let filter; // Bereich-Id, '' = ohne Bereich, undefined = alles
  const wahl = { suche: '', bereich: '' }; // bereich: Id, '-' = ohne Bereich
  let spaeterAlle = false;

  function abgelegtSeite(el) {
    const s = app().state;
    const heute = app().heute();
    const a = gesucht();
    el.append(h('div', { class: 'karte' }, h('h3', {}, 'Kopf leeren'), KU.uiKopf.feld({ dazu: () => (filter ? { bereich: filter } : {}) })));
    const sucht = !!wahl.suche.trim(), passt = sucht ? null : zuordnenKarte();
    if (passt) el.append(passt);
    const block = (titel, liste, rest) => (liste.length ? el.append(h('div', { class: 'karte' }, h('h3', {}, titel, h('span', { class: 'leise' }, String(liste.length + (rest || 0)))), liste.map(sammelZeile),
      rest ? h('button', { class: 'link', onclick: () => { spaeterAlle = true; app().zeichnen(); } }, '+ ' + rest + ' weitere') : null)) : null);
    block('Diese Woche', a.woche);
    const zeigen = spaeterAlle || sucht ? a.spaeter : a.spaeter.slice(0, SPAETER_KURZ);
    block('Mit Frist', a.fristen);
    block('Fester Termin', zeigen, a.spaeter.length - zeigen.length);
    block('Irgendwann', a.irgendwann);
    if (sucht && ![a.woche, a.fristen, a.spaeter, a.irgendwann].some(l => l.length)) el.append(h('div', { class: 'karte' }, h('p', { class: 'leise' }, 'Dazu ist kein To-do offen.')));
    if (!a.anzahl) el.append(h('div', { class: 'karte' }, h('p', { class: 'leise' }, 'Nichts offen. Was dir einfällt, findet hier seinen Platz, auch ohne Datum.')));
    const fertig = KU.reihe.zuletztErledigt(s, heute, 14);
    if (fertig.length) {
      el.append(h('div', { class: 'karte' },
        h('button', { class: 'link', 'aria-expanded': String(fertigOffen), onclick: () => { fertigOffen = !fertigOffen; app().zeichnen(); } }, (fertigOffen ? '▾ ' : '▸ ') + fertig.length + ' erledigt in den letzten 2 Wochen'),
        fertigOffen ? fertig.map(x => h('div', { class: 'plan-zeile fertig', style: { '--f': 'var(--' + KU.tracker.farbe(s, x.eintrag) + ')' } },
          h('button', { class: 'kreis-knopf klein an', 'aria-label': 'Doch nicht erledigt: ' + x.eintrag.titel, onclick: () => app().aendern(st => KU.daten.rueckgaengig(st, x.eintrag.id, x.tag, app().jetzt())) }, '✓'),
          h('span', { class: 'plan-titel' }, x.eintrag.titel))) : null));
    }
    el.append(h('p', { class: 'leise klein' }, 'Der Titel öffnet das To-do, der Kreis hakt es ab, „→ Heute“ holt es in den Tag.'));
  }

  // Offenes nach Bereich und Suchwort; ein Bereich, in dem nichts mehr offen ist, gilt nicht länger
  function gesucht() {
    const s = app().state, heute = app().heute(), id = () => (wahl.bereich === '' ? undefined : wahl.bereich === '-' ? '' : wahl.bereich);
    filter = id();
    let a = KU.reihe.abgelegt(s, heute, filter);
    if (filter !== undefined && !a.jeBereich.get(filter)) { wahl.bereich = ''; filter = undefined; a = KU.reihe.abgelegt(s, heute); }
    if (!wahl.suche.trim()) return a;
    const l = x => x.filter(e => KU.filtern.passtText(wahl.suche, e.titel, e.notiz));
    return Object.assign({}, a, { woche: l(a.woche), spaeter: l(a.spaeter), fristen: l(a.fristen), irgendwann: l(a.irgendwann) });
  }

  // Ein Knopf neben der Überschrift statt einer Reihe je Bereich; gewählt steht der Bereich darauf
  function filterKnopf(a) {
    if (reiter !== 'abgelegt' || (!a.anzahl && !KU.filtern.aktiv(wahl))) return null;
    const s = app().state;
    const werte = [...s.einstellungen.bereiche.filter(b => a.jeBereich.get(b.id)).map(b => [b.id, b.name + ' · ' + a.jeBereich.get(b.id)]), ...(a.jeBereich.get('') ? [['-', 'Ohne Bereich · ' + a.jeBereich.get('')]] : [])];
    return KU.uiFilter.knopf(wahl, [{ id: 'bereich', name: 'Bereich', werte }], ['To-do', 'To-dos'], () => { const g = gesucht(); return g.woche.length + g.fristen.length + g.spaeter.length + g.irgendwann.length; });
  }

  function render(el) {
    const a = KU.reihe.abgelegt(app().state, app().heute()), n = a.anzahl;
    const knopf = (id, text) => h('button', { class: 'wahl-chip', 'aria-pressed': String(reiter === id), onclick: () => { reiter = id; app().zeichnen(); } }, text);
    el.append(h('div', { class: 'plan-titelzeile' }, h('h1', { class: 'tag-titel' }, 'To-dos'), filterKnopf(a)), h('div', { class: 'wahl-chips plan-reiter' }, knopf('abgelegt', 'Braindump' + (n ? ' · ' + n : '')), knopf('demnaechst', 'Demnächst')));
    ({ abgelegt: abgelegtSeite, demnaechst: demnaechstSeite, bewerbung: KU.uiBewerbung.seite })[reiter](el);
  }

  // Ein Projekt mit festem Tag gehört zu dem, was kommt; abgehakt wird es über seine Schritte
  function projektZeile({ tag, projekt }) {
    const s = app().state, naechster = KU.projekte.schritte(s, projekt.id).find(x => !x.fertig), b = s.einstellungen.bereiche.find(x => x.id === projekt.bereich);
    return h('a', { class: 'plan-zeile', href: '#/projekte', style: { '--f': 'var(--' + (b ? b.farbe : 'cha') + ')' } }, h('span', { class: 'termin-punkt', 'aria-hidden': 'true' }),
      h('span', { class: 'plan-titel' }, projekt.titel, h('small', {}, naechster ? 'als Nächstes: ' + (naechster.eintrag || naechster).titel : 'Projekt')), h('span', { class: 'steht-heute' }, 'bis ' + Number(tag.slice(8)) + '.' + Number(tag.slice(5, 7)) + '.'));
  }

  function demnaechstSeite(el) {
    const heute = app().heute();
    const z = KU.zeit;
    // Wöchentliches nur für 2 Wochen zeigen, sonst verdeckt es die Termine
    const nah = z.plusTage(heute, 14);
    const alles = KU.reihe.vorschau(app().state, heute, ganzesJahr ? 366 : TAGE_LANG);
    const klein = alles.filter(x => KU.reihe.istKleinkram(x.eintrag)).length;
    const liste = alles.filter(x => kleinkram || !KU.reihe.istKleinkram(x.eintrag))
      .filter(x => x.tag <= nah || !(x.eintrag.turnus && x.eintrag.turnus.art === 'wochentage') );
    const bis = z.plusTage(heute, ganzesJahr ? 366 : TAGE_LANG);
    liste.push(...KU.projekte.geordnet(app().state).laeuft.filter(p => p.tag && p.tag <= bis).map(p => ({ tag: p.tag, projekt: p })));
    liste.sort((a, b) => (a.tag < b.tag ? -1 : a.tag > b.tag ? 1 : 0));
    el.append(h('button', { class: 'knopf haupt planen-knopf', onclick: () => KU.uiEintrag.schnellOeffnen('datum') }, '＋ Etwas planen'));
    const hinweis = vorschlagsKarte();
    if (hinweis) el.append(hinweis);
    const woche = z.montag(heute), naechste = z.plusTage(woche, 7), danach = z.plusTage(woche, 14);
    const gruppen = new Map();
    for (const x of liste) {
      const m = z.monat(x.tag);
      const name = x.tag < naechste ? 'Diese Woche' : x.tag < danach ? 'Nächste Woche' : z.monatName(m) + (m.slice(0, 4) !== heute.slice(0, 4) ? ' ' + m.slice(0, 4) : '');
      if (!gruppen.has(name)) gruppen.set(name, []);
      gruppen.get(name).push(x);
    }
    for (const [name, xs] of gruppen) el.append(h('div', { class: 'karte' }, h('h3', {}, name), xs.map(x => (x.projekt ? projektZeile(x) : zeile(x)))));
    if (!liste.length) el.append(h('p', { class: 'leise' }, 'Hier stehen deine Termine und alles, was in nächster Zeit wiederkommt.'));
    el.append(h('p', { class: 'leise klein' }, 'Der Titel öffnet den Eintrag, der Kreis hakt ihn ab. Wöchentliches reicht hier zwei Wochen voraus.'),
      h('button', { class: 'link', onclick: () => { ganzesJahr = !ganzesJahr; app().zeichnen(); } }, ganzesJahr ? 'Nur 2 Monate zeigen' : 'Das ganze Jahr zeigen'),
      klein ? h('button', { class: 'link', onclick: () => { kleinkram = !kleinkram; app().zeichnen(); } }, kleinkram ? 'Haushalts-Unterpunkte ausblenden' : 'Haushalts-Unterpunkte zeigen (' + klein + ')') : null);
  }

  root.KU.uiPlan = { render, zeige: r => { reiter = r; }, vorschlagsKarte, abgelehnteLink };
})(typeof globalThis !== 'undefined' ? globalThis : this);
