// Weniger auf einmal: der Winterplan (ein Zeitraum mit wenigen Karten, alles andere ruht) und volle Tage
// (Büro, Schulung, Frist: nur Festes und zwei Kleinigkeiten). Dazu „Morgen zuerst“ vom Abend davor.
// einstellungen.winterplan = {von, bis, karten, kern: [eintragId]} | null = abgelehnt | fehlt = noch nicht gefragt
// tage[tag].voll = ['buero', …] · tage[tag].zuerst = eintragId · eintrag.vollTag = auch an vollen Tagen
(function (root) {
  const inNode = typeof module !== 'undefined' && module.exports;
  const mod = n => (inNode ? require('./' + n + '.js') : root.KU[n]);

  const VOLL_ARTEN = [['vorort', 'Vor Ort'], ['buero', 'Büro'], ['schulung', 'Schulung'], ['frist', 'Frist'], ['anderes', 'Viel los']];
  const AUSSER_HAUS = ['vorort', 'buero', 'schulung'];
  const KARTEN = 6;

  const plan = (state, tag) => {
    const p = state.einstellungen.winterplan;
    return p && tag >= p.von && tag <= p.bis ? p : null;
  };

  function planSetzen(state, felder, jetzt) {
    const s = mod('daten').kopie(state);
    s.einstellungen.winterplan = felder;
    s.einstellungen.geaendert = jetzt.getTime();
    return s;
  }

  // Bis Ende Februar des laufenden Winters
  function vorschlagBis(tag) {
    const jahr = Number(tag.slice(0, 4)) + (tag.slice(5, 7) >= '11' ? 1 : 0);
    return mod('zeit').plusTage(jahr + '-03-01', -1);
  }
  const anbieten = (state, tag) => state.einstellungen.winterplan === undefined && ['12', '01', '02'].includes(tag.slice(5, 7));

  const istProjekt = (state, e) => state.einstellungen.bereiche.some(b => b.id === e.bereich && b.alltag === false);
  // Gewohnheiten, über die man beim Einrichten entscheidet: Festes, Turnusse und Unterpunkte laufen immer weiter
  // Tägliches (Lesen, Japanisch, Ordnung) macht keine Winterpause
  const taeglich = e => mod('reihe').istTaeglich(e);
  const waehlbar = state => state.eintraege.filter(e => e.aktiv && e.art === 'gewohnheit' && !e.turnus && !e.gruppe && !e.immer && !e.zaehler && !e.nurNachtragen);

  function ruht(state, e, tag) {
    const p = plan(state, tag);
    if (!p || e.weg || e.wegVon) return false; // ein laufender Weg geht auch im Winterplan weiter
    if (e.art === 'aufgabe' || e.art === 'schritt') return !e.termin && istProjekt(state, e);
    return e.art === 'gewohnheit' && !taeglich(e) && !e.turnus && !e.gruppe && !e.immer && !e.zaehler && !e.nurNachtragen && !e.vollTag && !p.kern.includes(e.id);
  }

  const offen = (state, e) => !mod('rhythmus').letzte(state, e.id);
  const ruhende = (state, tag) => state.eintraege.filter(e => e.aktiv && !e.zaehler && !e.frei && ruht(state, e, tag) && (e.art === 'gewohnheit' || offen(state, e)));

  const istVoll = (state, tag) => !!(state.tage[tag] && (state.tage[tag].voll || []).length);

  const tagHolen = (s, tag) => s.tage[tag] || (s.tage[tag] = { reihe: [], extra: [], miniTag: false, festgelegt: null, stimmung: null, ort: null });

  // arten leer = wieder ein normaler Tag. Steht die Reihe schon, wird sie passend neu gebaut.
  function vollSetzen(state, tag, arten, jetzt) {
    const s = mod('daten').kopie(state);
    const t = tagHolen(s, tag);
    t.voll = arten;
    if (t.batterie) t.batterie = { stufe: null, am: jetzt.getTime() }; // neu markiert: startet wieder auf halb
    t.geaendert = jetzt.getTime();
    return mod('reihe').neuBauen(s, tag, jetzt);
  }

  // Wo man wohl ist: der zuletzt eingetragene Ort am selben Wochentag; das Wochenende ist von sich aus frei
  function ortVorschlag(state, tag) {
    if ([0, 6].includes(mod('zeit').wochentag(tag))) return 'frei';
    for (let i = 7; i <= 56; i += 7) {
      const t = state.tage[mod('zeit').plusTage(tag, -i)];
      if (t && t.ort) return t.ort;
    }
    return null;
  }

  const zuerst = (state, tag) => (state.tage[tag] && state.tage[tag].zuerst) || null;

  // Am Abend für morgen festlegen; id null nimmt es zurück
  function morgenZuerst(state, id, schritt, jetzt) {
    const morgen = mod('zeit').plusTage(mod('zeit').tagUndStunde(jetzt).tag, 1);
    let s = mod('daten').kopie(state);
    if (id && schritt !== undefined) s = mod('daten').eintragSpeichern(s, { id, ersterSchritt: schritt }, jetzt).state;
    const t = tagHolen(s, morgen);
    t.zuerst = id;
    t.geaendert = jetzt.getTime();
    return s;
  }

  // Was heute aus dem Kopf in die Ablage gewandert und noch offen ist, neueste zuerst
  const heuteAbgelegt = (state, tag) => state.eintraege
    .filter(e => e.aktiv && e.art === 'aufgabe' && !e.frei && !e.verabredung && !e.zaehler && e.erstellt === tag && offen(state, e)).reverse();

  const api = { VOLL_ARTEN, AUSSER_HAUS, tagHolen, ortVorschlag, KARTEN, plan, planSetzen, vorschlagBis, anbieten, waehlbar, ruht, ruhende, istVoll, vollSetzen, zuerst, morgenZuerst, heuteAbgelegt };
  root.KU = root.KU || {};
  root.KU.ruhe = api;
  if (inNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
