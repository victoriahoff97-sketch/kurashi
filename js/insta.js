// Abgleich mit den Instagram-Ordnern: welche Beiträge kennt Kurashi schon, und welche dürfen aus dem Ordner, weil alles daraus gemacht ist?
// Nach Instagram kommt die App selbst nicht; den Wochenabgleich macht eine geplante Aufgabe am Computer, die diese Funktionen fragt.
(function (root) {
  const inNode = typeof module !== 'undefined' && module.exports;
  const mod = n => (inNode ? require('./' + n + '.js') : root.KU[n]);
  const codes = x => [...new Set([x.quelle, ...(x.quellen || [])].map(q => mod('teilen').codeVon(q)).filter(Boolean))];
  const alle = state => (state.stuecke || []).filter(x => x.art === 'film' || x.art === 'erlebnis');

  // Auch Gelöschtes zählt als bekannt, sonst stünde es nach dem nächsten Abgleich wieder da
  const bekannt = state => [...new Set(alle(state).flatMap(codes))];

  // Ein Beitrag mit acht Restaurants bleibt im Ordner, bis alle acht abgehakt oder gelöscht sind; nur Gelöschtes reicht nicht
  function erledigt(state) {
    const je = new Map(), weg = new Set(state.einstellungen.instaWeg || []);
    for (const x of alle(state)) for (const c of codes(x)) je.set(c, [...(je.get(c) || []), x]);
    return [...je].filter(([c, l]) => { const da = l.filter(x => !x.geloescht); return !weg.has(c) && da.length && da.every(x => mod('was').fertig(x)); })
      .map(([code, l]) => ({ code, titel: l.filter(x => !x.geloescht).map(x => x.titel) }));
  }
  function wegMerken(state, liste, jetzt) {
    const s = mod('daten').kopie(state);
    s.einstellungen.instaWeg = [...new Set([...(s.einstellungen.instaWeg || []), ...liste])];
    s.einstellungen.geaendert = jetzt.getTime();
    return s;
  }
  // Derselbe Laden in einem weiteren Beitrag: nur den Beitrag dazuschreiben
  function beitragDazu(state, id, quelle, jetzt) {
    const x = mod('stuecke').finde(state, id), c = mod('teilen').codeVon(quelle);
    if (!x || !c || codes(x).includes(c)) return state;
    return mod('stuecke').speichern(state, { id, quellen: [...(x.quellen || []), quelle] }, jetzt).state;
  }

  const api = { codes, bekannt, erledigt, wegMerken, beitragDazu };
  root.KU = root.KU || {};
  root.KU.insta = api;
  if (inNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
