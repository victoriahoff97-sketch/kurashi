// Alles, was kein Eintrag mit Haken ist: Reisen, Übungen, Trainingstage, Bücher. Liegt in state.stuecke, jedes mit id, art und geaendert,
// und wird wie die Einträge abgeglichen. Ältere Fassungen kennen die Liste nicht und lassen sie in Ruhe.
(function (root) {
  const inNode = typeof module !== 'undefined' && module.exports;
  const daten = () => (inNode ? require('./daten.js') : root.KU.daten);

  const liste = (state, art) => (state.stuecke || []).filter(x => x.art === art && !x.geloescht);
  const finde = (state, id) => (state.stuecke || []).find(x => x.id === id && !x.geloescht) || null;

  // Mit vorhandener id wird ergänzt, sonst neu angelegt; eine eigene id (Trainingstag, Lesereise) verhindert Doppelte
  function speichern(state, felder, jetzt) {
    const s = daten().kopie(state);
    s.stuecke = s.stuecke || [];
    const alt = felder.id ? s.stuecke.find(x => x.id === felder.id) : null;
    const neu = Object.assign({}, alt, felder, { geaendert: jetzt.getTime(), geloescht: false });
    if (!neu.art) throw new Error('art');
    if ('titel' in neu) { neu.titel = String(neu.titel || '').trim(); if (!neu.titel) throw new Error('titel'); }
    if (alt) Object.assign(alt, neu); else { neu.id = neu.id || daten().neueId(); s.stuecke.push(neu); }
    return { state: s, id: neu.id };
  }

  const loeschen = (state, id, jetzt) => {
    const s = daten().kopie(state), x = (s.stuecke || []).find(y => y.id === id);
    if (x) { x.geloescht = true; x.geaendert = jetzt.getTime(); }
    return s;
  };

  const api = { liste, finde, speichern, loeschen };
  root.KU = root.KU || {};
  root.KU.stuecke = api;
  if (inNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
