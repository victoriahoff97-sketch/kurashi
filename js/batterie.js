// Batterie: wie viel heute geht. Sie filtert nur, was die Heute-Seite und das Widget zeigen; die Reihe selbst
// bleibt, wie sie ist. So geht nichts verloren, und Geräte mit einer älteren Version zeigen einfach alles.
// tage[tag].batterie = {stufe: 'voll' | 'halb' | 'leer' | null, am} · tage[tag].geholt = [eintragId], selbst dazugeholt
(function (root) {
  const inNode = typeof module !== 'undefined' && module.exports;
  const mod = n => (inNode ? require('./' + n + '.js') : root.KU[n]);

  const STUFEN = [
    ['voll', 'Voll', 'Ein normaler Tag. Alles steht da.'],
    ['halb', 'Halb', 'Termine, was heute sein muss und zwei Kleinigkeiten.'],
    ['leer', 'Fast leer', 'Nur ein, zwei winzige Sachen. Der Tag zählt trotzdem ganz.'],
  ];
  const KLEINE = 2;

  // Nicht gestellt: voll. Volle Tage (Büro, Schulung …) starten auf halb, ein „Sanfter Tag“ der alten Version ist fast leer.
  function stufe(state, tag) {
    if (mod('wieder').istKrank(state, tag)) return 'leer';
    const t = state.tage[tag] || {};
    if (t.batterie && t.batterie.stufe) return t.batterie.stufe;
    return t.miniTag ? 'leer' : mod('ruhe').istVoll(state, tag) ? 'halb' : 'voll';
  }

  function setzen(state, tag, neu, jetzt) {
    const s = mod('mini').beenden(state, tag, jetzt);
    const t = mod('ruhe').tagHolen(s, tag);
    t.batterie = { stufe: neu, am: jetzt.getTime() };
    t.geaendert = jetzt.getTime();
    if (neu !== 'voll' || !mod('ruhe').istVoll(s, tag)) return s;
    // An einem vollen Tag ist schon die Reihe klein: jetzt doch die normale, Dazugeholtes bleibt
    const da = [...(t.reihe || []), ...(t.extra || [])];
    const r = mod('reihe').neuBauen(s, tag, jetzt);
    const n = r.tage[tag];
    n.extra = da.filter(id => !(n.reihe || []).includes(id));
    return r;
  }

  // Bleibt auch bei wenig Batterie stehen: Termine, echte Fristen (auch die von morgen) und was „immer dabei“ ist
  function muss(e, st, tag) {
    if (e.immer) return true;
    const l = e.lage;
    if (!l) return false;
    const frist = e.verabredung || !!e.termin || (e.turnus && e.turnus.art === 'jahr');
    if (l.phase === 'vorher') return frist && l.soll <= mod('zeit').plusTage(tag, 1);
    return frist || (st === 'halb' && !l.frei);
  }

  const hatMini = e => !!(e.mini && e.mini.trim());

  // Die Kleinigkeiten des Tages, Geschafftes eingerechnet: ist eine abgehakt, rückt keine neue nach.
  // Halb: zwei. Fast leer: samt dem, was „immer dabei“ ist, höchstens zwei, mindestens eine.
  function kleinigkeiten(state, tag, st) {
    const zuerst = mod('ruhe').zuerst(state, tag);
    const zahl = st === 'leer' ? Math.max(1, KLEINE - mod('reihe').karten(state, tag).filter(e => e.immer).length) : KLEINE;
    const rang = e => (e.id === zuerst ? 0 : e.weg || e.wegVon ? 1 : e.vollTag ? 2 : hatMini(e) ? 3 : e.art === 'gewohnheit' ? 4 : 9);
    const pause = mod('wieder').plan(state, tag).ruht;
    const passt = e => !pause.has(e.id) && !e.immer && !e.frosch && !e.verabredung && (st === 'leer' ? e.weg || e.wegVon || hatMini(e) : rang(e) < 9);
    // Sport an seinem festen Tag: bei fast leerer Batterie zählt seine kleine Variante
    const sport = st === 'leer' ? mod('sport').liste(state).filter(e => e.turnus && (mod('rhythmus').heuteErledigt(state, e.id, tag) || mod('reihe').termine(state, tag).some(x => x.id === e.id))) : [];
    return [...mod('weg').heute(state, tag, true), ...sport, ...mod('reihe').karten(state, tag).filter(e => !e.weg && !e.wegVon && !sport.some(x => x.id === e.id))]
      .filter(passt).map((e, i) => [e, i]).sort((a, b) => rang(a[0]) - rang(b[0]) || a[1] - b[1]).slice(0, zahl).map(x => x[0].id);
  }

  // Alles für heute: {stufe, offen, fertig, ruht}. offen: Termine, der nächste Schritt laufender Wege, dann die Reihe.
  function sicht(state, tag) {
    const r = mod('reihe');
    const st = stufe(state, tag);
    const termine = r.termine(state, tag);
    const rest = r.offeneReihe(state, tag).filter(e => !e.weg && !e.wegVon && !termine.some(x => x.id === e.id));
    const alle = [...termine, ...mod('weg').heute(state, tag), ...rest];
    const fertig = r.erledigteHeute(state, tag);
    const geholt = (state.tage[tag] || {}).geholt || [];
    if (mod('wieder').istKrank(state, tag)) { // nur Termine und Fristen von heute (Haushalt nicht), dazu selbst Geholtes
      const haushalt = e => state.einstellungen.bereiche.some(b => b.id === e.bereich && /haus/i.test(b.name));
      const da = e => geholt.includes(e.id) || (e.verabredung && !(e.lage && e.lage.phase === 'vorher')) || (!!e.termin && e.termin <= tag && !haushalt(e));
      return { stufe: st, offen: alle.filter(da), fertig, ruht: alle.filter(e => !da(e)), krank: true };
    }
    const pause = mod('wieder').plan(state, tag).ruht, ruhtNoch = e => pause.has(e.id) && !geholt.includes(e.id);
    if (st === 'voll') return { stufe: st, offen: alle.filter(e => !ruhtNoch(e)), fertig, ruht: alle.filter(ruhtNoch) };
    const bleibt = new Set([...kleinigkeiten(state, tag, st), ...geholt]);
    const da = e => bleibt.has(e.id) || (!pause.has(e.id) && muss(e, st, tag));
    return { stufe: st, offen: alle.filter(da), fertig, ruht: alle.filter(e => !da(e)) };
  }

  // Liegt die Karte wegen der Batterie auf ihrer Mini-Variante?
  function istMini(state, tag, id) {
    const st = stufe(state, tag);
    if (st === 'voll') return false;
    const e = state.eintraege.find(x => x.id === id);
    if (!e || !hatMini(e)) return false;
    return (st === 'leer' && !!e.immer) || kleinigkeiten(state, tag, st).includes(id);
  }

  const api = { STUFEN, stufe, setzen, sicht, istMini };
  root.KU = root.KU || {};
  root.KU.batterie = api;
  if (inNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
