// Startdaten aus der Zielfindung (Kurashi-Start.json, git-ignoriert) einspielen.
// Bereiche, Ziele und Einträge tragen einen Schlüssel; zweimal Einspielen ändert, verdoppelt aber nichts.
// Einträge verweisen per Schlüssel auf Bereich und Ziel, Monatsziele per Schlüssel auf ihren Eintrag.
(function (root) {
  const inNode = typeof module !== 'undefined' && module.exports;
  const daten = () => (inNode ? require('./daten.js') : root.KU.daten);
  const monatsziele = () => (inNode ? require('./monatsziele.js') : root.KU.monatsziele);

  const liste = (x, name) => {
    if (x == null) return [];
    if (!Array.isArray(x)) throw new Error('Startdaten: „' + name + '“ ist keine Liste.');
    return x;
  };
  const schl = (x, art) => x.schluessel || art + ':' + x.titel;

  function einspielen(state, datei, jetzt) {
    if (!datei || typeof datei !== 'object') throw new Error('Startdaten: Die Datei ist leer oder kein JSON-Objekt.');
    const bereiche = liste(datei.bereiche, 'bereiche');
    const ziele = liste(datei.ziele, 'ziele');
    const eintraege = liste(datei.eintraege, 'eintraege');
    const D = daten();
    let s = D.kopie(state);
    const ms = jetzt.getTime();

    const bereichId = {};
    for (const b of bereiche) {
      const id = b.schluessel || b.id || D.neueId();
      const da = s.einstellungen.bereiche.find(x => x.id === id);
      if (da) Object.assign(da, { name: b.name, farbe: b.farbe || da.farbe });
      else s.einstellungen.bereiche.push({ id, name: b.name, farbe: b.farbe || 'cha' });
      bereichId[b.schluessel || id] = id;
    }
    for (const b of s.einstellungen.bereiche) bereichId[b.id] = bereichId[b.id] || b.id;
    if (datei.reihengroesse && typeof datei.reihengroesse === 'object') {
      for (const [tag, n] of Object.entries(datei.reihengroesse)) if (Number(n) >= 1) s.einstellungen.reihengroesse[tag] = Math.round(Number(n));
    }
    if (bereiche.length || datei.reihengroesse) s.einstellungen.geaendert = ms;

    const zielId = {};
    for (const z of ziele) {
      const k = schl(z, 'ziel');
      const da = s.ziele.find(x => x.schluessel === k);
      const felder = Object.assign({}, z, { id: da ? da.id : undefined, schluessel: k, bereich: bereichId[z.bereich] || null });
      const r = D.zielSpeichern(s, felder, jetzt);
      s = r.state;
      zielId[k] = r.id;
    }
    for (const z of s.ziele) if (z.schluessel) zielId[z.schluessel] = zielId[z.schluessel] || z.id;

    const eintragId = {};
    for (const e of eintraege) {
      const k = schl(e, e.art);
      const da = s.eintraege.find(x => x.schluessel === k);
      const felder = Object.assign({}, e, { id: da ? da.id : undefined, schluessel: k, bereich: bereichId[e.bereich] || null, zielId: zielId[e.ziel] || null });
      delete felder.ziel;
      const r = D.eintragSpeichern(s, felder, jetzt);
      s = r.state;
      eintragId[k] = r.id;
    }

    // Unterpunkte erst jetzt verknüpfen: die Sammelkarte darf auch später in der Datei stehen
    for (const e of eintraege) {
      if (!e.gruppe) continue;
      const x = s.eintraege.find(y => y.id === eintragId[schl(e, e.art)]);
      if (x) x.gruppe = eintragId[e.gruppe] || null;
    }

    for (const [monat, mz] of Object.entries(datei.monatsziele || {})) {
      for (const z of liste(mz, 'monatsziele ' + monat)) {
        const vorhanden = monatsziele().liste(s, monat).find(x => x.titel === z.titel);
        const felder = Object.assign({}, z, { id: vorhanden ? vorhanden.id : undefined, eintragId: eintragId[z.eintrag] || null });
        delete felder.eintrag;
        s = monatsziele().speichern(s, monat, felder, jetzt).state;
      }
      s = monatsziele().geplant(s, monat, jetzt);
    }
    return s;
  }

  const api = { einspielen };
  root.KU = root.KU || {};
  root.KU.startdaten = api;
  if (inNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
