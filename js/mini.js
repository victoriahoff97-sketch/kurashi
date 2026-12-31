// Mini-Varianten einzelner Karten. Der Mini-Tag („Sanfter Tag“) ist durch die Batterie ersetzt (batterie.js);
// starten/beenden bleiben für Tage, die ein Gerät mit der alten Version so angelegt hat.
(function (root) {
  const inNode = typeof module !== 'undefined' && module.exports;
  const batterie = () => (inNode ? require('./batterie.js') : root.KU.batterie);
  const weg = () => (inNode ? require('./weg.js') : root.KU.weg);
  const daten = () => (inNode ? require('./daten.js') : root.KU.daten);
  const wiederDa = () => (inNode ? require('./wieder.js') : root.KU.wieder);
  const rhythmus = () => (inNode ? require('./rhythmus.js') : root.KU.rhythmus);

  const MAX_KARTEN = 2;

  function auswahl(state, tag) {
    const r = rhythmus();
    const immer = state.eintraege.filter(e => e.aktiv && e.immer && r.faellig(state, e, tag)).map(e => e.id);
    const mitMini = state.eintraege.filter(e => e.aktiv && !e.immer && !e.weg && !e.wegVon && e.mini && e.mini.trim() && !r.heuteErledigt(state, e.id, tag));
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

  const istMiniKarte = (state, tag, eintragId) => {
    const t = state.tage[tag];
    return !!(t && ((t.miniTag && (t.reihe || []).includes(eintragId)) || (t.miniKarten || []).includes(eintragId))) || batterie().istMini(state, tag, eintragId);
  };

  // Womit eine Karte abgehakt wird: {mini, ganz}. Ganz: klein gemacht, der Kreis wird trotzdem voll.
  function optionen(state, tag, eintragId) {
    const e = state.eintraege.find(x => x.id === eintragId);
    const klein = !!(e && e.weg) && weg().stufe(state, eintragId, tag) === 'klein';
    const wieder = wiederDa().istKlein(state, tag, eintragId); // nach einer Pause
    const mini = klein || wieder || istMiniKarte(state, tag, eintragId);
    return { mini, ganz: mini && (klein || wieder || batterie().stufe(state, tag) !== 'voll') };
  }

  // Eine einzelne Karte auf ihre Mini-Variante drehen (und zurück) – an einem normalen Tag
  function miniUmschalten(state, tag, eintragId, jetzt) {
    const s = daten().kopie(state);
    const t = s.tage[tag] || (s.tage[tag] = { stimmung: null, ort: null });
    const l = t.miniKarten || [];
    t.miniKarten = l.includes(eintragId) ? l.filter(x => x !== eintragId) : [...l, eintragId];
    t.geaendert = jetzt.getTime();
    return s;
  }

  // Automatische Haken (wanikani.js, nihongo.js): so viele Karten reichen heute schon. An einem normalen Tag gibt es das nicht (Infinity).
  // Die Zahl kommt aus der Mini-Variante der Gewohnheit oder ihrer Sammelkarte („10 Karten“), sonst 10.
  function kartenReichen(state, tag, e) {
    if (batterie().stufe(state, tag) === 'voll' && ![e.id, e.gruppe].some(id => id && wiederDa().istKlein(state, tag, id))) return Infinity;
    const ueber = e.gruppe && state.eintraege.find(x => x.id === e.gruppe);
    const m = [e, ueber].map(x => /(\d+)\s*(karten?|reviews?|wiederholungen)/i.exec((x && x.mini) || '')).find(Boolean);
    return Math.max(1, m ? Number(m[1]) : 10);
  }

  const api = { kartenReichen, auswahl, starten, beenden, istMiniKarte, optionen, miniUmschalten };
  root.KU = root.KU || {};
  root.KU.mini = api;
  if (inNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
