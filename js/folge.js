// Nach einem Termin gleich der nächste: gleicher Titel, neuer Tag. Der Abstand vom letzten Mal dient als Vorschlag.
(function (root) {
  const inNode = typeof module !== 'undefined' && module.exports;
  const mod = n => (inNode ? require('./' + n + '.js') : root.KU[n]);
  const gleich = (a, b) => a.titel.trim().toLowerCase() === b.titel.trim().toLowerCase();
  const reihe = (state, e) => state.eintraege.filter(x => x.aktiv && x.verabredung && x.termin && gleich(x, e)).sort((a, b) => (a.termin < b.termin ? -1 : 1));

  const passt = e => !!(e.verabredung && e.termin && !e.turnus);
  const naechster = (state, e) => reihe(state, e).find(x => x.termin > e.termin) || null;
  function vorschlag(state, e) {
    const vorher = reihe(state, e).filter(x => x.termin < e.termin).pop();
    return vorher ? mod('zeit').plusTage(e.termin, mod('zeit').abstand(vorher.termin, e.termin)) : null;
  }
  function anlegen(state, e, { termin, uhrzeit = null }, jetzt) {
    const { titel, dauerMin = null, bereich, packen, vorlauf, vorher, link } = e;
    return mod('daten').eintragSpeichern(state, { art: 'aufgabe', verabredung: true, titel, bereich, packen, vorlauf, vorher, link, termin, uhrzeit, dauerMin: uhrzeit ? dauerMin : null }, jetzt).state;
  }

  const api = { passt, naechster, vorschlag, anlegen };
  root.KU = root.KU || {};
  root.KU.folge = api;
  if (inNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
