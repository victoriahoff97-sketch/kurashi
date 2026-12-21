// Zusammenführen zweier Stände (Gerät und Wolke). Je Datensatz gewinnt das neuere „geaendert“.
// Ausnahme Tage: die Reihe kommt vom Gerät, das sie zuerst festgelegt hat; extra wird vereinigt.
// Datensätze sind die Einheiten in Firestore: eintraege/erledigt/ziele per id, tage/monate per Schlüssel, einstellungen/haupt.
(function (root) {
  const inNode = typeof module !== 'undefined' && module.exports;
  const daten = () => (inNode ? require('./daten.js') : root.KU.daten);

  const LISTEN = ['eintraege', 'erledigt', 'ziele'];
  const KARTEN = ['tage', 'monate'];
  const neuer = (a, b) => ((a && a.geaendert) || 0) >= ((b && b.geaendert) || 0) ? a : b;

  function tagZusammen(a, b) {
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
    const nicht = [...new Set([...(a.nicht || []), ...(b.nicht || [])])];
    if (nicht.length) basis.nicht = nicht;
    // Weicht das Ergebnis vom neueren Stand ab, ist es selbst neu: sonst lädt es niemand hoch
    const n = neuer(a, b);
    if (JSON.stringify(Object.assign({}, basis, { geaendert: 0 })) !== JSON.stringify(Object.assign({}, n, { geaendert: 0 }))) {
      basis.geaendert = Math.max(a.geaendert || 0, b.geaendert || 0) + 1;
    }
    return basis;
  }

  function zusammenfuehren(lokal, fern) {
    const s = daten().kopie(lokal);
    for (const k of LISTEN) {
      const m = new Map(s[k].map(x => [x.id, x]));
      for (const f of fern[k] || []) m.set(f.id, m.has(f.id) ? neuer(m.get(f.id), f) : f);
      s[k] = [...m.values()];
    }
    for (const k of KARTEN) {
      for (const [schl, f] of Object.entries(fern[k] || {})) {
        const l = s[k][schl];
        s[k][schl] = !l ? f : k === 'tage' ? tagZusammen(l, f) : neuer(l, f);
      }
    }
    s.einstellungen = neuer(s.einstellungen, fern.einstellungen);
    return daten().kopie(s);
  }

  function datensaetze(state) {
    const aus = [];
    for (const k of LISTEN) for (const x of state[k]) aus.push({ sammlung: k, id: x.id, geaendert: x.geaendert || 0, daten: x });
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

  const SAMMLUNGEN = [...LISTEN, ...KARTEN, 'einstellungen'];
  const api = { SAMMLUNGEN, zusammenfuehren, datensaetze, ausDatensaetzen };
  root.KU = root.KU || {};
  root.KU.abgleich = api;
  if (inNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
