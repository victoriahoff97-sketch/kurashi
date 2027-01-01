// Monatsziele: „2 Bücher“, „an 20 Tagen Lernschlange leer“, „50 km“. Arten:
// haken (einmal abhaken), tage (Tage mit Erledigung eines Eintrags), menge (Summe der Mengen eines Eintrags),
// zahl (selbst gezählt, gezaehlt: {Tag: Anzahl}).
(function (root) {
  const inNode = typeof module !== 'undefined' && module.exports;
  const daten = () => (inNode ? require('./daten.js') : root.KU.daten);

  // Vor dem Neustart abgehakt (ausprobiert) gilt als offen, außer das Ziel gehört selbst zu einem Monat davor
  const abgehakt = (state, z, monat) => !!z.erledigtAm && (daten().zaehltAm(state, z.erledigtAm) || monat < (state.einstellungen.neustart || '').slice(0, 7));

  const monatHolen = (s, monat) => s.monate[monat] || (s.monate[monat] = { thema: null, ziele: [], geaendert: 0 }); // thema: frühere Monatsthemen, bleibt für ältere Fassungen stehen

  function speichern(state, monat, felder, jetzt) {
    if (!felder.titel || !String(felder.titel).trim()) throw new Error('titel');
    const s = daten().kopie(state);
    const m = monatHolen(s, monat);
    const alt = felder.id ? m.ziele.find(z => z.id === felder.id) : null;
    const neu = Object.assign({}, alt || { art: 'haken', eintragId: null, ziel: 1, einheit: '', erledigtAm: null }, felder);
    neu.titel = String(neu.titel).trim();
    if (alt) Object.assign(alt, neu);
    else { neu.id = daten().neueId(); m.ziele.push(neu); }
    m.geaendert = jetzt.getTime();
    return { state: s, id: alt ? alt.id : neu.id };
  }

  function loeschen(state, monat, id, jetzt) {
    const s = daten().kopie(state);
    const m = monatHolen(s, monat);
    m.ziele = m.ziele.filter(z => z.id !== id);
    m.geaendert = jetzt.getTime();
    return s;
  }

  function abhaken(state, monat, id, tag, jetzt) {
    const s = daten().kopie(state);
    const m = monatHolen(s, monat);
    const z = m.ziele.find(x => x.id === id);
    if (z && z.art === 'haken') { z.erledigtAm = abgehakt(s, z, monat) ? null : tag; m.geaendert = jetzt.getTime(); }
    return s;
  }

  const summe = z => Object.values(z.gezaehlt || {}).reduce((n, x) => n + x, 0);
  // n dazu; negativ nimmt vom jüngsten Tag an zurück, nie unter null
  function zaehlen(state, monat, id, n, tag, jetzt) {
    const s = daten().kopie(state);
    const m = monatHolen(s, monat);
    const z = m.ziele.find(x => x.id === id);
    if (!z || z.art !== 'zahl' || !n) return s;
    const g = z.gezaehlt = Object.assign({}, z.gezaehlt);
    if (n > 0) g[tag] = (g[tag] || 0) + n;
    else {
      let weg = -n;
      for (const t of Object.keys(g).sort().reverse()) { const k = Math.min(weg, g[t]); weg -= k; g[t] -= k; if (!g[t]) delete g[t]; }
    }
    m.geaendert = jetzt.getTime();
    return s;
  }

  function stand(state, monat, z) {
    if (z.art === 'zahl') {
      const wert = summe(z), ziel = z.ziel || 1;
      return { wert, ziel, anteil: Math.min(1, wert / ziel), text: (wert + '/' + ziel + ' ' + (z.einheit || '')).trim(), fertig: wert >= ziel };
    }
    if (z.art === 'haken') {
      const wert = abgehakt(state, z, monat) ? 1 : 0;
      return { wert, ziel: 1, anteil: wert, text: wert ? 'geschafft' : 'offen', fertig: !!wert };
    }
    const er = daten().gezaehlt(state).filter(e => e.eintragId === z.eintragId && e.tag.slice(0, 7) === monat);
    const wert = z.art === 'tage' ? new Set(er.map(e => e.tag)).size : Math.round(er.reduce((n, e) => n + (Number(e.menge) || 0), 0) * 10) / 10;
    const ziel = z.ziel || 1;
    return { wert, ziel, anteil: Math.min(1, wert / ziel), text: (wert + '/' + ziel + ' ' + (z.einheit || '')).trim(), fertig: wert >= ziel };
  }

  const liste = (state, monat) => (state.monate[monat] && state.monate[monat].ziele) || [];

  // Eine Woche vor Monatsbeginn: welcher Monat geplant werden will (null = keiner)
  function planen(state, tag) {
    const [j, mo, t] = tag.split('-').map(Number);
    const letzter = new Date(j, mo, 0).getDate();
    if (t < letzter - 6) return null;
    const naechster = mo === 12 ? (j + 1) + '-01' : j + '-' + String(mo + 1).padStart(2, '0');
    return state.monate[naechster] && state.monate[naechster].geplant ? null : naechster;
  }

  function geplant(state, monat, jetzt) {
    const s = daten().kopie(state);
    const m = monatHolen(s, monat);
    m.geplant = true;
    m.geaendert = jetzt.getTime();
    return s;
  }

  const api = { speichern, loeschen, abhaken, zaehlen, stand, liste, planen, geplant };
  root.KU = root.KU || {};
  root.KU.monatsziele = api;
  if (inNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
