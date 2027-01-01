// Heute: oben der Teich mit Datum, darunter „Dein Tag“ in Blöcken und alles Weitere in Kästchen.
// Am Tablet ist oben der Teich frei, darunter stehen die Kästchen in drei Spalten, jede Tageszeit für sich (app.css).
(function (root) {
  const KU = root.KU;
  const { h, farbStil, frageZahl, melde } = KU.dom;
  let ruhendeZeigen = null; // Tag, an dem aufgeklappt ist, was wegen der Batterie ruht (nur für diese Sitzung)

  // Kreis kurz tippen = geschafft, lang drücken = nur ein bisschen (zählt voll, Kreis mit Punkt)
  function druck(kurz, lang) {
    let zeit = null, war = false;
    const ende = () => { clearTimeout(zeit); zeit = null; };
    return {
      onpointerdown: () => { war = false; ende(); if (lang) zeit = setTimeout(() => { war = true; zeit = null; if (navigator.vibrate) navigator.vibrate(15); lang(); }, 550); },
      onpointerup: ende, onpointerleave: ende, onpointercancel: ende,
      oncontextmenu: ev => ev.preventDefault(),
      onclick: () => { if (war) { war = false; return; } kurz(); },
    };
  }

  // nurHaken: der Kreis selbst wurde getippt, dann wird die Atemübung nicht erst gestartet
  function haken(e, tag, extra = {}, nurHaken) {
    const app = KU.app;
    const fertig = (opt = {}) => {
      const o = extra.mini ? { mini: true, ganz: KU.batterie.stufe(app.state, tag) !== 'voll' } : KU.mini.optionen(app.state, tag, e.id);
      frisch = e.id;
      app.aendern(s => KU.treffen.abgehakt(KU.daten.erledigen(s, e.id, app.jetzt(), Object.assign(o, opt)), e.id, tag, app.jetzt()));
      frisch = null;
      if (extra.mini) melde('Ein bisschen zählt auch.');
    };
    if (e.frosch && KU.uiFrosch && !extra.mini) return KU.uiFrosch.oeffnen(e.id);
    if (e.atmen && !extra.mini && !nurHaken) return KU.uiAtem.oeffnen();
    if (e.menge) return frageZahl('Wie viele ' + e.menge + '?', n => fertig({ menge: n }));
    fertig();
  }

  function zurueck(e, tag) {
    KU.app.aendern(s => KU.treffen.zurueck(KU.daten.rueckgaengig(s, e.id, tag, KU.app.jetzt()), e.id, tag, KU.app.jetzt()));
  }

  // Sammelkarte (Haushalt heute): aufklappbar, ein Unterpunkt genügt
  // Bei wenig Batterie und an vollen Tagen zugeklappt, sonst offen; umgeklappt merkt sich, was angetippt wurde
  const umgeklappt = new Set();
  const istZu = (id, tag) => (KU.batterie.stufe(KU.app.state, tag) !== 'voll') !== umgeklappt.has(id);
  function etwasAnderes(e, tag) {
    const was = h('input', { type: 'text', 'aria-label': 'Was war es?', placeholder: 'Was war es? Darf leer bleiben', enterkeyhint: 'done' });
    const fertig = () => {
      KU.dom.schliesse();
      KU.app.aendern(s => KU.reihe.anderesErledigen(s, e.id, was.value, KU.app.jetzt(), KU.mini.optionen(s, tag, e.id)));
      melde('✓ ' + (was.value.trim() || e.titel));
    };
    was.addEventListener('keydown', ev => { if (ev.key === 'Enter') fertig(); });
    KU.dom.oeffne([was, KU.uiSeiten.knoepfe('Abhaken', fertig)], e.titel);
    was.focus();
  }
  const alle = new Set();
  const SICHTBAR = 5;
  function unterliste(e, tag) {
    const s = KU.app.state;
    const app = KU.app;
    const kinder = s.eintraege.filter(x => x.aktiv && x.gruppe === e.id);
    if (!kinder.length) return null;
    const heute = kinder.filter(x => KU.rhythmus.heuteErledigt(s, x.id, tag));
    if (istZu(e.id, tag)) return null;
    // Ist nichts davon dran, steht trotzdem alles da: was du gemacht hast, soll sich hier abhaken lassen
    const dran = KU.reihe.unterpunkte(s, e.id, tag), nicht = (s.tage[tag] || {}).nicht || [], faellig = dran.length || heute.length || kinder.some(x => nicht.includes(x.id)) ? dran : kinder;
    const anderes = KU.reihe.andere(s, e.id, tag);
    return h('div', { class: 'unterliste' },
      anderes ? h('div', { class: 'unter-zeile erledigt' },
        h('button', { class: 'kreis-knopf klein', 'aria-label': 'Doch nicht erledigt', onclick: () => app.aendern(st => KU.reihe.anderesZurueck(st, e.id, tag, app.jetzt())) }, '✓'),
        h('span', {}, anderes)) : null,
      heute.map(x => h('div', { class: 'unter-zeile erledigt' },
        h('button', { class: 'kreis-knopf klein', 'aria-label': 'Doch nicht erledigt', onclick: () => app.aendern(st => KU.daten.rueckgaengig(st, x.id, tag, app.jetzt())) }, '✓'),
        h('span', {}, x.titel))),
      (alle.has(e.id) ? faellig : faellig.slice(0, SICHTBAR)).map(x => h('div', { class: 'unter-zeile' },
        h('button', Object.assign({ class: 'kreis-knopf klein', 'aria-label': 'Erledigt (lang drücken: nur ein bisschen)' }, druck(
          () => app.aendern(st => KU.reihe.unterErledigen(st, x.id, app.jetzt(), KU.mini.optionen(st, tag, e.id))),
          () => { app.aendern(st => KU.reihe.unterErledigen(st, x.id, app.jetzt(), { mini: true })); melde('Ein bisschen zählt auch.'); }))),
        h('span', {}, x.titel, x.link ? h('a', { class: 'link-pfeil', href: x.link, target: '_blank', rel: 'noopener', 'aria-label': 'Öffnen' }, ' ↗') : null, KU.uiWanikani.marke(x)), wegKnopf(x, tag))),
      faellig.length > SICHTBAR && !alle.has(e.id) ? h('button', { class: 'link unter-mehr', onclick: () => { alle.add(e.id); app.zeichnen(); } }, '+ ' + (faellig.length - SICHTBAR) + ' weitere') : null,
      !faellig.length ? h('div', { class: 'unter leise' }, 'Für heute ist hier alles getan.') : null,
      h('button', { class: 'link unter-anderes', onclick: () => etwasAnderes(e, tag) }, '＋ Etwas anderes'));
  }

  // Warum es heute hier steht: Vorlauf, liegen geblieben, einmal im Monat
  function lageText(e, tag) {
    if (e.frist) return KU.zeit.fristText(e.termin, tag);
    const l = e.lage;
    if (!l) return null;
    const kurz = l.soll.slice(8).replace(/^0/, '') + '.' + l.soll.slice(5, 7).replace(/^0/, '') + '.';
    if (l.phase === 'vorher') { const n = KU.zeit.abstand(tag, l.soll); return (e.vorher ? e.titel + ' ' : '') + (n === 1 ? 'morgen' : 'in ' + n + ' Tagen') + ' · ' + kurz; }
    if (e.verabredung && KU.wochenplan.ende(e)) return 'bis ' + KU.wochenplan.ende(e);
    if (e.verabredung || KU.wieder.gemeint(e)) return null; // die Uhrzeit steht vorn; Lesen, Japanisch und Sport mahnen nicht
    if (l.frei) return 'einmal im ' + KU.zeit.monatName(l.soll);
    const seit = KU.zeit.abstand(l.soll, tag);
    return seit <= 0 ? null : seit < 7 ? 'seit ' + KU.zeit.wochentagName(l.soll) : 'seit ' + kurz;
  }

  // Klein darunter, nur bei Aufgaben, die schon länger liegen
  const schrittText = (e, tag) => { const t = KU.anfang.liegtSchritt(e, tag); return t ? 'Fang so an: ' + t : null; };

  // Wegklicken: heute nicht
  const WEG = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  const wegKnopf = (e, tag) => h('button', { class: 'heute-nicht', 'aria-label': 'Heute nicht: ' + e.titel, title: 'Heute nicht. Kommt wieder, wenn es noch dran ist', html: WEG,
    onpointerdown: ev => ev.stopPropagation(), onclick: ev => { ev.stopPropagation(); beiseite(e, tag); } });

  // Abgehakter Termin: gleich den nächsten eintragen
  function folgeZeile(e, halt) {
    const n = KU.folge.naechster(KU.app.state, e);
    if (n) return h('div', { class: 'unter' }, 'Nächster: ' + KU.zeit.datumLang(n.termin));
    return h('button', Object.assign({}, halt, { class: 'link folge-knopf', onclick: ev => {
      ev.stopPropagation();
      const tag = h('input', { type: 'date', value: KU.folge.vorschlag(KU.app.state, e) || '', min: KU.zeit.plusTage(KU.app.heute(), 1) }), uhr = h('input', { type: 'time', value: '' }), fehler = h('div', { class: 'fehler', 'aria-live': 'polite' });
      KU.dom.oeffne([h('div', { class: 'feld-reihe' }, KU.uiSeiten.feld('Tag', tag), KU.uiSeiten.feld('Uhrzeit, wenn sie feststeht', uhr)), fehler, KU.uiSeiten.knoepfe('Eintragen', () => {
        if (!(tag.value > KU.app.heute())) { fehler.textContent = 'Wähle einen Tag nach heute.'; return; }
        KU.dom.schliesse();
        KU.app.aendern(s => KU.folge.anlegen(s, e, { termin: tag.value, uhrzeit: uhr.value || null }, KU.app.jetzt()));
        melde('Steht im Kalender: ' + KU.zeit.datumLang(tag.value));
      })], 'Nächster Termin: ' + e.titel);
    } }), '＋ Nächster Termin');
  }

  let gedreht = null;

  // Am Handy hat eine Zeile keine Knöpfe rechts: lange drücken öffnet, was sonst noch geht
  const LANG = 'kurashi-lang'; // auf diesem Gerät schon einmal lange gedrückt, dann verschwindet der Hinweis
  const kennt = () => { try { return !!KU.ablage.ort().getItem(LANG); } catch (e) { return true; } };
  let raeumt = false; // Umräumen am Handy: Griffe an Zeilen und Kästchen sind zu sehen
  const raeumen = an => { raeumt = an; KU.app.zeichnen(); };
  const wahlListe = liste => h('div', { class: 'wahl' }, liste.filter(Boolean).map(([name, text, tun]) => h('button', { class: 'wahl-knopf', onclick: () => { KU.dom.schliesse(); tun(); } }, h('strong', {}, name), text ? h('span', { class: 'leise' }, text) : null)));
  const beiseite = (e, tag) => { KU.app.aendern(s => KU.reihe.heuteNicht(s, tag, e.id, KU.app.jetzt())); melde('Für heute weg.', ['Rückgängig', () => KU.app.aendern(s => KU.reihe.heuteDoch(s, tag, e.id, KU.app.jetzt()))]); };
  function menue(e, tag, bisschen, verschiebbar, verschieben = () => raeumen(true)) {
    try { KU.ablage.ort().setItem(LANG, '1'); } catch (x) { /* dann bleibt der Hinweis stehen */ }
    KU.dom.oeffne(wahlListe([
      ['Heute nicht', 'Kommt wieder, wenn es noch dran ist', () => beiseite(e, tag)],
      bisschen && ['Nur ein bisschen', 'Zählt auch', bisschen],
      verschiebbar && ['Verschieben', null, verschieben],
      ['Bearbeiten', null, () => KU.uiEintrag.formular(KU.app.state.eintraege.find(x => x.id === e.id))]]), e.titel);
  }

  const schlicht = e => !e.verabredung && KU.tagesplan.muss(KU.app.state, e);

  // Eine geschaffte Gewohnheit bleibt farbig stehen und sagt, wie oft es diese Woche schon war
  let frisch = null; // gerade abgehakt: der Haken hüpft einmal
  function wocheText(e, tag) {
    const woche = KU.zeit.wochenTage(tag);
    const n = new Set(KU.daten.erledigungen(KU.app.state).filter(x => x.eintragId === e.id && woche.includes(x.tag)).map(x => x.tag)).size;
    return n > 1 ? 'schon ' + n + '-mal diese Woche' : null;
  }

  // griff: der Knopf zum Verschieben, oder nichts
  function karte(e, tag, erledigt, griff) {
    const farbe = KU.tracker.farbe(KU.app.state, e);
    const istFrosch = e.frosch && !erledigt;
    const stat = istFrosch ? KU.frosch.statistik(KU.app.state) : null;
    const mini = KU.mini.optionen(KU.app.state, tag, e.id).mini;
    const weg = KU.weg.text(KU.app.state, e, tag);
    const text = istFrosch && e.ersterSchritt ? e.ersterSchritt : mini && e.mini ? (e.weg ? (e.kurz || e.titel) + ': ' + e.mini : e.mini) : e.lage && e.lage.phase === 'vorher' && e.vorher ? e.vorher : e.titel;
    const unter = istFrosch
      ? 'Frosch' + (e.ersterSchritt ? ' · ' + e.titel : '') + (stat && stat.anzahl ? ' · deine Frösche ⌀ ' + stat.schnittEcht + ' Min' : '')
      : weg ? (erledigt ? null : weg) : mini ? 'Klein reicht · ' + e.titel : !erledigt && KU.ruhe.zuerst(KU.app.state, tag) === e.id ? 'Zuerst' + (e.ersterSchritt ? ' · erster Schritt: ' + e.ersterSchritt : '') : (erledigt ? null : lageText(e, tag)) || (erledigt ? null : KU.uiSport.beweisText(e) || KU.projekte.name(KU.app.state, e) || schrittText(e, tag));
    const hatKinder = KU.app.state.eintraege.some(x => x.aktiv && x.gruppe === e.id);
    const warMini = erledigt && KU.daten.erledigungen(KU.app.state).some(x => x.eintragId === e.id && x.tag === tag && x.mini && !x.ganz);
    const kannMini = !erledigt && !istFrosch && !hatKinder && e.mini && e.mini.trim() && !(e.weg && mini) && KU.batterie.stufe(KU.app.state, tag) === 'voll';
    // Ganze Karte: kurz tippen = geschafft (umgedreht: die Mini-Variante), lang drücken = umdrehen.
    // Bei Sammelkarten hakt der Kreis die Karte selbst ab, der Rest klappt auf und zu.
    // Ohne Mini-Variante heißt lang drücken „nur ein bisschen“.
    const umdrehen = () => { gedreht = e.id; KU.app.aendern(s => KU.mini.miniUmschalten(s, tag, e.id, KU.app.jetzt())); };
    const klappen = () => { umgeklappt.has(e.id) ? umgeklappt.delete(e.id) : umgeklappt.add(e.id); KU.app.zeichnen(); };
    const bisschen = hatKinder || istFrosch || e.verabredung ? null : kannMini ? umdrehen : () => haken(e, tag, { mini: true });
    const lang = raeumt ? null : breit() ? bisschen : () => menue(e, tag, bisschen, !!griff);
    const bedienung = erledigt ? (hatKinder ? { onclick: klappen } : {})
      : hatKinder ? druck(klappen, breit() ? null : lang) : druck(() => haken(e, tag), lang);
    const halt = { onpointerdown: ev => ev.stopPropagation(), onclick: ev => ev.stopPropagation() };
    const dreht = gedreht === e.id;
    if (dreht) gedreht = null;
    const zeile = h('div', Object.assign({ class: 'karte-zeile tag-karte tippbar' + (e.verabredung ? ' termin' : '') + (schlicht(e) ? ' schlicht' : erledigt && !e.verabredung ? ' freude' : '') + (frisch === e.id && erledigt ? ' frisch' : '') + (erledigt ? ' erledigt' : '') + (istFrosch ? ' frosch' : '') + (dreht ? ' dreht' : '') + (mini && !erledigt && !e.weg ? ' ist-mini' : '') + (e.ueberfaellig && !KU.wieder.gemeint(e) ? ' ueberfaellig' : ''), style: { '--f': 'var(--' + (istFrosch ? 'matcha' : farbe) + ')', '--f-soft': 'var(--' + (istFrosch ? 'matcha' : farbe) + '-soft)' } }, bedienung),
      e.verabredung ? h('span', { class: 'termin-uhr' }, e.uhrzeit && !(e.lage && e.lage.phase === 'vorher') ? e.uhrzeit : '') : null,
      h('button', Object.assign({ class: 'kreis-knopf' + (erledigt && warMini ? ' mini' : ''), 'aria-label': erledigt ? 'Doch nicht erledigt' : 'Erledigt' },
        erledigt ? Object.assign({}, halt, { onclick: ev => { ev.stopPropagation(); zurueck(e, tag); } }) : e.atmen || hatKinder ? Object.assign({}, halt, { onclick: ev => { ev.stopPropagation(); haken(e, tag, {}, true); } }) : {}), erledigt ? (warMini ? '·' : '✓') : e.verabredung ? '✓' : ''),
      h('div', { class: 'zeile-text' },
        h('div', {}, text, e.link ? h('a', Object.assign({ class: 'link-pfeil', href: e.link, target: '_blank', rel: 'noopener', 'aria-label': 'Öffnen' }, halt), ' ↗') : erledigt ? null : KU.uiSeiten.zurKarte(e, halt), erledigt ? null : KU.uiWanikani.marke(e)),
        unter || (erledigt && !schlicht(e) && !e.verabredung && wocheText(e, tag)) ? h('div', { class: 'unter' }, (erledigt && !schlicht(e) && !e.verabredung && wocheText(e, tag)) || unter) : null,
        hatKinder ? h('div', { class: 'unter' }, (erledigt ? 'zählt schon · ' : 'eine Sache genügt · ') + (istZu(e.id, tag) ? 'aufklappen\u00a0▾' : 'zuklappen\u00a0▴')) : null),
      erledigt || raeumt ? null : wegKnopf(e, tag), griff);
    if (erledigt && KU.folge.passt(e)) zeile.querySelector('.zeile-text').append(folgeZeile(e, halt));
    const aussen = hatKinder ? h('div', { class: 'sammel', style: { '--f': 'var(--' + farbe + ')' } }, zeile, unterliste(e, tag)) : zeile;
    aussen.setAttribute('data-id', e.id);
    if (erledigt) aussen.setAttribute('data-fertig', '');
    return aussen;
  }

  // Morgens und abends: Festes steht als kleiner Haken neben Wasser und Co., ohne Karte
  const alsHaken = e => !schlicht(e) && !e.verabredung && !e.frosch && !KU.app.state.eintraege.some(x => x.aktiv && x.gruppe === e.id);
  function kleinerHaken(e, tag, erledigt, wohin) {
    const f = KU.tracker.farbe(KU.app.state, e), kurz = () => (raeumt ? wohin(e) : erledigt ? zurueck(e, tag) : haken(e, tag));
    return h('button', Object.assign({ class: 'kleiner-haken' + (erledigt ? ' an' : ''), 'aria-pressed': String(erledigt), 'data-id': e.id, 'data-fertig': erledigt, style: { '--f': 'var(--' + f + ')', '--f-soft': 'var(--' + f + '-soft)' } },
      druck(kurz, erledigt || raeumt ? null : () => menue(e, tag, () => haken(e, tag, { mini: true }), true, () => wohin(e)))), h('span', { class: 'kreis-knopf klein', 'aria-hidden': 'true' }, erledigt ? '✓' : ''), (e.kurz || e.titel) + (!erledigt && KU.wieder.istKlein(KU.app.state, tag, e.id) ? ': ' + e.mini : ''), erledigt ? null : KU.uiWanikani.marke(e));
  }

  // „Auch gemacht…“: alles nachtragen, was nicht (mehr) in der Reihe steht – Extras zählen voll
  // Etwas, das nirgends steht (Einkaufen): Text + Bereich, zählt heute für diesen Bereich
  function freiFeld() {
    const app = KU.app;
    const bereiche = app.state.einstellungen.bereiche || [];
    let gewaehlt = null;
    const titel = h('input', { type: 'text', placeholder: 'Etwas anderes, z. B. Einkaufen', 'aria-label': 'Was hast du noch geschafft?' });
    const chips = bereiche.map(b => h('button', { class: 'chip', style: farbStil(b.farbe), 'aria-pressed': 'false', onclick: ev => {
      gewaehlt = gewaehlt === b.id ? null : b.id;
      chips.forEach(c => c.setAttribute('aria-pressed', String(c === ev.currentTarget && !!gewaehlt)));
    } }, b.name));
    const speichern = () => {
      const t = titel.value.trim();
      if (!t) return titel.focus();
      if (!gewaehlt) return melde('Zu welchem Bereich gehört es?');
      KU.dom.schliesse();
      app.aendern(st => KU.daten.freiErledigt(st, { titel: t, bereich: gewaehlt }, app.jetzt()));
      melde('✓ ' + t);
    };
    titel.addEventListener('keydown', ev => { if (ev.key === 'Enter') speichern(); });
    return h('div', { class: 'frei-feld' },
      h('h4', {}, 'Etwas anderes'), titel,
      h('p', { class: 'leise' }, 'Zählt für den Bereich:'),
      h('div', { class: 'chips' }, chips),
      h('button', { class: 'knopf', onclick: speichern }, 'Eintragen'));
  }

  function auchGemacht(tag) {
    const app = KU.app;
    const s = app.state;
    const fertig = new Set(KU.daten.erledigungen(s).filter(x => x.tag === tag).map(x => x.eintragId));
    const liste = s.eintraege.filter(e => e.aktiv && !e.gruppe && !e.zaehler && !(e.turnus && e.turnus.art === 'jahr') && (e.art === 'gewohnheit' || e.art === 'mensch') && (!fertig.has(e.id) || e.menge))
      .sort((a, b) => (b.nurNachtragen ? 1 : 0) - (a.nurNachtragen ? 1 : 0));
    const knopf = e => h('button', { class: 'chip', style: farbStil(KU.tracker.farbe(s, e)), onclick: () => {
      KU.dom.schliesse();
      const los = (opt = {}) => app.aendern(st => KU.daten.erledigen(st, e.id, app.jetzt(), opt));
      if (e.menge) frageZahl('Wie viele ' + e.menge + '?' + (fertig.has(e.id) ? ' (kommt dazu)' : ''), n => los({ menge: n }));
      else { los(); melde('✓ ' + e.titel); }
    } }, (fertig.has(e.id) ? '＋ ' : '') + (e.kurz || e.titel));
    // Haushalts-Unterpunkte, auch wenn sie gerade nicht dran sind (Vorhänge): zugeklappt, damit es kurz bleibt
    const sammel = s.eintraege.filter(e => e.aktiv && !e.gruppe).map(e => [e, s.eintraege.filter(x => x.aktiv && x.gruppe === e.id && !fertig.has(x.id))]).filter(([, k]) => k.length)
      .map(([e, kinder]) => h('details', { class: 'mehr-felder' }, h('summary', {}, e.titel + ': einzelne Sache (' + kinder.length + ')'),
        h('div', { class: 'chips' }, kinder.map(x => h('button', { class: 'chip', style: farbStil(KU.tracker.farbe(s, e)), onclick: () => {
          KU.dom.schliesse();
          const los = (opt = {}) => { app.aendern(st => KU.reihe.unterErledigen(st, x.id, app.jetzt(), opt)); melde('✓ ' + x.titel); };
          if (x.menge) frageZahl('Wie viele ' + x.menge + '?', n => los({ menge: n })); else los();
        } }, x.titel)))));
    KU.dom.oeffne(h('div', {},
      h('p', { class: 'leise' }, 'Zählt für Kreise, Monats- und Jahresziele.'),
      h('div', { class: 'chips' }, liste.map(knopf)), sammel, freiFeld(tag)), 'Auch gemacht');
  }

  // So viele Gewohnheiten sind heute abgehakt: für jede schwimmt ein Koi mehr im Teich
  function gewohnheitenFertig() {
    const s = KU.app.state, tag = KU.app.heute();
    return s.tage[tag] ? KU.batterie.sicht(s, tag).fertig.filter(e => !e.verabredung && !schlicht(e)).length : 0;
  }

  // Die Kästchen: wo sie stehen, merkt sich jedes Gerät selbst (kaesten.js)
  const breit = () => root.matchMedia('(min-width: 900px)').matches;
  const NAMEN = { hinweise: 'Hinweise', tag: 'Dein Tag', termine: 'Termine', morgens: 'Morgens', mittags: 'Gewohnheiten', todos: 'To-dos', abends: 'Abends', aktionen: 'Eintragen', akku: 'Batterie', wasser: 'Wasser', packen: 'Bereitlegen', zettel: 'Feierabend-Zettel', atmen: 'Atmen', monat: 'Monatsziele', bewerbung: 'Bewerbung', mehr: 'Nachtragen und Deine Tage', widget: 'Widget', ritual: 'Tag abschließen' };
  const name = id => NAMEN[id] || KU.uiAnsichten.NAMEN[id];
  const SPALTEN = ['links', 'mitte', 'rechts'];
  function kasten(id, inhalt) {
    const setze = alles => { KU.kaesten.merken(alles); KU.app.zeichnen(); };
    const nach = (spalte, vor) => setze(KU.kaesten.verschieben(KU.kaesten.lesen(), breit(), id, spalte, vor));
    // Ohne Ziehen: dasselbe über Knöpfe, gerechnet mit den Kästchen, die gerade zu sehen sind
    const wohin = () => {
      const el = document.querySelector('[data-kasten="' + id + '"]'), spalte = el.parentElement;
      const nachbarn = [...spalte.querySelectorAll(':scope > [data-kasten]')], i = nachbarn.indexOf(el), kennung = x => x.getAttribute('data-kasten'), sp = spalte.getAttribute('data-spalte');
      const wahl = (text, tun) => h('button', { class: 'wahl-knopf', onclick: () => { KU.dom.schliesse(); tun(); } }, h('strong', {}, text));
      KU.dom.oeffne([h('div', { class: 'wahl' },
        i > 0 ? wahl('Weiter nach oben', () => nach(sp, kennung(nachbarn[i - 1]))) : null,
        i < nachbarn.length - 1 ? wahl('Weiter nach unten', () => nach(sp, nachbarn[i + 2] ? kennung(nachbarn[i + 2]) : null)) : null,
        sp === 'eins' ? null : [['Eine Spalte nach links', -1], ['Eine Spalte nach rechts', 1]].map(([text, d]) => { const s = SPALTEN[SPALTEN.indexOf(sp) + d]; return s ? wahl(text, () => nach(s, null)) : null; })),
      h('p', { class: 'leise' }, 'Du kannst es auch am kleinen Balken ziehen.'),
      h('div', { class: 'reihe-knoepfe' }, KU.kaesten.DAZU.includes(id) ? h('button', { class: 'link', onclick: () => { KU.dom.schliesse(); KU.uiAnsichten.weg(id); } }, 'Von der Startseite nehmen') : null, h('button', { class: 'link', onclick: () => { KU.dom.schliesse(); setze(KU.kaesten.zuruecksetzen(KU.kaesten.lesen(), breit())); } }, 'Alles wie am Anfang'))], name(id));
    };
    return h('section', { class: 'kasten k-' + id, 'data-kasten': id }, KU.uiZiehen.kastenGriff({ name: name(id), ablegen: nach, tippen: wohin }), inhalt);
  }

  // Eine Karte für den ganzen Tag: erst die Termine, dann morgens (Sonne), Gewohnheiten und To-dos ohne Uhrzeit, abends (Mond).
  // Die Mitte steht immer da; morgens und abends sind eine Zeile, solange sie nicht dran sind, und klappen auf Tipp auf.
  const strich = d => '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>';
  const ZEICHEN = { morgen: strich('<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"/>'), abend: strich('<path d="M19.5 14.8A8 8 0 1 1 9.2 4.5a6.4 6.4 0 0 0 10.3 10.3z"/>') };
  const geklappt = new Map();
  // Handy: ein Kästchen mit allem. Tablet: Termine, jede Tageszeit und die Knöpfe je für sich
  function deinTag(tag, sicht, zeigeRuhende, aktionen) {
    const s = KU.app.state;
    const plan = KU.tagesplan;
    const { offen, ruht } = sicht, fertig = sicht.fertig.filter(e => !KU.fest.istFrage(e)); // danach fragt der Tagesabschluss
    const beginn = plan.beginn(s, tag);
    const dran = plan.jetztDran(s, KU.zeit.tagUndStunde(KU.app.jetzt()).stunde, tag);
    const haken = KU.uiTag.kleineHaken(tag);
    const erledigt = plan.bloecke(s, tag, fertig);
    const bloecke = plan.bloecke(s, tag, offen).map((b, i) => Object.assign(b, { fertig: erledigt[i].liste, kleines: haken.some(x => x.zeit === b.id) }));
    const jetztNr = bloecke.findIndex(b => b.id === dran);

    const ablegen = e => (zeit, vor) => {
      const listen = bloecke.map(b => [b.id, b.liste.map(x => x.id)]);
      const vorher = listen.find(([, ids]) => ids.includes(e.id))[0];
      const ohne = listen.map(([id, ids]) => [id, ids.filter(x => x !== e.id)]);
      const ziel = ohne.find(([id]) => id === zeit)[1];
      ziel.splice(vor && ziel.includes(vor) ? ziel.indexOf(vor) : ziel.length, 0, e.id);
      if (JSON.stringify(ohne) === JSON.stringify(listen)) return;
      KU.app.aendern(st => plan.verschieben(st, tag, e.id, zeit, ohne.flatMap(x => x[1]), KU.app.jetzt()));
      if (vorher !== zeit) melde(zeit === 'tag' ? 'Steht ab jetzt ohne Uhrzeit da.' : 'Steht ab jetzt bei „' + bloecke.find(b => b.id === zeit).name + '“.');
    };
    const wohin = e => KU.dom.oeffne([h('div', { class: 'wahl' }, bloecke.map(b => h('button', { class: 'wahl-knopf' + (b.liste.includes(e) ? ' an' : ''), onclick: () => { KU.dom.schliesse(); if (!b.liste.includes(e)) ablegen(e)(b.id, null); } }, h('strong', {}, b.name)))),
      h('p', { class: 'leise' }, 'Du kannst es auch am Griff an die richtige Stelle ziehen.'),
      h('div', { class: 'reihe-knoepfe' }, h('button', { class: 'knopf', onclick: () => { const x = s.eintraege.find(y => y.id === e.id); KU.dom.schliesse(); KU.uiEintrag.formular(x); } }, 'Bearbeiten'))], 'Wann passt es am besten?');
    const griff = e => KU.uiZiehen.griff({ name: e.titel, ablegen: ablegen(e), tippen: () => wohin(e) });

    // Erst, was ich will (farbige Karten), dann, was halt sein muss (schmale Zeilen). Nur in der Mitte trennt eine Überschrift beides
    const gruppe = (b, id, name, passt) => {
      const o = b.liste.filter(passt), f = b.fertig.filter(passt);
      return o.length || f.length ? [name ? h('div', { class: 'block-kopf fest zwischen' }, h('span', { class: 'block-name' }, name)) : null, h('div', { class: 'gruppe ' + id, 'data-gruppe': id }, o.map(e => karte(e, tag, false, griff(e))), f.map(e => karte(e, tag, true)))] : null;
    };
    const mitte = b => {
      const alle = [...b.liste, ...b.fertig], will = alle.some(e => !schlicht(e)), muss = alle.some(schlicht);
      return h('div', { class: 'block auf' + (alle.length || b.kleines ? '' : ' leer'), 'data-block': b.id },
        h('div', { class: 'block-kopf fest' }, h('span', { class: 'block-name' }, muss && !will ? 'To-dos' : 'Gewohnheiten'), alle.length || b.kleines ? null : h('span', { class: 'block-stand' }, 'nichts geplant')),
        h('div', { class: 'block-liste' }, KU.uiTag.kleineReihe(tag, b.id), gruppe(b, 'will', null, e => !schlicht(e)), gruppe(b, 'muss', will ? 'To-dos' : null, schlicht)));
    };
    // Tablet: Gewohnheiten und To-dos als zwei Kästchen. data-nur: beim Ziehen nimmt jedes nur Seinesgleichen auf
    const teil = (b, id, name, passt, kleine) => {
      const inhalt = gruppe(b, id, null, passt), da = inhalt || (kleine && b.kleines);
      return h('div', { class: 'block auf' + (da ? '' : ' leer'), 'data-block': b.id, 'data-nur': id },
        h('div', { class: 'block-kopf fest' }, h('span', { class: 'block-name' }, name), da ? null : h('span', { class: 'block-stand' }, 'nichts geplant')),
        h('div', { class: 'block-liste' }, kleine ? KU.uiTag.kleineReihe(tag, b.id) : null, inhalt));
    };
    const hakenReihe = b => {
      const eigene = [...b.liste.filter(alsHaken).map(e => kleinerHaken(e, tag, false, wohin)), ...b.fertig.filter(alsHaken).map(e => kleinerHaken(e, tag, true, wohin))];
      const reihe = KU.uiTag.kleineReihe(tag, b.id) || (eigene.length ? h('div', { class: 'kleine-reihe', role: 'group', 'aria-label': 'Kleine Haken' }) : null);
      if (reihe) { reihe.setAttribute('data-gruppe', 'will'); reihe.append(...eigene); }
      return reihe;
    };
    const block = (b, i) => {
      if (b.id === 'tag') return mitte(b);
      const schluessel = tag + dran + b.id;
      const n = b.liste.length + haken.filter(x => x.zeit === b.id && !x.an).length, etwas = !!(b.liste.length || b.fertig.length || b.kleines);
      const offenJetzt = geklappt.has(schluessel) ? geklappt.get(schluessel) : etwas && (breit() || n > 0 || i >= jetztNr); // vorbei und alles getan: eine Zeile
      const wann = b.id === dran ? 'jetzt' : i > jetztNr ? 'ab ' + beginn[b.id] + ' Uhr' : null;
      const stand = offenJetzt ? null : n ? n + ' offen' : etwas ? 'geschafft' : 'nichts geplant';
      return h('div', { class: 'block' + (offenJetzt ? ' auf' : '') + (etwas ? '' : ' leer'), 'data-block': b.id },
        h('button', { class: 'block-kopf', 'aria-expanded': String(offenJetzt), onclick: () => { geklappt.set(schluessel, !offenJetzt); KU.app.zeichnen(); } },
          h('span', { class: 'block-zeichen', html: ZEICHEN[b.id] }), h('span', { class: 'block-name' }, b.name), h('span', { class: 'block-stand' }, [wann, stand].filter(Boolean).join(' · ')), h('span', { class: 'block-pfeil', 'aria-hidden': 'true' })),
        offenJetzt ? h('div', { class: 'block-liste' }, hakenReihe(b), gruppe(b, 'muss', null, e => !alsHaken(e))) : null);
    };
    const termine = [...offen.filter(e => e.verabredung).map(e => karte(e, tag, false)), ...fertig.filter(e => e.verabredung).map(e => karte(e, tag, true))];
    const fest = KU.tagesart.fuer(s, tag).filter(x => x.von).map(x => h('button', { class: 'fest-zeile', onclick: () => KU.uiWoche.festeZeiten(() => KU.dom.schliesse()) }, h('span', { class: 'fest-uhr' }, x.von + (x.bis ? ' – ' + x.bis : '')), h('span', {}, x.name)));
    const arbeit = KU.wochenplan.arbeitAm(s, tag);
    if (arbeit) fest.unshift(h('button', { class: 'fest-zeile', onclick: () => KU.uiWoche.deineTage() }, h('span', { class: 'fest-uhr' }, arbeit.von + ' – ' + arbeit.bis), h('span', {}, { zuhause: 'Homeoffice', buero: 'Büro' }[arbeit.ort] || 'Arbeit')));
    const n = ruht.length;
    const oben = termine.length || fest.length ? [h('div', { class: 'tag-abschnitt' }, 'Termine'), fest, termine] : null;
    const unten = [offen.length ? null : h('p', { class: fertig.length ? 'geschafft' : 'leise' }, fertig.length ? 'Für heute ist alles geschafft. Der Rest des Tages gehört dir.' : sicht.krank ? 'Heute musst du nichts. Ruh dich aus.' : sicht.gefragt ? 'Sonst steht heute nichts an.' : n ? 'Heute steht nichts an. Genieß den Tag.' : (breit() ? 'Noch leer. Mit „＋ Gewohnheit“ fängst du an.' : 'Noch leer. Mit dem ＋ unten fängst du an.')),
      n ? h('button', { class: 'link ruht-knopf', 'aria-expanded': String(zeigeRuhende), onclick: () => { ruhendeZeigen = zeigeRuhende ? null : tag; KU.app.zeichnen(); } }, (n === 1 ? '1 Sache ruht heute' : n + ' Sachen ruhen heute') + (zeigeRuhende ? ' ▴' : ' ▾')) : null,
      n && zeigeRuhende ? h('div', { class: 'ruhende' }, KU.anfang.nachTageszeit(ruht).map(e => karte(e, tag, false))) : null];
    if (!breit()) return { tag: h('div', { class: 'reihe dein-tag', role: 'group', 'aria-label': 'Dein Tag' }, oben, bloecke.map(block), unten, offen.length && !raeumt && !kennt() ? h('p', { class: 'leise klein lang-hinweis' }, 'Eine Zeile lange drücken: verschieben oder bearbeiten.') : null) };
    const fach = (name, ...inhalt) => h('div', { class: 'karte reihe dein-tag', role: 'group', 'aria-label': name }, inhalt);
    const [morgens, mittags, abends] = bloecke.map((b, i) => fach(b.id === 'tag' ? 'Gewohnheiten' : b.name, b.id === 'tag' ? teil(b, 'will', 'Gewohnheiten', e => !schlicht(e), true) : block(b, i)));
    const ohneUhr = bloecke.find(b => b.id === 'tag'), todos = [...ohneUhr.liste, ...ohneUhr.fertig].some(schlicht) ? fach('To-dos', teil(ohneUhr, 'muss', 'To-dos', schlicht)) : null;
    return { termine: oben && fach('Termine', oben), morgens, mittags, todos, abends, aktionen: fach('Eintragen', unten, aktionen) };
  }

  function render(el) {
    const app = KU.app;
    const tag = app.heute();
    if (!app.state.tage[tag] || !app.state.tage[tag].festgelegt || (KU.reihe.unbenutzt(app.state, tag) && KU.reihe.baue(app.state, tag).length)) {
      app.aendern(s => KU.reihe.festschreiben(s, tag, app.jetzt()));
      return;
    }
    if (KU.reihe.ergaenzen(app.state, tag, app.jetzt()) !== app.state) { app.aendern(s => KU.reihe.ergaenzen(s, tag, app.jetzt())); return; }
    const s = app.state;
    const t = s.tage[tag];
    const alles = KU.batterie.sicht(s, tag), gefragt = KU.wieder.plan(s, tag).frage;
    const sicht = gefragt ? Object.assign({}, alles, { gefragt, offen: alles.offen.filter(e => e.id !== gefragt.id) }) : alles; // dazu fragt die Karte oben
    const wo = [...new Set([{ buero: 'Büro', zuhause: 'Homeoffice', frei: 'Frei' }[KU.tagesart.ort(s, tag)] || '', KU.uiRuhe.vollNamen(tag), ...KU.tagesart.fuer(s, tag).map(x => x.name)])].filter(Boolean).join(' · ');
    const stunde = KU.zeit.tagUndStunde(app.jetzt()).stunde;
    const vollerTag = KU.ruhe.istVoll(s, tag);
    const datum = KU.zeit.wochentagName(tag) + ', ' + KU.zeit.datumLang(tag);
    const oben = h('div', { class: 'heute-oben' });
    const teile = {}; // Kästchen, die heute etwas zu zeigen haben
    const dazu = (wohin, x) => { if (x) wohin.append(x); };

    el.append(
      h('header', { class: 'heute-kopf' },
        h('div', {}, h('h1', { class: 'tag-titel gross' + (datum.length > 20 ? ' lang' : '') }, datum),
          wo ? h('button', { class: 'tag-ort', title: 'Ändern', onclick: () => KU.uiWoche.deineTage() }, wo) : null),
        breit() ? (KU.uiAnmelden.hinweis() ? null : h('button', { class: 'ansicht-plus', onclick: () => KU.uiAnsichten.waehlen() }, '＋ Ansicht')) : KU.uiTag.batterieZeichen(tag)));

    // Hinweise kommen einzeln und nur, wenn sie gerade dran sind
    // Solange die eigenen Sachen noch im Konto liegen, steht nur das da: einzurichten gibt es hier noch nichts
    const neuesGeraet = KU.uiAnmelden.hinweis();
    dazu(oben, neuesGeraet || KU.uiAnmelden.warnung());
    if (!neuesGeraet) dazu(oben, KU.uiWieder.krankKarte(tag) || KU.uiWieder.karte(tag));
    if (!neuesGeraet && !sicht.krank) dazu(oben, KU.uiSport.tageKarte());
    const winter = neuesGeraet ? null : KU.uiRuhe.angebot();
    dazu(oben, winter);
    if (!neuesGeraet) dazu(oben, KU.uiWoche.sonntagsKarte(tag));
    oben.append(...KU.uiSport.frageKarten(tag));

    // Ab dem 1. Januar einmal fragen: die Probezeit im Dezember soll nicht mitzählen
    const neustart = !neuesGeraet && KU.daten.neustartFragen(s, tag);
    if (neustart) {
      oben.append(h('div', { class: 'karte planen' },
        h('h3', {}, 'Frisch ins neue Jahr'),
        h('p', { class: 'leise' }, 'Kreise und Ziele beginnen bei null, der Dezember zählt nicht mit. Deine Einträge bleiben, und die App weiß weiter, was du wann zuletzt gemacht hast.'),
        h('div', { class: 'reihe-knoepfe' },
          h('button', { class: 'link', onclick: () => app.aendern(st => KU.daten.neustart(st, null, app.jetzt())) }, 'Dezember mitzählen'),
          h('button', { class: 'knopf haupt', onclick: () => { app.aendern(st => KU.daten.neustart(st, KU.daten.NEUSTART_TAG, app.jetzt())); melde('Alles beginnt bei null.'); } }, 'Frisch starten'))));
    }

    // Eine Woche vor Monatsbeginn: Monatsziele für den nächsten Monat sammeln
    const planMonat = !neuesGeraet && KU.monatsziele.planen(s, tag);
    if (planMonat && KU.uiMonat) {
      const n = KU.monatsziele.liste(s, planMonat).length;
      oben.append(h('div', { class: 'karte planen' },
        h('h3', {}, KU.zeit.monatName(planMonat) + ' planen'),
        h('p', { class: 'leise' }, n ? n + (n === 1 ? ' Monatsziel steht. Noch eins?' : ' Monatsziele stehen. Noch eins?') : 'Was willst du im ' + KU.zeit.monatName(planMonat) + ' schaffen?'),
        h('div', { class: 'reihe-knoepfe' },
          h('button', { class: 'link', onclick: () => app.aendern(st => KU.monatsziele.geplant(st, planMonat, app.jetzt())) }, 'Fertig geplant'),
          h('button', { class: 'knopf haupt', onclick: () => KU.uiMonat.monatszielFormular(planMonat) }, '＋ Monatsziel'))));
    }
    if (!neuesGeraet && !winter && !neustart && !planMonat && sicht.stufe === 'voll') dazu(oben, KU.uiWeg.angebot(breit()));

    const zeigeRuhende = ruhendeZeigen === tag;
    const mehr = () => {
      // Was wegen der Batterie ruht, kommt zuerst; erst danach etwas Neues
      if (sicht.ruht.length && !zeigeRuhende) { ruhendeZeigen = tag; app.zeichnen(); return; }
      const r = KU.reihe.mehr(app.state, tag, app.jetzt());
      if (!r.neu) { melde('Für heute ist alles da.'); return; }
      app.aendern(() => r.state);
    };
    if (oben.childNodes.length) teile.hinweise = oben;
    Object.assign(teile, deinTag(tag, sicht, zeigeRuhende, h('div', { class: 'aktionen' },
      h('button', { class: 'knopf breit', onclick: mehr }, 'Mehr?'),
      h('button', { class: 'knopf', onclick: () => KU.uiEintrag.neueGewohnheit() }, '＋ Gewohnheit'),
      h('button', { class: 'knopf rund', 'aria-label': 'Einsprechen', onclick: () => KU.uiEintrag && KU.uiEintrag.sprechen(), html: KU.dom.MIKRO }),
      h('button', { class: 'knopf rund haupt', 'aria-label': 'Kopf leeren', onclick: () => KU.uiKopf.oeffnen() }, '＋'))));

    if (breit()) teile.akku = KU.uiTag.akku(tag);
    if (!neuesGeraet) teile.wasser = KU.uiWasser.karte(tag);
    teile.packen = KU.uiTag.packKarte(tag);
    if (!neuesGeraet) teile.zettel = KU.uiTag.zettel(tag);
    if (breit()) teile.atmen = KU.uiAtem.kachel(tag);
    teile.monat = KU.uiTag.monatsziele(tag);
    // An vollen Tagen und bei wenig Batterie drängelt die Bewerbung nicht
    if (!vollerTag && sicht.stufe === 'voll') teile.bewerbung = KU.uiBewerbung.kurz();

    // Tagesende: zwei ruhige Pillen, darunter das Abendritual als Karte (abends kräftiger)
    const kreise = KU.tracker.bereichsKreise(s, tag);
    const voll = kreise.filter(k => k.zustand !== 'leer').length;
    const ico = d => h('span', { class: 'pille-ico', 'aria-hidden': 'true', html: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + d + '</svg>' });
    const PLUS = '<path d="M12 5v14M5 12h14"/>';
    const TAG = '<rect x="4" y="5.5" width="16" height="15" rx="2.5"/><path d="M8 3.5v4M16 3.5v4M4 10h16"/>';
    const MOND = '<path d="M19.5 14.8A8 8 0 1 1 9.2 4.5a6.4 6.4 0 0 0 10.3 10.3z"/>';
    if (breit()) teile.mehr = h('div', { class: 'pillen' },
        h('button', { class: 'pille', title: 'Was du sonst noch gemacht hast', onclick: () => auchGemacht(tag) }, ico(PLUS), 'Nachtragen'),
        h('button', { class: 'pille', title: 'Homeoffice, Büro, feste Zeiten: was an welchem Tag ansteht', onclick: () => KU.uiWoche.deineTage() }, ico(TAG), 'Deine Tage'));
    teile.widget = KU.uiTag.widgetKnopf();
    if (!neuesGeraet) KU.uiTag.widgetFragen();
    const ritual = h('a', { class: 'abend-karte' + (stunde >= 18 || stunde < 4 ? ' abends' : ''), href: '#/abend' },
        h('span', { class: 'abend-ico', 'aria-hidden': 'true', html: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + MOND + '</svg>' }),
        h('span', { class: 'abend-text' }, h('strong', {}, 'Tag abschließen'), h('span', {}, 'Kopf leeren · ' + voll + ' von ' + kreise.length + ' Bereichen')),
        h('span', { class: 'abend-pfeil', 'aria-hidden': 'true' }, '›'));

    // Am Handy steht das Atmen mit in der Abendkarte
    teile.ritual = breit() ? ritual : h('div', { class: 'abend-paar' + (ritual.classList.contains('abends') ? ' abends' : '') }, ritual, KU.uiAtem.zeile(tag));

    if (breit() && !neuesGeraet) for (const id of KU.kaesten.gewaehlt(KU.kaesten.lesen())) teile[id] = KU.uiAnsichten.zeigen(id);

    const spalten = Object.entries(KU.kaesten.anordnung(KU.kaesten.lesen(), breit())).map(([sp, ids]) =>
      h('div', { class: 'heute-spalte heute-' + sp, 'data-spalte': sp }, ids.filter(id => teile[id]).map(id => kasten(id, teile[id])), sp === 'links' || sp === 'mitte' ? null : KU.uiRuhe.ruhtZeile(tag)));
    el.append(h('div', { class: 'heute-blatt' + (raeumt ? ' raeumt' : '') }, spalten));
    if (breit()) return;
    el.append(raeumt ? h('div', { class: 'raeum-leiste' }, h('span', {}, 'An Punkten und Balken ziehen'), h('button', { class: 'knopf haupt', onclick: () => raeumen(false) }, 'Fertig'))
      : h('button', { id: 'plus', 'aria-label': 'Hinzufügen', onclick: () => KU.dom.oeffne([wahlListe([
        ['Gedanke oder To-do', 'Aufschreiben oder einsprechen', () => KU.uiKopf.oeffnen()],
        ['Schon erledigt', 'Nachtragen, was du gemacht hast', () => auchGemacht(tag)],
        ['Neue Gewohnheit', null, () => KU.uiEintrag.neueGewohnheit()]]),
      h('div', { class: 'plus-links' }, [['Mehr für heute', mehr], ['Deine Tage', () => KU.uiWoche.deineTage()], ['Umräumen', () => raeumen(true)], ['Haken von heute löschen', () => KU.uiSeiten.sicher('Alle Haken von heute zurücknehmen?', 'Zurücknehmen', () => { app.aendern(st => KU.reihe.tagLeeren(st, tag, app.jetzt())); melde('Der Tag beginnt von vorn.'); })]].map(([n, tun]) => h('button', { class: 'link', onclick: () => { KU.dom.schliesse(); tun(); } }, n)))], 'Was möchtest du festhalten?') }, '＋'));
  }

  // Das Widget öffnet die App an der richtigen Stelle: #/heute?tun=<id>, #/heute?batterie, ältere Widgets #/heute?frosch=<id>
  function ausAdresse() {
    const m = location.hash.match(/[?&](?:frosch|tun)=([^&]+)/);
    const batterie = /[?&]batterie/.test(location.hash);
    if (!m && !batterie) return;
    history.replaceState(history.state, '', '#/heute');
    if (batterie) return KU.uiTag.batterieFenster(KU.app.heute());
    const id = decodeURIComponent(m[1]);
    const e = KU.app.state.eintraege.find(x => x.id === id && x.aktiv);
    if (e && !KU.rhythmus.heuteErledigt(KU.app.state, id, KU.app.heute())) haken(e, KU.app.heute());
  }

  root.KU.uiHeute = { auchGemacht, haken, gewohnheitenFertig, render: el => { render(el); setTimeout(ausAdresse, 0); } };
})(typeof globalThis !== 'undefined' ? globalThis : this);
