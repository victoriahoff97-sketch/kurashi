// Kleine Haken im Tag: Wasser, Vitamin D, Tageslichtlampe und was man selbst dazulegt. Ohne Ziel und ohne Zählen; nur Wasser zählt Gläser (wasser.js).
// Sie sind keine Einträge, damit sie nirgends sonst auftauchen (auch nicht auf Geräten mit einer älteren Version).
// tage[tag].kleines = {wasser: {an, am}}
// einstellungen.kleineHaken = {am, liste: [{id, name, zeit: 'morgen' | 'tag' | 'abend', wann: 'immer' | 'winter' | 'lampe'}]}
// Ohne eigene Liste gilt START (ohne einstellungen.kleinesAus, so hieß das Ausblenden früher).
(function (root) {
  const inNode = typeof module !== 'undefined' && module.exports;
  const mod = n => (inNode ? require('./' + n + '.js') : root.KU[n]);

  const START = [{ id: 'wasser', name: 'Wasser', zeit: 'morgen', wann: 'immer' }, { id: 'vitamind', name: 'Vitamin D', zeit: 'morgen', wann: 'winter' }, { id: 'lampe', name: 'Lampe', zeit: 'morgen', wann: 'lampe' }];
  const FRUEHER = 'abendroutine'; // stand kurz mit da, ist aber eine Gewohnheit (Skincare)
  const WANN = [['immer', 'Das ganze Jahr'], ['winter', 'Oktober bis März'], ['lampe', 'Oktober bis März, vormittags zu Hause']];
  const WINTER = ['10', '11', '12', '01', '02', '03'];
  const MITTAG = 12;
  const FARBEN = ['sora', 'yamabuki', 'momo', 'matcha', 'fuji', 'daidai'];

  // Vitamin D stand anfangs mittags; wer es nicht selbst dorthin gelegt hat (gewaehlt), hat es jetzt morgens
  const heutig = x => (x.id === 'vitamind' && x.zeit === 'tag' && !x.gewaehlt ? Object.assign({}, x, { zeit: 'morgen' }) : x);
  function alle(state) {
    const k = state.einstellungen.kleineHaken;
    const l = (k && k.liste) || START.filter(x => !(state.einstellungen.kleinesAus || []).includes(x.id));
    return l.filter(x => x.id !== FRUEHER).map(heutig);
  }
  const an = (state, tag, id) => !!(((state.tage[tag] || {}).kleines || {})[id] || {}).an;

  function schreiben(state, liste, jetzt) {
    const s = mod('daten').kopie(state);
    s.einstellungen.kleineHaken = { am: jetzt.getTime(), liste };
    s.einstellungen.geaendert = jetzt.getTime();
    return s;
  }
  function speichern(state, f, jetzt) {
    const name = String(f.name || '').trim();
    if (!name) throw new Error('name');
    const wahl = (liste, x, sonst) => (liste.some(([id]) => id === x) ? x : sonst);
    const neu = { id: f.id || mod('daten').neueId(), name, zeit: wahl(mod('anfang').ZEITEN, f.zeit, 'morgen'), wann: wahl(WANN, f.wann, 'immer') };
    if (neu.id === 'vitamind') neu.gewaehlt = true;
    const da = alle(state).some(x => x.id === neu.id);
    return schreiben(state, da ? alle(state).map(x => (x.id === neu.id ? neu : x)) : [...alle(state), neu], jetzt);
  }
  const loeschen = (state, id, jetzt) => schreiben(state, alle(state).filter(x => x.id !== id), jetzt);

  // Die Lampe gehört zum Arbeitsbeginn zu Hause: werktags am Vormittag, nicht an Bürotagen, nie abends
  // Ohne Eintrag für heute zählt von der Vorwoche nur das Büro: Ein freier Tag dort war oft ein Feiertag
  function lampenZeit(state, tag, stunde) {
    if (stunde >= MITTAG || [0, 6].includes(mod('zeit').wochentag(tag))) return false;
    const t = state.tage[tag] || {};
    if ((t.voll || []).some(a => mod('ruhe').AUSSER_HAUS.includes(a))) return false;
    return t.ort ? t.ort === 'zuhause' : mod('ruhe').ortVorschlag(state, tag) !== 'buero';
  }

  function liste(state, tag, stunde) {
    const winter = WINTER.includes(tag.slice(5, 7));
    const passt = x => x.wann === 'immer' || an(state, tag, x.id) || (winter && (x.wann !== 'lampe' || lampenZeit(state, tag, stunde)));
    return alle(state).map((x, i) => Object.assign({ farbe: FARBEN[i % FARBEN.length] }, x)).filter(passt).map(x => ({ id: x.id, name: x.name, zeit: x.zeit, farbe: x.farbe, an: an(state, tag, x.id) }));
  }

  function setzen(state, tag, id, wert, jetzt) {
    if (!alle(state).some(x => x.id === id)) return state;
    const s = mod('daten').kopie(state);
    const t = mod('ruhe').tagHolen(s, tag);
    if (id === 'wasser') { const n = mod('wasser').glaeser(state, tag); return mod('wasser').setzen(state, tag, wert ? Math.max(1, n) : n - 1, jetzt); } // aus dem Widget: ein Glas
    t.kleines = Object.assign({}, t.kleines, { [id]: { an: !!wert, am: jetzt.getTime() } });
    t.geaendert = jetzt.getTime();
    return s;
  }
  const umschalten = (state, tag, id, jetzt) => setzen(state, tag, id, !an(state, tag, id), jetzt);

  const api = { WANN, alle, speichern, loeschen, liste, an, setzen, umschalten };
  root.KU = root.KU || {};
  root.KU.kleines = api;
  if (inNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
