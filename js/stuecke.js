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

  // Offene Schritte aus Jahreszielen („3 Reisen“, „4 Projekte“), zu denen es hier noch nichts gibt; ende: was am Titel wegfällt
  function ausZielen(state, art, einheit, ende) {
    const er = new Set(daten().erledigungen(state).map(x => x.eintragId)), da = new Set(liste(state, art).map(x => x.eintragId));
    const ziele = new Set(state.ziele.filter(z => z.aktiv && z.mass.art === 'schritte' && einheit.test(z.mass.einheit || '')).map(z => z.id));
    return state.eintraege.filter(e => e.aktiv && e.zaehler && ziele.has(e.zielId) && !er.has(e.id) && !da.has(e.id)).map(e => ({ eintragId: e.id, titel: e.titel.replace(ende, ''), bereich: e.bereich }));
  }
  // Den Schritt im Jahresziel mit abhaken oder wieder öffnen
  function zielHaken(state, eintragId, wert, jetzt) {
    if (!eintragId || !state.eintraege.some(e => e.id === eintragId)) return state;
    const haken = daten().erledigungen(state).filter(x => x.eintragId === eintragId);
    if (wert) return haken.length ? state : daten().erledigen(state, eintragId, jetzt);
    return haken.reduce((s, x) => daten().rueckgaengig(s, eintragId, x.tag, jetzt), state);
  }

  const api = { liste, finde, speichern, loeschen, ausZielen, zielHaken };
  root.KU = root.KU || {};
  root.KU.stuecke = api;
  if (inNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
