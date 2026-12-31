// Zusammenführen zweier Stände (Gerät und Wolke). Je Datensatz gewinnt das neuere „geaendert“.
// Ausnahme Tage: die Reihe kommt vom Gerät, das sie zuerst festgelegt hat; extra wird vereinigt.
// Datensätze sind die Einheiten in Firestore: eintraege/erledigt/ziele per id, tage/monate per Schlüssel, einstellungen/haupt.
(function (root) {
  const inNode = typeof module !== 'undefined' && module.exports;
  const daten = () => (inNode ? require('./daten.js') : root.KU.daten);

  const LISTEN = ['eintraege', 'erledigt', 'ziele', 'stuecke'];
  const KARTEN = ['tage', 'monate'];
  const neuer = (a, b) => ((a && a.geaendert) || 0) >= ((b && b.geaendert) || 0) ? a : b;

  const ohneBereiche = e => !(e.bereiche || []).length;

  // Gläser zählt jedes Gerät für sich; zusammen ergeben sie den Tag. Ohne diese Angabe (ältere Version, alles gelöscht) gilt der neuere Stand
  function wasserZusammen(x, y, spaeter) {
    if (!x || !y || !x.je || !y.je) return spaeter(x, y);
    const je = {};
    for (const g of Object.keys(Object.assign({}, x.je, y.je)).sort()) je[g] = spaeter(x.je[g], y.je[g]);
    const n = Math.max(0, Object.values(je).reduce((s, g) => s + g.n, 0));
    return { an: n > 0, n, am: Math.max(x.am || 0, y.am || 0), je };
  }

  // Nach einem Neuanfang gilt vom anderen Stand nur, was dort erst danach getippt wurde: Batterie, kleine Haken, Gläser
  function nachNeuanfang(neu, alt) {
    const spaeter = (x, y) => !!x && (x.am || 0) > Math.max(neu.neuanfang, (y || {}).am || 0);
    const dazu = {}, kleines = {};
    for (const k of ['batterie', 'festes']) if (spaeter(alt[k], neu[k])) dazu[k] = alt[k];
    for (const [id, x] of Object.entries(alt.kleines || {})) {
      if (!spaeter(x, (neu.kleines || {})[id])) continue;
      // Gläser: die Zahl, die dort zu sehen war, nicht noch einmal die von vorher dazu
      kleines[id] = x.je ? Object.assign({}, x, { je: Object.fromEntries(Object.entries(x.je).map(([g, y]) => [g, Object.assign({}, y, { am: x.am })])) }) : x;
    }
    if (Object.keys(kleines).length) dazu.kleines = Object.assign({}, neu.kleines, kleines);
    if (!Object.keys(dazu).length) return neu;
    return Object.assign({}, neu, dazu, { geaendert: Math.max(neu.geaendert || 0, alt.geaendert || 0) + 1 });
  }

  function tagZusammen(a, b) {
    // Alles neu eingelesen (startdaten.js): was ein Gerät an dem Tag noch von vorher weiß, gilt nicht mehr
    if ((a.neuanfang || 0) !== (b.neuanfang || 0)) return (a.neuanfang || 0) > (b.neuanfang || 0) ? nachNeuanfang(a, b) : nachNeuanfang(b, a);
    const basis = Object.assign({}, neuer(a, b));
    const leer = x => !x.festgelegt || !(x.reihe || []).length;
    if ((a.festgelegt || b.festgelegt) && a.festgelegt !== b.festgelegt) {
      // eine leere Reihe gewinnt nie gegen eine gefüllte; sonst die zuerst festgelegte
      const frueh = leer(a) !== leer(b) ? (leer(a) ? b : a) : !b.festgelegt || (a.festgelegt && a.festgelegt < b.festgelegt) ? a : b;
      basis.reihe = frueh.reihe;
      basis.festgelegt = frueh.festgelegt;
      basis.miniTag = frueh.miniTag;
      if (frueh.vorher) basis.vorher = frueh.vorher; else delete basis.vorher;
    }
    basis.extra = [...new Set([...(basis.extra || []), ...(a.extra || []), ...(b.extra || [])])].filter(id => !(basis.reihe || []).includes(id));
    // Auf einem Gerät doch zurückgeholt: das gilt, wenn es die neuere Fassung ist
    const nicht = [...new Set([...(a.nicht || []), ...(b.nicht || [])])].filter(id => !(basis.geholt || []).includes(id));
    if (nicht.length || basis.nicht) basis.nicht = nicht;
    // Batterie und kleine Haken tragen eine eigene Zeit: ein Gerät, das sie nicht kennt, kann sie nicht überschreiben
    const spaeter = (x, y) => (!x ? y : !y ? x : (x.am || 0) >= (y.am || 0) ? x : y);
    const batterie = spaeter(a.batterie, b.batterie);
    if (batterie) basis.batterie = batterie;
    const festes = spaeter(a.festes, b.festes);
    if (festes) basis.festes = festes;
    const kleines = {};
    for (const id of Object.keys(Object.assign({}, a.kleines, b.kleines)).sort()) {
      const x = (a.kleines || {})[id], y = (b.kleines || {})[id];
      kleines[id] = id === 'wasser' ? wasserZusammen(x, y, spaeter) : spaeter(x, y);
    }
    if (Object.keys(kleines).length) basis.kleines = kleines;
    // Weicht das Ergebnis vom neueren Stand ab, ist es selbst neu: sonst lädt es niemand hoch
    const n = neuer(a, b);
    if (JSON.stringify(Object.assign({}, basis, { geaendert: 0 })) !== JSON.stringify(Object.assign({}, n, { geaendert: 0 }))) {
      basis.geaendert = Math.max(a.geaendert || 0, b.geaendert || 0) + 1;
    }
    return basis;
  }

  // Eigene Reihenfolge und feste Zeiten tragen ihre eigene Zeit, wie Batterie und kleine Haken
  function einstellungenZusammen(a, b) {
    // Nach einem Neuanfang (startdaten.js) kommt vom alten Stand nichts zurück, auch kein Bereich
    if ((a.neuanfang || '') !== (b.neuanfang || '')) return (a.neuanfang || '') > (b.neuanfang || '') ? a : b;
    // Ein Gerät ohne einen einzigen Bereich ist neu: dann gilt das Konto, egal was hier zuletzt angetippt wurde
    const basis = ohneBereiche(a) === ohneBereiche(b) ? neuer(a, b) : ohneBereiche(a) ? b : a;
    const andere = basis === a ? b : a;
    const am = (x, k) => (x[k] || {}).am || 0;
    const dazu = {};
    for (const k of ['tagesordnung', 'festeZeiten', 'kleineHaken', 'krank']) {
      const o = am(a, k) >= am(b, k) ? a : b;
      if (am(o, k) > am(basis, k)) dazu[k] = o[k];
    }
    for (const k of Object.keys(andere)) if (basis[k] === undefined && dazu[k] === undefined && ohneBereiche(andere) && !ohneBereiche(basis)) dazu[k] = andere[k];
    // Bereiche lassen sich nicht löschen: fehlt einer, kennt ihn diese Seite nur noch nicht
    const fehlt = (andere.bereiche || []).filter(x => !(basis.bereiche || []).some(y => y.id === x.id));
    if (fehlt.length) dazu.bereiche = [...(basis.bereiche || []), ...fehlt];
    if (!Object.keys(dazu).length && basis === neuer(a, b)) return basis;
    return Object.assign({}, basis, dazu, { geaendert: Math.max(a.geaendert || 0, b.geaendert || 0) + 1 });
  }

  // Monatsziele beim ersten Anmelden: die aus dem Konto bleiben, die vom neuen Gerät kommen dazu
  function monatDazu(konto, geraet) {
    const neu = (geraet.ziele || []).filter(z => !(konto.ziele || []).some(y => y.id === z.id));
    return Object.assign({}, konto, { ziele: [...(konto.ziele || []), ...neu], geaendert: Math.max(konto.geaendert || 0, geraet.geaendert || 0) + 1 });
  }

  function zusammenfuehren(lokal, fern) {
    const s = daten().kopie(lokal);
    const neuesGeraet = fern.einstellungen && ohneBereiche(lokal.einstellungen) && !ohneBereiche(fern.einstellungen);
    for (const k of LISTEN) {
      const m = new Map((s[k] || []).map(x => [x.id, x]));
      // Vor dem ersten Anmelden eingelesene Startdaten kennen die Bereiche noch nicht: dann gilt, was im Konto steht
      const konto = id => neuesGeraet && k !== 'erledigt' && id.startsWith('start-');
      for (const f of fern[k] || []) m.set(f.id, m.has(f.id) && !konto(f.id) ? neuer(m.get(f.id), f) : f);
      s[k] = [...m.values()];
    }
    for (const k of KARTEN) {
      for (const [schl, f] of Object.entries(fern[k] || {})) {
        const l = s[k][schl];
        s[k][schl] = !l ? f : k === 'tage' ? tagZusammen(l, f) : neuesGeraet ? monatDazu(f, l) : neuer(l, f);
      }
    }
    s.einstellungen = fern.einstellungen ? einstellungenZusammen(s.einstellungen, fern.einstellungen) : s.einstellungen;
    return daten().kopie(s);
  }

  function datensaetze(state) {
    const aus = [];
    for (const k of LISTEN) for (const x of state[k] || []) aus.push({ sammlung: k, id: x.id, geaendert: x.geaendert || 0, daten: x });
    for (const k of KARTEN) for (const [schl, x] of Object.entries(state[k])) aus.push({ sammlung: k, id: schl, geaendert: x.geaendert || 0, daten: x });
    aus.push({ sammlung: 'einstellungen', id: 'haupt', geaendert: state.einstellungen.geaendert || 0, daten: state.einstellungen });
    return aus;
  }

  function ausDatensaetzen(liste) {
    const s = daten().leer();
    s.einstellungen.geaendert = -1; // ohne Wolken-Einstellungen gewinnt das Gerät
    for (const d of liste) {
      if (LISTEN.includes(d.sammlung)) s[d.sammlung].push(d.daten);
      else if (KARTEN.includes(d.sammlung)) s[d.sammlung][d.id] = d.daten;
      else if (d.sammlung === 'einstellungen') s.einstellungen = d.daten;
    }
    return s;
  }

  // Zum Vergleichen zweier Geräte: gleiche Zahl und gleiche letzte Änderung heißt gleicher Stand
  function kennzahl(state) {
    const d = datensaetze(state);
    return { zahl: d.length, letzte: d.reduce((n, x) => Math.max(n, x.geaendert), 0) };
  }

  const SAMMLUNGEN = [...LISTEN, ...KARTEN, 'einstellungen'];
  const api = { kennzahl, SAMMLUNGEN, zusammenfuehren, datensaetze, ausDatensaetzen };
  root.KU = root.KU || {};
  root.KU.abgleich = api;
  if (inNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
