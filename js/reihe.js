// Die Tagesreihe: was heute dran ist, gemischt über die Lebensbereiche, ein Frosch an dritter Stelle.
// Die Reihe eines Tages wird beim ersten Öffnen festgeschrieben und ist dann auf allen Geräten gleich.
(function (root) {
  const inNode = typeof module !== 'undefined' && module.exports;
  const zeit = () => (inNode ? require('./zeit.js') : root.KU.zeit);
  const daten = () => (inNode ? require('./daten.js') : root.KU.daten);
  const rhythmus = () => (inNode ? require('./rhythmus.js') : root.KU.rhythmus);
  const treffen = () => (inNode ? require('./treffen.js') : root.KU.treffen);
  const turnus = () => (inNode ? require('./turnus.js') : root.KU.turnus);
  // Quelle 3 (eingeschlafene Ziele) kommt aus ziele.js, sobald es das Modul gibt
  const ziele = () => (inNode ? require('./ziele.js') : root.KU.ziele);

  const ruhe = () => (inNode ? require('./ruhe.js') : root.KU.ruhe);
  const mini = () => (inNode ? require('./mini.js') : root.KU.mini);
  const batterie = () => (inNode ? require('./batterie.js') : root.KU.batterie);
  const weg = () => (inNode ? require('./weg.js') : root.KU.weg);
  const bewerbung = () => (inNode ? require('./bewerbung.js') : root.KU.bewerbung);
  const sport = () => (inNode ? require('./sport.js') : root.KU.sport);
  const projekte = () => (inNode ? require('./projekte.js') : root.KU.projekte);
  const fest = () => (inNode ? require('./fest.js') : root.KU.fest);

  const FROSCH_INDEX = 2;
  const VOLL_KARTEN = 2;
  const nachErstellt = (a, b) => (a.erstellt < b.erstellt ? -1 : a.erstellt > b.erstellt ? 1 : 0);
  const istTermin = e => e.art === 'aufgabe' && !!e.termin;
  const istFrosch = e => e.art === 'aufgabe' && e.frosch && !e.termin;

  // Aufgabe (muss halt gemacht werden) oder Gewohnheit (bringt mich dahin, wer ich sein will)?
  // Eigene Wahl zuerst; sonst zählen Haushalt und seltene Pflichten als Aufgabe, Menschen und Zielschritte nicht.
  function istAufgabe(state, e) {
    if (typeof e.pflicht === 'boolean') return e.pflicht;
    if (e.art === 'aufgabe') return true;
    if (e.art !== 'gewohnheit') return false;
    const b = state.einstellungen.bereiche.find(x => x.id === e.bereich);
    return !!(b && /haus/i.test(b.name)) || (!e.imTracker && (e.alleTage || 0) >= 14);
  }

  // Unterpunkte mit bloßem Abstand (Haushalt): in der Vorschau zusammengefasst, feste Tage nicht
  const istKleinkram = e => !!e.gruppe && !e.turnus;

  // An einen Tag Gebundenes, das heute dran ist: Termine und feste Turnusse. Wird nie festgeschrieben,
  // damit auch erscheint, was erst heute eingetragen wurde. lage: {soll, phase, ueberfaellig}
  function termine(state, tag) {
    const t = state.tage[tag] || {};
    const nicht = new Set(t.nicht || []);
    const wartet = projekte().versteckt(state);
    const aus = [];
    for (const e of state.eintraege) {
      if (!e.aktiv || e.gruppe || wartet(e) || nicht.has(e.id) || !rhythmus().faellig(state, e, tag)) continue;
      if (istTermin(e)) {
        // „darf ausfallen“ (etwa Buchclub): nach dem Tag still weg statt rot
        if ((e.darfAusfallen || e.verabredung) && e.termin < tag) continue;
        if (tag < zeit().plusTage(e.termin, -(e.vorlauf || 0))) continue;
        aus.push(Object.assign({}, e, { ueberfaellig: e.termin < tag, lage: { soll: e.termin, phase: e.termin > tag ? 'vorher' : 'tag', ueberfaellig: e.termin < tag } }));
      } else if (e.turnus) {
        if (t.miniTag && e.turnus.art !== 'jahr' && !e.verabredung) continue; // Sanfter Tag: das hat Zeit bis morgen
        const lage = turnus().lage(state, e, tag);
        aus.push(Object.assign({}, e, { ueberfaellig: lage.ueberfaellig, lage }));
      }
    }
    return aus.sort((a, b) => (a.lage.soll < b.lage.soll ? -1 : a.lage.soll > b.lage.soll ? 1 : (a.uhrzeit || '') < (b.uhrzeit || '') ? -1 : (a.uhrzeit || '') > (b.uhrzeit || '') ? 1 : 0));
  }

  // Was kommt in den nächsten Tagen? [{tag, eintrag}] ab morgen; Alltägliches (öfter als alle 5 Tage) bleibt draußen
  function vorschau(state, tag, tage = 7) {
    const z = zeit();
    const r = rhythmus();
    const bis = z.plusTage(tag, tage);
    const wartet = projekte().versteckt(state);
    const aus = [];
    for (const e of state.eintraege) {
      if (!e.aktiv || e.zaehler || e.frei || e.nurNachtragen || wartet(e)) continue;
      if (e.turnus) { for (const t of turnus().kommende(state, e, tag, bis)) aus.push({ tag: t, eintrag: e }); continue; }
      const l = r.letzte(state, e.id);
      let wann = null;
      if (e.art === 'aufgabe' || e.art === 'schritt') wann = l ? null : e.termin || e.ab || null;
      else if ((e.alleTage || 0) >= 5) { const ab = treffen().zuletzt(state, e); wann = ab ? z.plusTage(ab, e.alleTage) : e.ab || null; }
      if (wann && e.ab && e.ab > wann) wann = e.ab;
      if (wann && wann > tag && wann <= bis) aus.push({ tag: wann, eintrag: e });
    }
    const uhr = x => x.eintrag.uhrzeit || '';
    return aus.map((x, i) => [x, i]).sort((a, b) => (a[0].tag < b[0].tag ? -1 : a[0].tag > b[0].tag ? 1 : uhr(a[0]) < uhr(b[0]) ? -1 : uhr(a[0]) > uhr(b[0]) ? 1 : a[1] - b[1])).map(x => x[0]);
  }

  function kandidaten(state, tag) {
    const r = rhythmus();
    // Unterpunkte (Haushalt) laufen über ihre Sammelkarte, Zähler (WaniKani-Level) über die Zielseite
    // Schritte einer Bewerbung stehen auf ihrer eigenen Karte, in die Reihe kommen sie nur auf Wunsch
    const vomWeg = bewerbung().istSchritt(state);
    const wartet = projekte().versteckt(state);
    const offen = state.eintraege.filter(e => e.aktiv && !vomWeg(e) && !wartet(e) && !e.weg && !e.wegVon && !e.gruppe && !e.zaehler && !e.nurNachtragen && !e.turnus && !istTermin(e) && !istFrosch(e) && !fest().istFrage(e) && !sport().wartet(e) && r.faellig(state, e, tag));
    const gewohnheiten = offen.filter(e => e.art === 'gewohnheit')
      .sort((a, b) => r.rueckstand(state, b, tag) - r.rueckstand(state, a, tag));
    const seit = e => { const l = treffen().zuletzt(state, e); return l ? zeit().abstand(l, tag) : Infinity; };
    const menschen = offen.filter(e => e.art === 'mensch').sort((a, b) => seit(b) - seit(a));
    const geweckt = [];
    if (state.ziele && state.ziele.length && ziele()) {
      for (const z of bewerbung().ohne(state.ziele)) {
        if (!z.aktiv || !ziele().eingeschlafen(state, z, tag)) continue;
        const s = ziele().naechsterSchritt(state, z.id);
        if (s && offen.includes(s) && !geweckt.includes(s)) geweckt.push(s);
      }
    }
    const rest = offen.filter(e => (e.art === 'aufgabe' || e.art === 'schritt') && !geweckt.includes(e)).sort(nachErstellt);
    // Der nächste Schritt jedes laufenden Projekts; einer davon hat in der Reihe seinen festen Platz
    const vomProjekt = rest.filter(e => e.projekt).sort(projekte().reihenfolge(state, tag));
    return [...gewohnheiten, ...menschen, ...geweckt, ...rest.filter(e => !e.projekt), ...vomProjekt];
  }

  function frosch(state, tag) {
    const versteckt = bewerbung().versteckt(state);
    const wartet = projekte().versteckt(state);
    return state.eintraege.filter(e => e.aktiv && istFrosch(e) && !versteckt(e) && !wartet(e) && !ruhe().ruht(state, e, tag) && rhythmus().faellig(state, e, tag)).sort(nachErstellt)[0] || null;
  }

  // Nimmt reihum: die erste Karte, deren Bereich nicht der der letzten ist; sonst die erste.
  function mische(liste, anzahl, letzterBereich) {
    const rest = liste.slice();
    const aus = [];
    let letzter = letzterBereich;
    while (aus.length < anzahl && rest.length) {
      let i = rest.findIndex(e => e.bereich !== letzter);
      if (i < 0) i = 0;
      const [e] = rest.splice(i, 1);
      aus.push(e);
      letzter = e.bereich;
    }
    return aus;
  }

  // Ein voller Tag baut eine kleine Reihe, außer die Batterie steht ausdrücklich auf voll
  const kleinerTag = (state, tag) => ruhe().istVoll(state, tag) && batterie().stufe(state, tag) !== 'voll';
  // Was laufende Wege heute zeigen, steht neben der Reihe und nimmt ihr den Platz weg
  const wegPlaetze = (state, tag) => weg().heute(state, tag, true).length;

  // Voller Tag: Festes und höchstens zwei Kleinigkeiten (gewählte Karten, sonst irgendwelche mit Mini-Variante)
  function volleReihe(state, tag) {
    const alle = kandidaten(state, tag);
    const immer = alle.filter(e => e.immer).map(e => e.id);
    if (!state.eintraege.some(e => e.aktiv && e.vollTag)) return [...immer, ...mini().auswahl(state, tag).filter(id => !immer.includes(id) && !ruhe().ruht(state, state.eintraege.find(e => e.id === id), tag))];
    return [...immer, ...alle.filter(e => e.vollTag && !e.immer).slice(0, VOLL_KARTEN).map(e => e.id)];
  }

  // Winterplan: Festes und Tägliches stehen immer da, dann Kern, Frosch, ein Mensch, eine Aufgabe bis zur gewählten Zahl.
  // Neben dem Täglichen bleiben mindestens zwei Plätze, sonst käme Seltenes nie dran
  const NEBEN_TAEGLICHEM = 2;
  function ruhigeReihe(state, tag, plan) {
    const alle = kandidaten(state, tag).filter(e => !ruhe().ruht(state, e, tag));
    const taeglich = alle.filter(e => !e.immer && istTaeglich(e));
    const immer = [...alle.filter(e => e.immer), ...taeglich];
    const f = frosch(state, tag);
    const neben = Math.max(plan.karten - wegPlaetze(state, tag) - immer.length, taeglich.length ? Math.min(NEBEN_TAEGLICHEM, plan.karten - 1) - wegPlaetze(state, tag) : 0);
    const platz = Math.max(0, neben - (f ? 1 : 0));
    // Seltenes zuerst (Paarabend, Training): Tägliches ist morgen ohnehin wieder dran
    const proWoche = e => e.proWoche || 7 / (e.alleTage || 1);
    const wichtig = alle.filter(e => e.art === 'gewohnheit' && !immer.includes(e)).sort((a, b) => proWoche(a) - proWoche(b) || Number(!!b.vollTag) - Number(!!a.vollTag));
    const kern = mische(wichtig.slice(0, platz), platz, undefined);
    const dazu = [alle.find(e => e.art === 'mensch'), alle.find(e => e.art === 'aufgabe' || e.art === 'schritt')].filter(e => e && !e.immer);
    const reihe = [...kern, ...dazu].slice(0, platz).map(e => e.id);
    if (f && neben > 0) reihe.splice(Math.min(FROSCH_INDEX, reihe.length), 0, f.id);
    return [...immer.map(e => e.id), ...reihe];
  }

  // Die Reihe eines Tages; was am Abend davor „Morgen zuerst“ war, steht ganz oben
  function baue(state, tag) {
    const plan = ruhe().plan(state, tag);
    const liste = kleinerTag(state, tag) ? volleReihe(state, tag) : plan ? ruhigeReihe(state, tag, plan) : normaleReihe(state, tag);
    const z = state.eintraege.find(e => e.id === ruhe().zuerst(state, tag));
    if (!z || !rhythmus().faellig(state, z, tag) || termine(state, tag).some(e => e.id === z.id)) return liste;
    return [z.id, ...liste.filter(id => id !== z.id)];
  }

  // Was (fast) jeden Tag dran ist, steht immer da, auch wenn die Reihe schon voll ist oder die Gewohnheit erst heute dazukam
  const istTaeglich = e => e.art === 'gewohnheit' && ((e.proWoche || 0) >= 5 || (!e.proWoche && e.alleTage === 1));
  function ergaenzen(state, tag, jetzt) {
    const t = state.tage[tag];
    if (!t || !t.festgelegt || t.miniTag || kleinerTag(state, tag)) return state;
    const da = new Set([...(t.reihe || []), ...(t.extra || []), ...(t.nicht || [])]);
    const fehlt = kandidaten(state, tag).filter(e => istTaeglich(e) && !da.has(e.id) && !rhythmus().heuteErledigt(state, e.id, tag)).map(e => e.id);
    if (!fehlt.length) return state;
    const s = daten().kopie(state);
    Object.assign(s.tage[tag], { extra: [...(t.extra || []), ...fehlt], geaendert: jetzt.getTime() });
    return s;
  }

  // Alle Haken eines Tages zurücknehmen und den Tag neu aufstellen. Frei Eingetragenes und Notizen bleiben
  function tagLeeren(state, tag, jetzt) {
    const s = daten().kopie(state), ms = jetzt.getTime(), frei = new Set(s.eintraege.filter(e => e.frei).map(e => e.id));
    for (const x of s.erledigt) if (x.tag === tag && !x.geloescht && !frei.has(x.eintragId)) Object.assign(x, { geloescht: true, geaendert: ms });
    const t = s.tage[tag];
    if (t) { for (const k of Object.keys(t.kleines || {})) t.kleines[k] = { an: false, am: ms }; t.geaendert = ms; }
    for (const x of s.stuecke || []) if (x.art === 'einheit' && x.tag === tag && !x.geloescht) Object.assign(x, { geloescht: true, geaendert: ms });
    return neuBauen(s, tag, jetzt);
  }

  function normaleReihe(state, tag) {
    const groesse = state.einstellungen.reihengroesse[zeit().wochentag(tag)] ?? 7;
    const f = frosch(state, tag);
    const alle = kandidaten(state, tag);
    // „immer dabei“ (Katzenklo, Küchen-Runde …) steht zuerst und wird nie verdrängt
    const immer = alle.filter(e => e.immer);
    const platz = Math.max(0, groesse - wegPlaetze(state, tag) - immer.length);
    const rest = alle.filter(e => !e.immer);
    const gemischt = mische(rest, platz - (f && platz > 0 ? 1 : 0), undefined);
    // Vorrang: fällt der am längsten fällige Mensch oder die älteste Aufgabe heraus, ersetzt er die letzte Gewohnheit
    for (const v of [rest.find(e => e.art === 'mensch'), rest.find(e => (e.art === 'aufgabe' || e.art === 'schritt') && !e.projekt), rest.find(e => e.projekt)]) {
      if (!v || gemischt.includes(v)) continue;
      let i = gemischt.length - 1;
      while (i >= 0 && gemischt[i].art !== 'gewohnheit') i--;
      if (i > 0) { gemischt.splice(i, 1); gemischt.push(v); }
    }
    const reihe = gemischt.map(e => e.id);
    if (f && platz > 0) reihe.splice(Math.min(FROSCH_INDEX, reihe.length), 0, f.id);
    return [...immer.map(e => e.id), ...reihe];
  }

  // Leer festgelegt und nichts passiert (etwa vor dem Einspielen der Startdaten geöffnet)
  function unbenutzt(state, tag) {
    const t = state.tage[tag];
    return !!(t && t.festgelegt && !t.miniTag && !(t.reihe || []).length && !(t.extra || []).length
      && !daten().erledigungen(state).some(e => e.tag === tag));
  }

  // An einem vollen Tag liegen die Karten gleich auf ihrer Mini-Variante
  const miniKarten = (state, tag, ids) => (kleinerTag(state, tag) ? ids.filter(id => { const e = state.eintraege.find(x => x.id === id); return e && e.mini && e.mini.trim(); }) : []);

  // Der Tag wurde voll (oder doch nicht), der Winterplan geändert: eine schon festgelegte Reihe neu bauen
  function neuBauen(state, tag, jetzt) {
    const t = state.tage[tag];
    if (!t || !t.festgelegt || t.miniTag) return state;
    const s = daten().kopie(state);
    // Was heute schon geschafft ist, zählt zur Größe der Reihe; sonst kämen beim Neubauen Karten dazu
    const plan = ruhe().plan(state, tag);
    const groesse = kleinerTag(state, tag) ? Infinity : plan ? plan.karten : state.einstellungen.reihengroesse[zeit().wochentag(tag)] ?? 7;
    const ids = baue(state, tag).slice(0, Math.max(0, groesse - erledigteHeute(state, tag).length));
    Object.assign(s.tage[tag], { reihe: ids, extra: [], miniKarten: miniKarten(state, tag, ids), geaendert: jetzt.getTime() });
    return s;
  }

  function festschreiben(state, tag, jetzt) {
    const t = state.tage[tag];
    if (t && t.festgelegt && !(unbenutzt(state, tag) && baue(state, tag).length)) return state;
    const s = daten().kopie(state);
    const ids = baue(state, tag);
    const klein = miniKarten(state, tag, ids);
    s.tage[tag] = Object.assign({ stimmung: null, ort: null }, t || {}, klein.length ? { miniKarten: klein } : {}, {
      reihe: ids, extra: [], miniTag: false, festgelegt: jetzt.getTime(), geaendert: jetzt.getTime(),
    });
    return s;
  }

  function mehr(state, tag, jetzt, n = 3) {
    const s = daten().kopie(festschreiben(state, tag, jetzt));
    const t = s.tage[tag];
    const schon = new Set([...t.reihe, ...t.extra, ...(t.nicht || [])]);
    const letzte = s.eintraege.find(e => e.id === [...t.reihe, ...t.extra].slice(-1)[0]);
    const neu = mische(kandidaten(s, tag).filter(e => !schon.has(e.id)), n, letzte ? letzte.bereich : undefined).map(e => e.id);
    t.extra.push(...neu);
    t.geholt = [...new Set([...(t.geholt || []), ...neu])];
    if (neu.length) t.geaendert = jetzt.getTime();
    return { state: s, neu: neu.length };
  }

  const karten = (state, tag) => {
    const t = state.tage[tag];
    if (!t) return [];
    const nachId = new Map(state.eintraege.map(e => [e.id, e]));
    const nicht = new Set(t.nicht || []);
    // Hat ein Eintrag inzwischen feste Tage (oder wartet darauf), gilt nicht mehr, was heute früh in die Reihe kam; Dazugeholtes bleibt.
    // Wurde er heute zum Unterpunkt, steht er nur noch bei seiner Sammelkarte
    const geholt = new Set([...(t.geholt || []), t.zuerst]);
    return [...t.reihe, ...t.extra].filter(id => !nicht.has(id)).map(id => nachId.get(id)).filter(e => e && e.aktiv && !e.gruppe && !fest().istFrage(e) && (geholt.has(e.id) || !(e.turnus || sport().wartet(e))));
  };

  const offeneReihe = (state, tag) => karten(state, tag).filter(e => !rhythmus().heuteErledigt(state, e.id, tag));
  // Abgehakt heute: die Karten der Reihe und alles Nachgetragene („Auch gemacht“), ohne Unterpunkte und Zähler
  const erledigteHeute = (state, tag) => {
    const inReihe = karten(state, tag).filter(e => rhythmus().heuteErledigt(state, e.id, tag));
    const schon = new Set(inReihe.map(e => e.id));
    const nachId = new Map(state.eintraege.map(e => [e.id, e]));
    const dazu = daten().erledigungen(state).filter(x => x.tag === tag && !schon.has(x.eintragId))
      .map(x => nachId.get(x.eintragId)).filter(e => e && !e.gruppe && !e.zaehler && !schon.has(e.id) && schon.add(e.id));
    return [...inReihe, ...dazu];
  };

  // Fällige Unterpunkte einer Sammelkarte, am längsten liegengebliebene zuerst
  function unterpunkte(state, gruppeId, tag) {
    const r = rhythmus();
    const ueber = e => { if (e.turnus) return Infinity; const l = r.letzte(state, e.id); return l ? zeit().abstand(l, tag) - (e.alleTage || 1) : Infinity; };
    const nicht = (state.tage[tag] || {}).nicht || []; // für heute weggeklickt
    return state.eintraege.filter(e => e.aktiv && e.gruppe === gruppeId && !nicht.includes(e.id) && r.faellig(state, e, tag))
      .map((e, i) => [e, i]).sort((a, b) => (ueber(b[0]) - ueber(a[0])) || (a[1] - b[1])).map(x => x[0]);
  }

  // Unterpunkt erledigt: zählt zugleich die Sammelkarte (einmal am Tag)
  function unterErledigen(state, unterId, jetzt, opt = {}) {
    const tag = zeit().tagUndStunde(jetzt).tag;
    const u = state.eintraege.find(e => e.id === unterId);
    let s = daten().erledigen(state, unterId, jetzt, opt);
    if (u && u.gruppe && state.eintraege.some(e => e.id === u.gruppe) && !rhythmus().heuteErledigt(s, u.gruppe, tag)) s = daten().erledigen(s, u.gruppe, jetzt, { mini: !!opt.mini, ganz: !!opt.ganz });
    return s;
  }

  // Etwas, das nicht in der Liste steht (Hundeverabredung, ein ganzer Tag Unterricht): die Sammelkarte zählt, haken.notiz sagt, was es war
  const andere = (state, id, tag) => { const x = daten().erledigungen(state).find(y => y.eintragId === id && y.tag === tag); return (x && x.notiz) || null; };
  function anderesErledigen(state, id, text, jetzt, opt = {}) {
    const tag = zeit().tagUndStunde(jetzt).tag, t = String(text || '').trim();
    const s = rhythmus().heuteErledigt(state, id, tag) ? daten().kopie(state) : daten().erledigen(state, id, jetzt, opt);
    const x = s.erledigt.find(y => y.eintragId === id && y.tag === tag && !y.geloescht);
    if (x && t) { x.notiz = x.notiz ? x.notiz + ', ' + t : t; x.geaendert = jetzt.getTime(); }
    return s;
  }
  // Doch nicht: war sonst nichts aus der Liste gemacht, ist auch die Sammelkarte wieder offen
  function anderesZurueck(state, id, tag, jetzt) {
    if (!state.eintraege.some(e => e.gruppe === id && rhythmus().heuteErledigt(state, e.id, tag))) return daten().rueckgaengig(state, id, tag, jetzt);
    const s = daten().kopie(state), x = s.erledigt.find(y => y.eintragId === id && y.tag === tag && !y.geloescht);
    if (x) { x.notiz = null; x.geaendert = jetzt.getTime(); }
    return s;
  }

  // „Zuletzt gemacht am …“: ab diesem Tag zählt der Abstand. Spätere Haken fallen weg, leer nimmt nur den letzten zurück.
  function zuletztGemacht(state, id, tag, jetzt) {
    const heute = zeit().tagUndStunde(jetzt).tag;
    const l = rhythmus().letzte(state, id);
    if (tag === l || (tag && tag > heute)) return state;
    if (!tag) return daten().rueckgaengig(state, id, l, jetzt);
    let s = daten().kopie(state);
    for (const x of s.erledigt) if (x.eintragId === id && x.tag > tag && !x.geloescht) Object.assign(x, { geloescht: true, geaendert: jetzt.getTime() });
    if (tag === heute) return unterErledigen(s, id, jetzt);
    if (rhythmus().heuteErledigt(s, id, tag)) return s;
    return daten().erledigen(s, id, jetzt, { tag });
  }

  // „Heute nicht“: still aus der heutigen Reihe, morgen entscheidet der Rhythmus neu
  function heuteNicht(state, tag, id, jetzt) {
    const s = daten().kopie(state);
    const t = s.tage[tag];
    if (!t) return s;
    t.nicht = [...new Set([...(t.nicht || []), id])];
    if (t.geholt) t.geholt = t.geholt.filter(x => x !== id);
    t.geaendert = jetzt.getTime();
    return s;
  }

  const istEinmalig = e => e.aktiv && e.art === 'aufgabe' && !e.zaehler && !e.frei && !e.verabredung;

  // Die Ablage: alles Einmalige, was noch offen ist. bereich: Id, '' = ohne Bereich, fehlt = alle.
  // Verklickt: steht wieder da, wo es war
  function heuteDoch(state, tag, id, jetzt) {
    const s = daten().kopie(state), t = s.tage[tag];
    if (!t) return s;
    Object.assign(t, { nicht: (t.nicht || []).filter(x => x !== id), geholt: [...new Set([...(t.geholt || []), id])], geaendert: jetzt.getTime() });
    return s;
  }

  // {woche: bis Sonntag oder heute in der Reihe, spaeter: hat einen festen Tag, fristen: spätestens bis, irgendwann, anzahl, jeBereich} (die Zahlen immer über alles)
  function abgelegt(state, tag, bereich) {
    const t = state.tage[tag] || {};
    const heute = new Set([...(t.reihe || []), ...(t.extra || [])].filter(id => !(t.nicht || []).includes(id)));
    const sonntag = zeit().wochenTage(tag)[6];
    const versteckt = bewerbung().versteckt(state);
    const vomProjekt = projekte().istSchritt(state); // die stehen auf ihrer eigenen Seite
    const offen = state.eintraege.map((e, i) => [e, i]).filter(([e]) => e.aktiv && !versteckt(e) && !vomProjekt(e) && !e.wegVon && (e.art === 'aufgabe' || e.art === 'schritt') && !e.zaehler && !e.frei && !e.turnus
      && !(e.termin && e.termin < tag && (e.darfAusfallen || e.verabredung)) && !rhythmus().letzte(state, e.id));
    const jeBereich = new Map();
    for (const [e] of offen) jeBereich.set(e.bereich || '', (jeBereich.get(e.bereich || '') || 0) + 1);
    const liste = offen.filter(([e]) => bereich === undefined || (e.bereich || '') === bereich)
      .sort(([a, i], [b, k]) => (a.termin && b.termin ? (a.termin < b.termin ? -1 : a.termin > b.termin ? 1 : 0) : a.termin ? -1 : b.termin ? 1 : -nachErstellt(a, b) || k - i))
      .map(([e]) => e);
    const inWoche = e => (e.termin ? e.termin <= sonntag : heute.has(e.id));
    return { woche: liste.filter(inWoche), spaeter: liste.filter(e => e.termin && !e.frist && !inWoche(e)), fristen: liste.filter(e => e.frist && e.termin && !inWoche(e)), irgendwann: liste.filter(e => !e.termin && !inWoche(e)), anzahl: offen.length, jeBereich };
  }

  // Abgehakte einmalige Aufgaben der letzten Tage: [{tag, eintrag}], neueste zuerst
  function zuletztErledigt(state, tag, tage) {
    const ab = zeit().plusTage(tag, -tage);
    return state.eintraege.filter(istEinmalig).map(e => ({ tag: rhythmus().letzte(state, e.id), eintrag: e }))
      .filter(x => x.tag && x.tag > ab).sort((a, b) => (a.tag < b.tag ? 1 : a.tag > b.tag ? -1 : 0));
  }

  // Aus der Sammlung in den heutigen Tag holen; ohne Datum, morgen liegt sie einfach wieder in der Sammlung
  function holen(state, tag, id, jetzt) {
    const s = daten().kopie(festschreiben(state, tag, jetzt));
    const t = s.tage[tag];
    t.nicht = (t.nicht || []).filter(x => x !== id);
    t.geholt = [...new Set([...(t.geholt || []), id])];
    if (![...t.reihe, ...t.extra].includes(id)) t.extra.push(id);
    t.geaendert = jetzt.getTime();
    return s;
  }

  const api = { istTaeglich, ergaenzen, tagLeeren, karten, zuletztGemacht, istKleinkram, abgelegt, neuBauen, zuletztErledigt, holen, istAufgabe, vorschau, heuteNicht, heuteDoch, unterpunkte, unterErledigen, andere, anderesErledigen, anderesZurueck, unbenutzt, FROSCH_INDEX, termine, kandidaten, frosch, baue, festschreiben, mehr, offeneReihe, erledigteHeute };
  root.KU = root.KU || {};
  root.KU.reihe = api;
  if (inNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
