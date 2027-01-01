// Wann ist ein Eintrag dran? Wochensoll für Gewohnheiten, Abstand für Menschen und seltene Dinge.
(function (root) {
  const inNode = typeof module !== 'undefined' && module.exports;
  const zeit = () => (inNode ? require('./zeit.js') : root.KU.zeit);
  const daten = () => (inNode ? require('./daten.js') : root.KU.daten);

  const turnus = () => (inNode ? require('./turnus.js') : root.KU.turnus);

  const treffen = () => (inNode ? require('./treffen.js') : root.KU.treffen);

  const von = (state, eintragId) => daten().erledigungen(state).filter(e => e.eintragId === eintragId);

  function letzte(state, eintragId) {
    let l = null;
    for (const e of von(state, eintragId)) if (!l || e.tag > l) l = e.tag;
    return l;
  }

  const heuteErledigt = (state, eintragId, tag) => von(state, eintragId).some(e => e.tag === tag);

  function inWoche(state, eintragId, tag) {
    const woche = zeit().wochenTage(tag);
    return von(state, eintragId).filter(e => e.tag >= woche[0] && e.tag <= woche[6]).length;
  }

  // Mo = 1 … So = 7
  const tageSeitMontag = tag => ((zeit().wochentag(tag) + 6) % 7) + 1;
  const sollBisHeute = (eintrag, tag) => Math.ceil((eintrag.proWoche * tageSeitMontag(tag)) / 7);

  function rueckstand(state, eintrag, tag) {
    if (!eintrag.proWoche) return 0;
    return Math.max(0, Math.min(sollBisHeute(eintrag, tag), eintrag.proWoche) - inWoche(state, eintrag.id, tag));
  }

  function faellig(state, eintrag, tag) {
    if (!eintrag.aktiv) return false;
    if (eintrag.turnus) return !heuteErledigt(state, eintrag.id, tag) && turnus().lage(state, eintrag, tag).faellig;
    if (eintrag.ab && tag < eintrag.ab) return false; // gestaffelter Start
    if (eintrag.art === 'aufgabe' || eintrag.art === 'schritt') return !letzte(state, eintrag.id);
    if (heuteErledigt(state, eintrag.id, tag)) return false;
    if (eintrag.art === 'gewohnheit' && eintrag.proWoche) return rueckstand(state, eintrag, tag) > 0;
    const l = eintrag.art === 'mensch' ? treffen().zuletzt(state, eintrag) : letzte(state, eintrag.id); // ein Termin mit der Person zählt mit, auch ein geplanter
    return !l || zeit().abstand(l, tag) >= (eintrag.alleTage || 1);
  }

  const api = { letzte, heuteErledigt, inWoche, sollBisHeute, rueckstand, faellig };
  root.KU = root.KU || {};
  root.KU.rhythmus = api;
  if (inNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
