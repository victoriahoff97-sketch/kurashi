// Wasserzähler: Gläser am Tag. Er baut auf dem kleinen Haken „Wasser“ auf (kleines.js) und steht in derselben Zeile:
// tage[tag].kleines.wasser = {an, n, am}. Das Widget und ältere Versionen kennen nur an: das heißt „mindestens ein Glas“.
// Dazu je = {gerät: {n, am}}: jedes Gerät zählt seine eigenen Gläser, damit beim Abgleich keins verloren geht (abgleich.js).
// einstellungen.wasserziel = Gläser am Tag. Wer „Wasser“ unter Kleine Haken löscht, hat auch keinen Zähler.
(function (root) {
  const inNode = typeof module !== 'undefined' && module.exports;
  const mod = n => (inNode ? require('./' + n + '.js') : root.KU[n]);

  const ZIEL = 6, ZIELE = [4, 5, 6, 7, 8, 10], MEHR = 20, LITER = 0.25;
  const VON = 8, BIS = 20; // in dieser Zeit verteilen sich die Gläser

  const da = state => mod('kleines').alle(state).some(x => x.id === 'wasser');
  const ziel = state => { const z = Math.round(Number(state.einstellungen.wasserziel)); return z >= 1 && z <= MEHR ? z : ZIEL; };
  function glaeser(state, tag) {
    const w = ((state.tage[tag] || {}).kleines || {}).wasser;
    return !w || !w.an ? 0 : Math.max(1, Math.round(Number(w.n)) || 1);
  }

  let geraet = 'hier';
  const geraetSetzen = id => { geraet = id; };

  function setzen(state, tag, n, jetzt) {
    if (!da(state)) return state;
    const s = mod('daten').kopie(state), t = mod('ruhe').tagHolen(s, tag), neu = Math.min(MEHR, Math.max(0, n));
    const am = jetzt.getTime(), bisher = glaeser(state, tag), alt = (t.kleines || {}).wasser || {};
    const je = Object.assign({}, alt.je || (bisher ? { vorher: { n: bisher, am: alt.am || 0 } } : {}));
    je[geraet] = { n: ((je[geraet] || {}).n || 0) + neu - bisher, am };
    t.kleines = Object.assign({}, t.kleines, { wasser: { an: neu > 0, n: neu, am, je } });
    t.geaendert = jetzt.getTime();
    return s;
  }
  const dazu = (state, tag, um, jetzt) => setzen(state, tag, glaeser(state, tag) + um, jetzt);

  function zielSetzen(state, n, jetzt) {
    const s = mod('daten').kopie(state);
    s.einstellungen.wasserziel = n;
    s.einstellungen.geaendert = jetzt.getTime();
    return s;
  }

  // So viele Gläser wären bis zu dieser Stunde schön; abends und nachts drängt nichts mehr
  const bisJetzt = (state, stunde) => (stunde < VON || stunde > BIS ? 0 : Math.floor(((stunde - VON) / (BIS - VON)) * ziel(state)));
  const liter = n => (n * LITER).toFixed(2).replace(/0$/, '').replace('.', ',');
  // Die letzten sieben Tage, heute zuletzt: [{tag, n, geschafft}]
  const woche = (state, tag) => Array.from({ length: 7 }, (_, i) => { const t = mod('zeit').plusTage(tag, i - 6), n = glaeser(state, t); return { tag: t, n, geschafft: n >= ziel(state) }; });

  const api = { geraetSetzen, ZIELE, da, ziel, glaeser, setzen, dazu, zielSetzen, bisJetzt, liter, woche };
  root.KU = root.KU || {};
  root.KU.wasser = api;
  if (inNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
