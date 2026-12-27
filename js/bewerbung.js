// Bewerbungen als Weg: Stelle → Schreiben → Vorbereiten → Gespräch → Rückblick. Gezählt wird, was man selbst in der Hand hat.
// Eine Bewerbung ist ein Datensatz in „ziele“ mit weg: 'bewerbung' (so geht sie ohne Umbau durch die Wolke);
// ihre Schritte sind normale Aufgaben mit zielId und stufe. Kein Jahresziel: siehe ohne().
(function (root) {
  const inNode = typeof module !== 'undefined' && module.exports;
  const mod = n => (inNode ? require('./' + n + '.js') : root.KU[n]);

  const WEG = 'bewerbung';
  const STUFEN = [
    { id: 'stelle', name: 'Stelle', schritte: ['Anzeige in Ruhe lesen', 'Drei Dinge notieren, die zu mir passen'] },
    { id: 'schreiben', name: 'Schreiben', schritte: ['Lebenslauf auf den neuesten Stand bringen', 'Anschreiben: nur Stichpunkte', 'Anschreiben fertig schreiben', 'Gegenlesen und abschicken'] },
    { id: 'vorbereiten', name: 'Vorbereiten', schritte: ['Zwei Beispiele aus meiner Arbeit aufschreiben', 'Antworten einmal laut üben', 'Drei eigene Fragen notieren'] },
    { id: 'gespraech', name: 'Gespräch', schritte: ['Weg und Kleidung am Abend vorher klären'] },
    { id: 'rueckblick', name: 'Rückblick', schritte: [] },
  ];
  const LETZTE = STUFEN.length - 1;
  const AUSGANG = [['offen', 'Noch offen'], ['zusage', 'Zusage'], ['absage', 'Absage'], ['passt', 'Passt nicht zu mir']];

  const istWeg = z => z.weg === WEG;
  const ohne = ziele => ziele.filter(z => !istWeg(z));
  const alle = state => state.ziele.filter(z => istWeg(z) && z.aktiv);
  const offene = state => alle(state).filter(z => !z.fertig);
  const fertige = state => alle(state).filter(z => z.fertig).sort((a, b) => (a.fertig < b.fertig ? 1 : a.fertig > b.fertig ? -1 : 0));
  const finde = (state, id) => state.ziele.find(z => z.id === id);
  const tagVon = jetzt => mod('zeit').tagUndStunde(jetzt).tag;
  const setze = (state, id, felder, jetzt) => mod('daten').zielSpeichern(state, Object.assign({ id }, felder), jetzt).state;

  const schrittDazu = (state, id, titel, jetzt) => mod('daten').eintragSpeichern(state, { art: 'aufgabe', pflicht: true, titel, zielId: id, stufe: finde(state, id).stufe }, jetzt).state;

  // Wechselt die Stufe; ihre Schritte entstehen beim ersten Mal
  function zuStufe(state, id, stufe, jetzt) {
    const z = finde(state, id);
    let s = setze(state, id, { stufe, besucht: [...new Set([...(z.besucht || []), stufe])] }, jetzt);
    if (!(z.besucht || []).includes(stufe)) for (const t of STUFEN[stufe].schritte) s = schrittDazu(s, id, t, jetzt);
    return s;
  }

  function neu(state, felder, jetzt) {
    const r = mod('daten').zielSpeichern(state, { titel: felder.titel, weg: WEG, link: felder.link || null, bereich: null, mass: { art: 'schritte', ziel: 1, einheit: '' }, stufe: 0, besucht: [], geschafft: {}, ausgang: 'offen' }, jetzt);
    return { state: zuStufe(r.state, r.id, 0, jetzt), id: r.id };
  }

  // Die aktuelle Stufe ist geschafft, weiter zur nächsten
  function weiter(state, id, jetzt) {
    const z = finde(state, id);
    if (z.stufe >= LETZTE) return state;
    const geschafft = Object.assign({}, z.geschafft, { [STUFEN[z.stufe].id]: tagVon(jetzt) });
    return zuStufe(setze(state, id, { geschafft }, jetzt), id, z.stufe + 1, jetzt);
  }

  const schritte = (state, id) => {
    const z = finde(state, id);
    return state.eintraege.filter(e => e.aktiv && e.zielId === id && !e.verabredung && e.stufe === z.stufe)
      .map(eintrag => ({ eintrag, fertig: !!mod('rhythmus').letzte(state, eintrag.id) }));
  };
  const naechster = (state, id) => (schritte(state, id).find(x => !x.fertig) || {}).eintrag || null;

  const gespraech = (state, id) => state.eintraege.find(e => e.aktiv && e.zielId === id && e.verabredung) || null;
  const terminName = titel => 'Gespräch: ' + titel;

  function gespraechAm(state, id, tag, uhrzeit, jetzt) {
    const da = gespraech(state, id);
    if (!tag) return da ? mod('daten').eintragAus(state, da.id, jetzt) : state;
    return mod('daten').eintragSpeichern(state, { id: da ? da.id : undefined, art: 'aufgabe', titel: terminName(finde(state, id).titel), zielId: id, verabredung: true, pflicht: false, termin: tag, uhrzeit: uhrzeit || null, vorlauf: 1 }, jetzt).state;
  }

  function absage(state, id, jetzt) {
    const da = gespraech(state, id);
    const s = da && da.termin >= tagVon(jetzt) ? gespraechAm(state, id, null, null, jetzt) : state;
    return zuStufe(setze(s, id, { ausgang: 'absage' }, jetzt), id, LETZTE, jetzt);
  }

  const notieren = (state, id, felder, jetzt) => setze(state, id, felder, jetzt); // gut, mitnehmen, ausgang, link
  const abschliessen = (state, id, felder, jetzt) => setze(gespraechAm(state, id, null, null, jetzt), id, Object.assign({}, felder, { fertig: tagVon(jetzt) }), jetzt);
  const oeffnen = (state, id, jetzt) => setze(state, id, { fertig: null }, jetzt);

  function umbenennen(state, id, titel, jetzt) {
    const s = setze(state, id, { titel }, jetzt);
    const da = gespraech(s, id);
    return da ? mod('daten').eintragSpeichern(s, { id: da.id, titel: terminName(titel) }, jetzt).state : s;
  }

  function entfernen(state, id, jetzt) {
    let s = setze(state, id, { aktiv: false }, jetzt);
    for (const e of s.eintraege.filter(x => x.aktiv && x.zielId === id)) s = mod('daten').eintragAus(s, e.id, jetzt);
    return s;
  }

  // Schritte einer Bewerbung, die gerade nicht dran sind: spätere, übersprungene und die von abgeschlossenen.
  // Gibt eine Funktion zurück, damit eine ganze Liste nur einmal gerechnet wird.
  function versteckt(state) {
    const wege = new Set(state.ziele.filter(istWeg).map(z => z.id));
    const dran = new Set(offene(state).map(z => naechster(state, z.id)).filter(Boolean).map(e => e.id));
    return e => wege.has(e.zielId) && !e.verabredung && !dran.has(e.id);
  }
  // Alle Schritte einer Bewerbung (auch der nächste): sie stehen auf ihrer eigenen Karte
  function istSchritt(state) {
    const wege = new Set(state.ziele.filter(istWeg).map(z => z.id));
    return e => wege.has(e.zielId) && !e.verabredung;
  }

  function bilanz(state) {
    const n = stufe => alle(state).filter(z => (z.geschafft || {})[stufe]).length;
    return { stellen: alle(state).length, geschrieben: n('schreiben'), gespraeche: n('gespraech') };
  }

  // Was aus den anderen Bewerbungen hängen geblieben ist, neuestes zuerst
  const mitgenommen = (state, id) => fertige(state).filter(z => z.id !== id && z.mitnehmen && z.mitnehmen.trim()).map(z => ({ titel: z.titel, text: z.mitnehmen.trim() }));

  const api = { STUFEN, LETZTE, AUSGANG, istWeg, ohne, alle, offene, fertige, neu, zuStufe, weiter, schrittDazu, schritte, naechster, gespraech, gespraechAm, absage, notieren, abschliessen, oeffnen, umbenennen, entfernen, versteckt, istSchritt, bilanz, mitgenommen };
  root.KU = root.KU || {};
  root.KU.bewerbung = api;
  if (inNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
