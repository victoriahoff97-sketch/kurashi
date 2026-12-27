// Heute: Termine, Tagesreihe mit Frosch, „Mehr?“, Mini-Tag, Schnell festhalten.
(function (root) {
  const KU = root.KU;
  const { h, farbStil, frageZahl, melde } = KU.dom;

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

  function haken(e, tag, extra = {}) {
    const app = KU.app;
    const fertig = (opt = {}) => {
      const mini = KU.mini.istMiniKarte(app.state, tag, e.id);
      app.aendern(s => KU.daten.erledigen(s, e.id, app.jetzt(), Object.assign({ mini }, opt, extra)));
      if (extra.mini) melde('Ein bisschen zählt auch.');
    };
    if (e.frosch && KU.uiFrosch && !extra.mini) return KU.uiFrosch.oeffnen(e.id);
    if (e.menge) return frageZahl('Wie viele ' + e.menge + '?', n => fertig({ menge: n }));
    fertig();
  }

  function zurueck(e, tag) {
    KU.app.aendern(s => KU.daten.rueckgaengig(s, e.id, tag, KU.app.jetzt()));
  }

  // Sammelkarte (Haushalt heute): aufklappbar, ein Unterpunkt genügt
  // Im Winterplan und an vollen Tagen zugeklappt, sonst offen; umgeklappt merkt sich, was angetippt wurde
  const umgeklappt = new Set();
  const istZu = (id, tag) => (KU.ruhe.istVoll(KU.app.state, tag) || !!KU.ruhe.plan(KU.app.state, tag)) !== umgeklappt.has(id);
  const alle = new Set();
  const SICHTBAR = 5;
  function unterliste(e, tag) {
    const s = KU.app.state;
    const app = KU.app;
    const kinder = s.eintraege.filter(x => x.aktiv && x.gruppe === e.id);
    if (!kinder.length) return null;
    const faellig = KU.reihe.unterpunkte(s, e.id, tag);
    const heute = kinder.filter(x => KU.rhythmus.heuteErledigt(s, x.id, tag));
    if (istZu(e.id, tag)) return null;
    return h('div', { class: 'unterliste' },
      heute.map(x => h('div', { class: 'unter-zeile erledigt' },
        h('button', { class: 'kreis-knopf klein', 'aria-label': 'Doch nicht erledigt', onclick: () => app.aendern(st => KU.daten.rueckgaengig(st, x.id, tag, app.jetzt())) }, '✓'),
        h('span', {}, x.titel))),
      (alle.has(e.id) ? faellig : faellig.slice(0, SICHTBAR)).map(x => h('div', { class: 'unter-zeile' },
        h('button', Object.assign({ class: 'kreis-knopf klein', 'aria-label': 'Erledigt (lang drücken: nur ein bisschen)' }, druck(
          () => app.aendern(st => KU.reihe.unterErledigen(st, x.id, app.jetzt(), { mini: KU.mini.istMiniKarte(st, tag, e.id) })),
          () => { app.aendern(st => KU.reihe.unterErledigen(st, x.id, app.jetzt(), { mini: true })); melde('Ein bisschen zählt auch.'); }))),
        h('span', {}, x.titel))),
      faellig.length > SICHTBAR && !alle.has(e.id) ? h('button', { class: 'link unter-mehr', onclick: () => { alle.add(e.id); app.zeichnen(); } }, '+ ' + (faellig.length - SICHTBAR) + ' weitere') : null,
      !faellig.length ? h('div', { class: 'unter leise' }, 'Heute ist nichts weiter fällig.') : null);
  }

  // Warum es heute hier steht: Vorlauf, liegen geblieben, einmal im Monat
  function lageText(e, tag) {
    const l = e.lage;
    if (!l) return null;
    const kurz = l.soll.slice(8).replace(/^0/, '') + '.' + l.soll.slice(5, 7).replace(/^0/, '') + '.';
    const uhr = e.verabredung && e.uhrzeit ? e.uhrzeit + ' Uhr' : null;
    if (l.phase === 'vorher') { const n = KU.zeit.abstand(tag, l.soll); return (e.vorher ? e.titel + ' ' : '') + (n === 1 ? 'morgen' : 'in ' + n + ' Tagen') + ' · ' + kurz; }
    if (e.verabredung) return uhr;
    if (l.frei) return 'einmal im ' + KU.zeit.monatName(l.soll);
    const seit = KU.zeit.abstand(l.soll, tag);
    return seit <= 0 ? null : seit < 7 ? 'seit ' + KU.zeit.wochentagName(l.soll) : 'seit ' + kurz;
  }

  let gedreht = null;

  function karte(e, tag, erledigt) {
    const farbe = KU.tracker.farbe(KU.app.state, e);
    const istFrosch = e.frosch && !erledigt;
    const stat = istFrosch ? KU.frosch.statistik(KU.app.state) : null;
    const mini = KU.mini.istMiniKarte(KU.app.state, tag, e.id);
    const text = istFrosch && e.ersterSchritt ? e.ersterSchritt : mini && e.mini ? e.mini : e.lage && e.lage.phase === 'vorher' && e.vorher ? e.vorher : e.titel;
    const unter = istFrosch
      ? 'Frosch' + (e.ersterSchritt ? ' · ' + e.titel : '') + (stat && stat.anzahl ? ' · deine Frösche ⌀ ' + stat.schnittEcht + ' Min' : '')
      : mini ? 'Mini · ' + e.titel : !erledigt && KU.ruhe.zuerst(KU.app.state, tag) === e.id ? 'Zuerst' + (e.ersterSchritt ? ' · erster Schritt: ' + e.ersterSchritt : '') : lageText(e, tag) || (erledigt ? null : KU.uiSport.beweisText(e));
    const hatKinder = KU.app.state.eintraege.some(x => x.aktiv && x.gruppe === e.id);
    const warMini = erledigt && KU.daten.erledigungen(KU.app.state).some(x => x.eintragId === e.id && x.tag === tag && x.mini);
    const kannMini = !erledigt && !istFrosch && !hatKinder && e.mini && e.mini.trim() && !(KU.app.state.tage[tag] || {}).miniTag;
    // Ganze Karte: kurz tippen = geschafft (umgedreht: die Mini-Variante), lang drücken = umdrehen.
    // Ohne Mini-Variante heißt lang drücken „nur ein bisschen“. Sammelkarten klappen nur auf und zu.
    const umdrehen = () => { gedreht = e.id; KU.app.aendern(s => KU.mini.miniUmschalten(s, tag, e.id, KU.app.jetzt())); };
    const bedienung = erledigt ? {} : hatKinder
      ? { onclick: () => { umgeklappt.has(e.id) ? umgeklappt.delete(e.id) : umgeklappt.add(e.id); KU.app.zeichnen(); } }
      : druck(() => haken(e, tag), kannMini ? umdrehen : istFrosch ? null : () => haken(e, tag, { mini: true }));
    const halt = { onpointerdown: ev => ev.stopPropagation(), onclick: ev => ev.stopPropagation() };
    const dreht = gedreht === e.id;
    if (dreht) gedreht = null;
    const zeile = h('div', Object.assign({ class: 'karte-zeile tippbar' + (erledigt ? ' erledigt' : '') + (istFrosch ? ' frosch' : '') + (dreht ? ' dreht' : '') + (mini && !erledigt ? ' ist-mini' : '') + (e.ueberfaellig ? ' ueberfaellig' : ''), style: istFrosch ? null : farbStil(farbe) }, bedienung),
      h('button', Object.assign({ class: 'kreis-knopf' + (erledigt && warMini ? ' mini' : ''), 'aria-label': erledigt ? 'Doch nicht erledigt' : 'Erledigt' },
        erledigt ? Object.assign({}, halt, { onclick: ev => { ev.stopPropagation(); zurueck(e, tag); } }) : {}), erledigt ? (warMini ? '·' : '✓') : ''),
      h('div', { class: 'zeile-text' },
        h('div', {}, text, e.link ? h('a', Object.assign({ class: 'link-pfeil', href: e.link, target: '_blank', rel: 'noopener', 'aria-label': 'Öffnen' }, halt), ' ↗') : null),
        unter ? h('div', { class: 'unter' }, unter) : null,
        hatKinder ? h('div', { class: 'unter' }, (erledigt ? 'zählt schon · ' : 'eine Sache genügt · ') + (istZu(e.id, tag) ? 'aufklappen ▾' : 'zuklappen ▴')) : null),
      erledigt ? null : h('button', { class: 'heute-nicht', 'aria-label': 'Heute nicht', title: 'Kommt morgen wieder, wenn es noch dran ist',
        onpointerdown: ev => ev.stopPropagation(), onclick: ev => { ev.stopPropagation(); KU.app.aendern(s => KU.reihe.heuteNicht(s, tag, e.id, KU.app.jetzt())); } }, 'heute nicht'));
    return hatKinder ? h('div', { class: 'sammel', style: { '--f': 'var(--' + farbe + ')' } }, zeile, unterliste(e, tag)) : zeile;
  }

  // „Auch gemacht…“: alles nachtragen, was nicht (mehr) in der Reihe steht – Extras zählen voll
  // Etwas, das nirgends steht (Einkaufen): Text + Bereich, zählt heute für diesen Bereich
  function freiFeld() {
    const app = KU.app;
    const bereiche = app.state.einstellungen.bereiche || [];
    let gewaehlt = null;
    const titel = h('input', { type: 'text', placeholder: 'Etwas anderes, z. B. Einkaufen', 'aria-label': 'Was hast du noch gemacht?' });
    const chips = bereiche.map(b => h('button', { class: 'chip', style: farbStil(b.farbe), 'aria-pressed': 'false', onclick: ev => {
      gewaehlt = gewaehlt === b.id ? null : b.id;
      chips.forEach(c => c.setAttribute('aria-pressed', String(c === ev.currentTarget && !!gewaehlt)));
    } }, b.name));
    const speichern = () => {
      const t = titel.value.trim();
      if (!t) return titel.focus();
      if (!gewaehlt) return melde('Wähl noch den Bereich.');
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

  function wochenpunkte(tag) {
    return h('div', { class: 'wochenpunkte', 'aria-label': 'Diese Woche' },
      h('span', { class: 'leise' }, 'Woche'),
      KU.tracker.wochenpunkte(KU.app.state, tag).map((z, i) => h('span', { class: 'wp ' + z + (i === (KU.zeit.wochentag(tag) + 6) % 7 ? ' heute' : '') })));
  }

  function render(el) {
    const app = KU.app;
    const tag = app.heute();
    if (!app.state.tage[tag] || !app.state.tage[tag].festgelegt || (KU.reihe.unbenutzt(app.state, tag) && KU.reihe.baue(app.state, tag).length)) {
      app.aendern(s => KU.reihe.festschreiben(s, tag, app.jetzt()));
      return;
    }
    const s = app.state;
    const t = s.tage[tag];
    const termine = KU.reihe.termine(s, tag);
    const offen = [...termine, ...KU.reihe.offeneReihe(s, tag).filter(e => !termine.some(x => x.id === e.id))];
    const fertig = KU.reihe.erledigteHeute(s, tag);
    const gesamt = offen.length + fertig.length;
    const monat = KU.zeit.monat(tag);
    const thema = (s.monate[monat] && s.monate[monat].thema) || KU.themen.vorschlag(monat);
    const ort = t.ort === 'buero' ? ' · Büro' : t.ort === 'zuhause' ? ' · Zuhause' : '';
    const stunde = KU.zeit.tagUndStunde(app.jetzt()).stunde;
    const vollerTag = KU.ruhe.istVoll(s, tag);

    el.append(
      h('div', { class: 'themen-kopf', html: KU.themen.bild(thema, 'kopf') }),
      h('div', { class: 'leise' }, KU.zeit.wochentagName(tag) + (vollerTag ? ' · ' + KU.uiRuhe.vollNamen(tag) : ort)),
      h('h1', { class: 'tag-titel' }, KU.zeit.datumLang(tag), ' ', h('span', { class: 'kanji' }, KU.zeit.monatJp(monat))),
      wochenpunkte(tag));

    if (vollerTag) el.append(h('div', { class: 'hinweis' }, 'Heute ist viel los. Kleinigkeiten reichen.'));
    const winter = KU.uiRuhe.angebot();
    if (winter) el.append(winter);

    el.append(...KU.uiSport.frageKarten(tag));

    if (t.miniTag && KU.mini.nachfragen(s, tag)) {
      el.append(h('div', { class: 'hinweis' }, 'Das ist dein ' + KU.mini.inWoche(s, tag) + '. Mini-Tag diese Woche. Alles okay? Brauchst du Entlastung?'));
    }

    // Ab dem 1. Januar einmal fragen: die Probezeit im Dezember soll nicht mitzählen
    if (KU.daten.neustartFragen(s, tag)) {
      el.append(h('div', { class: 'karte planen' },
        h('h3', {}, 'Frisch ins neue Jahr'),
        h('p', { class: 'leise' }, 'Kreise und Ziele beginnen bei null, der Dezember zählt nicht mit. Deine Einträge bleiben, und die App weiß weiter, was du wann zuletzt gemacht hast.'),
        h('div', { class: 'reihe-knoepfe' },
          h('button', { class: 'link', onclick: () => app.aendern(st => KU.daten.neustart(st, null, app.jetzt())) }, 'Dezember mitzählen'),
          h('button', { class: 'knopf haupt', onclick: () => { app.aendern(st => KU.daten.neustart(st, KU.daten.NEUSTART_TAG, app.jetzt())); melde('Alles beginnt bei null.'); } }, 'Frisch starten'))));
    }

    // Eine Woche vor Monatsbeginn: Monatsziele für den nächsten Monat sammeln
    const planMonat = KU.monatsziele.planen(s, tag);
    if (planMonat && KU.uiMonat) {
      const n = KU.monatsziele.liste(s, planMonat).length;
      el.append(h('div', { class: 'karte planen' },
        h('h3', {}, KU.zeit.monatName(planMonat) + ' planen'),
        h('p', { class: 'leise' }, n ? n + (n === 1 ? ' Monatsziel steht. Noch was?' : ' Monatsziele stehen. Noch was?') : 'Was willst du im ' + KU.zeit.monatName(planMonat) + ' schaffen?'),
        h('div', { class: 'reihe-knoepfe' },
          h('button', { class: 'link', onclick: () => app.aendern(st => KU.monatsziele.geplant(st, planMonat, app.jetzt())) }, 'Fertig geplant'),
          h('button', { class: 'knopf haupt', onclick: () => KU.uiMonat.monatszielFormular(planMonat) }, '＋ Monatsziel'))));
    }

    // Zwei Gruppen: was mich weiterbringt und was halt gemacht werden muss
    const gruppe = (titel, klasse, wahl) => {
      const f = fertig.filter(wahl), o = offen.filter(wahl);
      if (!f.length && !o.length) return;
      el.append(h('div', { class: 'karte reihe ' + klasse },
        h('h3', {}, titel, h('span', { class: 'leise' }, f.length + ' von ' + (f.length + o.length))),
        o.map(e => karte(e, tag, false)), f.map(e => karte(e, tag, true))));
    };
    if (!gesamt) {
      el.append(h('div', { class: 'karte reihe' }, h('p', { class: 'leise' }, t.miniTag
        ? 'Heute ist Ruhetag – das zählt auch. Leg dir für schwere Tage Mini-Varianten an (z. B. „1 Seite lesen“).'
        : 'Noch nichts in der Reihe. Über das Zahnrad ⚙ legst du an, was in dein Jahr gehört.')));
    }
    gruppe('Termine', 'termine', e => !!e.verabredung);
    gruppe('Gewohnheiten', 'gewohnheiten', e => !e.verabredung && !KU.reihe.istAufgabe(s, e));
    gruppe('Aufgaben', 'aufgaben', e => !e.verabredung && KU.reihe.istAufgabe(s, e));
    if (offen.length) el.append(h('p', { class: 'hinweis-leise' }, 'Antippen: geschafft · lang drücken: Mini-Variante. Zählt beides.'));
    if (gesamt && !offen.length) el.append(h('p', { class: 'geschafft' }, 'Alles für heute ist geschafft. Fertig ist fertig.'));

    el.append(h('div', { class: 'aktionen' },
      t.miniTag ? null : h('button', { class: 'knopf breit', onclick: () => {
        const r = KU.reihe.mehr(app.state, tag, app.jetzt());
        if (!r.neu) { melde('Für heute ist alles da.'); return; }
        app.aendern(() => r.state);
      } }, 'Mehr?'),
      h('button', { class: 'knopf rund', 'aria-label': 'Einsprechen', onclick: () => KU.uiEintrag && KU.uiEintrag.sprechen(), html: KU.dom.MIKRO }),
      h('button', { class: 'knopf rund haupt', 'aria-label': 'Schnell festhalten', onclick: () => KU.uiEintrag && KU.uiEintrag.schnellOeffnen() }, '＋')));

    if (vollerTag) el.append(KU.uiRuhe.kopfLeeren(tag));
    // An vollen und sanften Tagen drängelt die Bewerbung nicht
    const weg = vollerTag || t.miniTag ? null : KU.uiBewerbung.kurz();
    if (weg) el.append(weg);
    if (KU.uiPlan) el.append(KU.uiPlan.kurz());

    // Tagesende: zwei ruhige Pillen, darunter das Abendritual als Karte (abends kräftiger)
    const kreise = KU.tracker.bereichsKreise(s, tag);
    const voll = kreise.filter(k => k.zustand !== 'leer').length;
    const ico = d => h('span', { class: 'pille-ico', 'aria-hidden': 'true', html: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + d + '</svg>' });
    const FEDER = '<path d="M20 4C12 4 6 9 6 17l-2 3"/><path d="M6 17c5 0 9-2 11-7h-5"/>';
    const PLUS = '<path d="M12 5v14M5 12h14"/>';
    const TAG = '<rect x="4" y="5.5" width="16" height="15" rx="2.5"/><path d="M8 3.5v4M16 3.5v4M4 10h16"/>';
    const MOND = '<path d="M19.5 14.8A8 8 0 1 1 9.2 4.5a6.4 6.4 0 0 0 10.3 10.3z"/>';
    el.append(h('div', { class: 'tagesende' },
      h('div', { class: 'pillen' },
        t.miniTag
          ? h('button', { class: 'pille', onclick: () => app.aendern(st => KU.mini.beenden(st, tag, app.jetzt())) }, ico(FEDER), 'Doch normaler Tag')
          : h('button', { class: 'pille', title: 'Die ganze Reihe wird klein: nur Mini-Varianten', onclick: () => app.aendern(st => KU.mini.starten(st, tag, app.jetzt())) }, ico(FEDER), 'Sanfter Tag'),
        h('button', { class: 'pille', title: 'Was du sonst noch gemacht hast', onclick: () => auchGemacht(tag) }, ico(PLUS), 'Nachtragen'),
        h('button', { class: 'pille', title: 'Büro, Schulung, Frist: an welchen Tagen viel los ist', onclick: () => KU.uiRuhe.volleTage() }, ico(TAG), 'Volle Tage')),
      h('a', { class: 'abend-karte' + (stunde >= 18 || stunde < 4 ? ' abends' : ''), href: '#/abend' },
        h('span', { class: 'abend-ico', 'aria-hidden': 'true', html: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + MOND + '</svg>' }),
        h('span', { class: 'abend-text' }, h('strong', {}, 'Abendritual'), h('span', {}, 'Tag abschließen · ' + voll + ' von ' + kreise.length + ' Bereichen')),
        h('span', { class: 'abend-pfeil', 'aria-hidden': 'true' }, '›'))));
    const ruht = KU.uiRuhe.ruhtZeile(tag);
    if (ruht) el.append(ruht);
  }

  // Das Widget öffnet die App beim Frosch: #/heute?frosch=<id>
  function froschAusAdresse() {
    const m = location.hash.match(/[?&]frosch=([^&]+)/);
    if (!m) return;
    history.replaceState(history.state, '', '#/heute');
    if (KU.uiFrosch) KU.uiFrosch.oeffnen(decodeURIComponent(m[1]));
  }

  root.KU.uiHeute = { auchGemacht, haken, render: el => { render(el); setTimeout(froschAusAdresse, 0); } };
})(typeof globalThis !== 'undefined' ? globalThis : this);
