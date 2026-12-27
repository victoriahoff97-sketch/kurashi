// Mini-Tag: „Heute geht nicht viel“. Die Reihe schrumpft auf 1–2 Mini-Varianten, die voll zählen.
// Regel: bis zu 2 Mini-Tage pro Woche; ab dem dritten fragt die App sanft nach.
(function (root) {
  const inNode = typeof module !== 'undefined' && module.exports;
  const zeit = () => (inNode ? require('./zeit.js') : root.KU.zeit);
  const daten = () => (inNode ? require('./daten.js') : root.KU.daten);
  const rhythmus = () => (inNode ? require('./rhythmus.js') : root.KU.rhythmus);

  const MAX_KARTEN = 2;
  const FREI_PRO_WOCHE = 2;

  function auswahl(state, tag) {
    const r = rhythmus();
    const immer = state.eintraege.filter(e => e.aktiv && e.immer && r.faellig(state, e, tag)).map(e => e.id);
    const mitMini = state.eintraege.filter(e => e.aktiv && !e.immer && e.mini && e.mini.trim() && !r.heuteErledigt(state, e.id, tag));
    const gew = mitMini.filter(e => e.art === 'gewohnheit').sort((a, b) => r.rueckstand(state, b, tag) - r.rueckstand(state, a, tag));
    const rest = mitMini.filter(e => e.art !== 'gewohnheit');
    return [...immer, ...[...gew, ...rest].slice(0, MAX_KARTEN).map(e => e.id)];
  }

  function starten(state, tag, jetzt) {
    const s = daten().kopie(state);
    const alt = s.tage[tag] || {};
    s.tage[tag] = Object.assign({ stimmung: null, ort: null }, alt, {
      reihe: auswahl(state, tag), extra: [], miniTag: true, vorher: { reihe: alt.reihe || [], extra: alt.extra || [] }, festgelegt: alt.festgelegt || jetzt.getTime(), geaendert: jetzt.getTime(),
    });
    return s;
  }

  // Aus Versehen gestartet: die Reihe von vorher kommt zurück
  function beenden(state, tag, jetzt) {
    const s = daten().kopie(state);
    const t = s.tage[tag];
    if (!t || !t.miniTag) return s;
    t.reihe = (t.vorher && t.vorher.reihe) || [];
    t.extra = (t.vorher && t.vorher.extra) || [];
    t.miniTag = false;
    delete t.vorher;
    t.geaendert = jetzt.getTime();
    return s;
  }

  const inWoche = (state, tag) => zeit().wochenTage(tag).filter(t => state.tage[t] && state.tage[t].miniTag).length;
  const nachfragen = (state, tag) => inWoche(state, tag) > FREI_PRO_WOCHE;
  const istMiniKarte = (state, tag, eintragId) => {
    const t = state.tage[tag];
    return !!(t && ((t.miniTag && (t.reihe || []).includes(eintragId)) || (t.miniKarten || []).includes(eintragId)));
  };

  // Eine einzelne Karte auf ihre Mini-Variante drehen (und zurück) – an einem normalen Tag
  function miniUmschalten(state, tag, eintragId, jetzt) {
    const s = daten().kopie(state);
    const t = s.tage[tag] || (s.tage[tag] = { stimmung: null, ort: null });
    const l = t.miniKarten || [];
    t.miniKarten = l.includes(eintragId) ? l.filter(x => x !== eintragId) : [...l, eintragId];
    t.geaendert = jetzt.getTime();
    return s;
  }

  const api = { auswahl, starten, beenden, inWoche, nachfragen, istMiniKarte, miniUmschalten };
  root.KU = root.KU || {};
  root.KU.mini = api;
  if (inNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
