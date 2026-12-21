// Die Tagesreihe: was heute dran ist, gemischt über die Lebensbereiche, ein Frosch an dritter Stelle.
// Die Reihe eines Tages wird beim ersten Öffnen festgeschrieben und ist dann auf allen Geräten gleich.
(function (root) {
  const inNode = typeof module !== 'undefined' && module.exports;
  const zeit = () => (inNode ? require('./zeit.js') : root.KU.zeit);
  const daten = () => (inNode ? require('./daten.js') : root.KU.daten);
  const rhythmus = () => (inNode ? require('./rhythmus.js') : root.KU.rhythmus);
  // Quelle 3 (eingeschlafene Ziele) kommt aus ziele.js, sobald es das Modul gibt
  const ziele = () => (inNode ? require('./ziele.js') : root.KU.ziele);

  const FROSCH_INDEX = 2;
  const nachErstellt = (a, b) => (a.erstellt < b.erstellt ? -1 : a.erstellt > b.erstellt ? 1 : 0);
  const istTermin = e => e.art === 'aufgabe' && !!e.termin;
  const istFrosch = e => e.art === 'aufgabe' && e.frosch && !e.termin;

  function termine(state, tag) {
    const bis = zeit().plusTage(tag, 7);
    return state.eintraege
      // „darf ausfallen“ (etwa Buchclub): nach dem Tag still weg statt rot
      .filter(e => e.aktiv && istTermin(e) && e.termin <= bis && !(e.darfAusfallen && e.termin < tag) && rhythmus().faellig(state, e, tag))
      .sort((a, b) => (a.termin < b.termin ? -1 : a.termin > b.termin ? 1 : 0))
      .map(e => Object.assign({}, e, { ueberfaellig: e.termin < tag }));
  }

  function kandidaten(state, tag) {
    const r = rhythmus();
    // Unterpunkte (Haushalt) laufen über ihre Sammelkarte, Zähler (WaniKani-Level) über die Zielseite
    const offen = state.eintraege.filter(e => e.aktiv && !e.gruppe && !e.zaehler && !e.nurNachtragen && !istTermin(e) && !istFrosch(e) && r.faellig(state, e, tag));
    const gewohnheiten = offen.filter(e => e.art === 'gewohnheit')
      .sort((a, b) => r.rueckstand(state, b, tag) - r.rueckstand(state, a, tag));
    const seit = e => { const l = r.letzte(state, e.id); return l ? zeit().abstand(l, tag) : Infinity; };
    const menschen = offen.filter(e => e.art === 'mensch').sort((a, b) => seit(b) - seit(a));
    const geweckt = [];
    if (state.ziele && state.ziele.length && ziele()) {
      for (const z of state.ziele) {
        if (!z.aktiv || !ziele().eingeschlafen(state, z, tag)) continue;
        const s = ziele().naechsterSchritt(state, z.id);
        if (s && offen.includes(s) && !geweckt.includes(s)) geweckt.push(s);
      }
    }
    const rest = offen.filter(e => (e.art === 'aufgabe' || e.art === 'schritt') && !geweckt.includes(e)).sort(nachErstellt);
    return [...gewohnheiten, ...menschen, ...geweckt, ...rest];
  }

  function frosch(state, tag) {
    return state.eintraege.filter(e => e.aktiv && istFrosch(e) && rhythmus().faellig(state, e, tag)).sort(nachErstellt)[0] || null;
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

  function baue(state, tag) {
    const groesse = state.einstellungen.reihengroesse[zeit().wochentag(tag)] ?? 7;
    const f = frosch(state, tag);
    const alle = kandidaten(state, tag);
    // „immer dabei“ (Katzenklo, Küchen-Runde …) steht zuerst und wird nie verdrängt
    const immer = alle.filter(e => e.immer);
    const platz = Math.max(0, groesse - immer.length);
    const rest = alle.filter(e => !e.immer);
    const gemischt = mische(rest, platz - (f && platz > 0 ? 1 : 0), undefined);
    // Vorrang: fällt der am längsten fällige Mensch oder die älteste Aufgabe heraus, ersetzt er die letzte Gewohnheit
    for (const v of [rest.find(e => e.art === 'mensch'), rest.find(e => e.art === 'aufgabe' || e.art === 'schritt')]) {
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

  function festschreiben(state, tag, jetzt) {
    const t = state.tage[tag];
    if (t && t.festgelegt && !(unbenutzt(state, tag) && baue(state, tag).length)) return state;
    const s = daten().kopie(state);
    s.tage[tag] = Object.assign({ stimmung: null, ort: null }, t || {}, {
      reihe: baue(state, tag), extra: [], miniTag: false, festgelegt: jetzt.getTime(), geaendert: jetzt.getTime(),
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
    if (neu.length) t.geaendert = jetzt.getTime();
    return { state: s, neu: neu.length };
  }

  const karten = (state, tag) => {
    const t = state.tage[tag];
    if (!t) return [];
    const nachId = new Map(state.eintraege.map(e => [e.id, e]));
    const nicht = new Set(t.nicht || []);
    return [...t.reihe, ...t.extra].filter(id => !nicht.has(id)).map(id => nachId.get(id)).filter(e => e && e.aktiv);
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
    const ueber = e => { const l = r.letzte(state, e.id); return l ? zeit().abstand(l, tag) - (e.alleTage || 1) : Infinity; };
    return state.eintraege.filter(e => e.aktiv && e.gruppe === gruppeId && r.faellig(state, e, tag))
      .map((e, i) => [e, i]).sort((a, b) => (ueber(b[0]) - ueber(a[0])) || (a[1] - b[1])).map(x => x[0]);
  }

  // Unterpunkt erledigt: zählt zugleich die Sammelkarte (einmal am Tag)
  function unterErledigen(state, unterId, jetzt, opt = {}) {
    const tag = zeit().tagUndStunde(jetzt).tag;
    const u = state.eintraege.find(e => e.id === unterId);
    let s = daten().erledigen(state, unterId, jetzt, opt);
    if (u && u.gruppe && !rhythmus().heuteErledigt(s, u.gruppe, tag)) s = daten().erledigen(s, u.gruppe, jetzt, { mini: !!opt.mini });
    return s;
  }

  // „Heute nicht“: still aus der heutigen Reihe, morgen entscheidet der Rhythmus neu
  function heuteNicht(state, tag, id, jetzt) {
    const s = daten().kopie(state);
    const t = s.tage[tag];
    if (!t) return s;
    t.nicht = [...new Set([...(t.nicht || []), id])];
    t.geaendert = jetzt.getTime();
    return s;
  }

  const api = { heuteNicht, unterpunkte, unterErledigen, unbenutzt, FROSCH_INDEX, termine, kandidaten, frosch, baue, festschreiben, mehr, offeneReihe, erledigteHeute };
  root.KU = root.KU || {};
  root.KU.reihe = api;
  if (inNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
