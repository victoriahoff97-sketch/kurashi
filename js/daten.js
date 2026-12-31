// Der Zustand der App und alles, was ihn ändert. Jede Funktion gibt einen neuen Zustand zurück;
// die Eingabe bleibt unverändert. Zeiten kommen immer als Parameter (jetzt: Date).
(function (root) {
  const inNode = typeof module !== 'undefined' && module.exports;
  const zeit = () => (inNode ? require('./zeit.js') : root.KU.zeit);

  const ARTEN = ['gewohnheit', 'schritt', 'aufgabe', 'mensch'];
  const kopie = s => JSON.parse(JSON.stringify(s));
  const tagVon = jetzt => zeit().tagUndStunde(jetzt).tag;

  function leer() {
    return {
      version: 1,
      einstellungen: { bereiche: [], reihengroesse: { 0: 7, 1: 7, 2: 7, 3: 7, 4: 7, 5: 7, 6: 7 }, geaendert: 0 },
      eintraege: [], erledigt: [], tage: {}, ziele: [], monate: {}, stuecke: [],
    };
  }

  function neueId() {
    return Date.now().toString(36).slice(-7) + Math.random().toString(36).slice(2, 7).padEnd(5, '0');
  }

  // frist: termin ist der letzte mögliche Tag („spätestens bis“). Ältere Fassungen kennen das Feld nicht und zeigen den Tag als Datum
  const FRIST_VORLAUF = 3; // so viele Tage vorher steht es auf Heute
  const LEER_EINTRAG = { bereich: null, zielId: null, proWoche: null, alleTage: null, termin: null, frosch: false,
    ersterSchritt: '', mini: '', menge: '', link: null, imTracker: false, aktiv: true };

  function eintragSpeichern(state, felder, jetzt) {
    const s = kopie(state);
    const alt = felder.id ? s.eintraege.find(e => e.id === felder.id) : null;
    const neu = Object.assign({}, alt || LEER_EINTRAG, felder);
    if (!neu.titel || !String(neu.titel).trim()) throw new Error('titel');
    if (!ARTEN.includes(neu.art)) throw new Error('art');
    neu.titel = String(neu.titel).trim();
    neu.geaendert = jetzt.getTime();
    if (alt) Object.assign(alt, neu);
    else { neu.id = neueId(); neu.erstellt = tagVon(jetzt); s.eintraege.push(neu); }
    return { state: s, id: alt ? alt.id : neu.id };
  }

  function eintragAus(state, id, jetzt) {
    return eintragSpeichern(state, { id, aktiv: false }, jetzt).state;
  }

  const erledigungen = state => state.erledigt.filter(e => !e.geloescht);

  // Neustart (Stichtag): Ziele, Kreise und Statistik zählen erst ab diesem Tag. Gelöscht wird nichts,
  // denn die Abstände („alle 14 Tage“) und erledigte Einmal-Aufgaben brauchen die älteren Haken weiter.
  // einstellungen.neustart: Tag | null = alles zählt (bewusst so gewählt) | fehlt = noch nicht gefragt
  const NEUSTART_TAG = '2027-01-01';
  const zaehltAm = (state, tag) => tag >= (state.einstellungen.neustart || '');
  // Ein Ziel für 2027 beginnt am 1. Januar, auch solange noch nicht entschieden ist; nur „Dezember mitzählen“ nimmt Älteres dazu
  const zaehltFuerZiel = (state, ziel, tag) => (state.einstellungen.neustart === undefined && (ziel.zieldatum || '') >= NEUSTART_TAG ? tag >= NEUSTART_TAG : zaehltAm(state, tag));
  const gezaehlt = state => erledigungen(state).filter(e => zaehltAm(state, e.tag));

  function neustart(state, tag, jetzt) {
    const s = kopie(state);
    s.einstellungen.neustart = tag;
    s.einstellungen.geaendert = jetzt.getTime();
    return s;
  }

  const neustartFragen = (state, heute) => heute >= NEUSTART_TAG && state.einstellungen.neustart === undefined
    && erledigungen(state).some(e => e.tag < NEUSTART_TAG);

  function erledigen(state, eintragId, jetzt, opt = {}) {
    const s = kopie(state);
    const tag = opt.tag || tagVon(jetzt); // opt.tag: für einen früheren Tag nachgetragen
    const felder = { mini: !!opt.mini, menge: opt.menge ?? null, gefuehltMin: opt.gefuehltMin ?? null, echtMin: opt.echtMin ?? null, geloescht: false, geaendert: jetzt.getTime() };
    if (opt.ganz) felder.ganz = true; // klein gemacht, füllt den Kreis aber ganz (Batterie, Weg zum Ziel)
    if (opt.fuer) felder.fuer = opt.fuer; // vorgezogen: zählt für diesen Tag eines festen Turnus
    const da = s.erledigt.find(e => e.eintragId === eintragId && e.tag === tag);
    // Zweite Menge am selben Tag (zweiter Lauf) wird dazugezählt
    if (da && !da.geloescht) {
      if (opt.menge != null) { da.menge = Math.round(((Number(da.menge) || 0) + Number(opt.menge)) * 10) / 10; da.geaendert = jetzt.getTime(); }
      return s;
    }
    if (da) { delete da.fuer; delete da.ganz; delete da.danach; delete da.saetze; delete da.notiz; Object.assign(da, felder); }
    else s.erledigt.push(Object.assign({ id: neueId(), eintragId, tag }, felder));
    return s;
  }

  function rueckgaengig(state, eintragId, tag, jetzt) {
    const s = kopie(state);
    const da = s.erledigt.find(e => e.eintragId === eintragId && e.tag === tag && !e.geloescht);
    if (da) { da.geloescht = true; da.geaendert = jetzt.getTime(); }
    return s;
  }

  function tagNotieren(state, tag, felder, jetzt) {
    const s = kopie(state);
    const t = s.tage[tag] || (s.tage[tag] = { reihe: [], extra: [], miniTag: false, festgelegt: null, stimmung: null, ort: null });
    if ('stimmung' in felder) t.stimmung = felder.stimmung;
    if ('ort' in felder) t.ort = felder.ort;
    t.geaendert = jetzt.getTime();
    return s;
  }

  function zielSpeichern(state, felder, jetzt) {
    const s = kopie(state);
    const alt = felder.id ? s.ziele.find(z => z.id === felder.id) : null;
    const neu = Object.assign({}, alt || { bereich: null, mass: { art: 'zahl', ziel: 1, einheit: '' }, start: tagVon(jetzt), zieldatum: '2027-12-31', aktiv: true }, felder);
    if (!neu.titel || !String(neu.titel).trim()) throw new Error('titel');
    neu.geaendert = jetzt.getTime();
    if (alt) Object.assign(alt, neu);
    else { neu.id = neueId(); s.ziele.push(neu); }
    return { state: s, id: alt ? alt.id : neu.id };
  }

  // Freies „Auch gemacht“ (Einkaufen): einmalige Aufgabe im gewählten Bereich, sofort erledigt
  function freiErledigt(state, { titel, bereich }, jetzt) {
    const r = eintragSpeichern(state, { art: 'aufgabe', titel, bereich: bereich || null, frei: true }, jetzt);
    return erledigen(r.state, r.id, jetzt);
  }

  const api = { FRIST_VORLAUF, NEUSTART_TAG, zaehltAm, zaehltFuerZiel, gezaehlt, neustart, neustartFragen, ARTEN, leer, neueId, kopie, eintragSpeichern, eintragAus, erledigungen, erledigen, rueckgaengig, tagNotieren, zielSpeichern, freiErledigt };
  root.KU = root.KU || {};
  root.KU.daten = api;
  if (inNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
