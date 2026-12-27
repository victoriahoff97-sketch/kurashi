// Startdaten aus der Zielfindung (Kurashi-Start.json, git-ignoriert) einspielen.
// Bereiche, Ziele und Einträge tragen einen Schlüssel; zweimal Einspielen ändert, verdoppelt aber nichts.
// Mit nurNeu: true kommt nur dazu, was fehlt: ein inzwischen verschobenes Datum bleibt, auch auf einem zweiten Gerät entsteht nichts doppelt.
// Einträge verweisen per Schlüssel auf Bereich und Ziel, Monatsziele per Schlüssel auf ihren Eintrag.
(function (root) {
  const inNode = typeof module !== 'undefined' && module.exports;
  const daten = () => (inNode ? require('./daten.js') : root.KU.daten);
  const mod = () => (inNode ? require('./stuecke.js') : root.KU.stuecke);
  const monatsziele = () => (inNode ? require('./monatsziele.js') : root.KU.monatsziele);

  const liste = (x, name) => {
    if (x == null) return [];
    if (!Array.isArray(x)) throw new Error('Startdaten: „' + name + '“ ist keine Liste.');
    return x;
  };
  const schl = (x, art) => x.schluessel || art + ':' + x.titel;
  const kennung = k => 'start-' + k.replace(/\//g, '-'); // die Wolke erlaubt keinen Schrägstrich

  function einspielen(state, datei, jetzt) {
    if (!datei || typeof datei !== 'object') throw new Error('Startdaten: Die Datei ist leer oder kein JSON-Objekt.');
    const bereiche = liste(datei.bereiche, 'bereiche');
    const ziele = liste(datei.ziele, 'ziele');
    const eintraege = liste(datei.eintraege, 'eintraege');
    const stuecke = liste(datei.stuecke, 'stuecke');
    const D = daten();
    let s = D.kopie(state);
    const ms = jetzt.getTime();

    const bereichId = {};
    const frisch = !s.einstellungen.bereiche.length;
    for (const b of bereiche) {
      const id = b.schluessel || b.id || D.neueId();
      const da = s.einstellungen.bereiche.find(x => x.id === id);
      if (da && datei.nurNeu) { bereichId[b.schluessel || id] = id; continue; }
      if (da) Object.assign(da, { name: b.name, farbe: b.farbe || da.farbe });
      else s.einstellungen.bereiche.push({ id, name: b.name, farbe: b.farbe || 'cha' });
      bereichId[b.schluessel || id] = id;
    }
    for (const b of s.einstellungen.bereiche) bereichId[b.id] = bereichId[b.id] || b.id;
    if ((frisch || !datei.nurNeu) && datei.reihengroesse && typeof datei.reihengroesse === 'object') {
      for (const [tag, n] of Object.entries(datei.reihengroesse)) if (Number(n) >= 1) s.einstellungen.reihengroesse[tag] = Math.round(Number(n));
    }
    if (bereiche.length || datei.reihengroesse) s.einstellungen.geaendert = ms;

    const zielId = {};
    for (const z of ziele) {
      const k = schl(z, 'ziel');
      const da = s.ziele.find(x => x.schluessel === k);
      if (da && datei.nurNeu) { zielId[k] = da.id; continue; }
      const felder = Object.assign({}, z, { id: da ? da.id : undefined, schluessel: k, bereich: bereichId[z.bereich] || null });
      const r = D.zielSpeichern(s, felder, jetzt);
      s = r.state;
      zielId[k] = r.id;
      if (datei.nurNeu) { zielId[k] = kennung(k); s.ziele.find(x => x.id === r.id).id = zielId[k]; }
    }
    for (const z of s.ziele) if (z.schluessel) zielId[z.schluessel] = zielId[z.schluessel] || z.id;

    const eintragId = {};
    for (const e of eintraege) {
      const k = schl(e, e.art);
      const da = s.eintraege.find(x => x.schluessel === k);
      if (da && datei.nurNeu) { eintragId[k] = da.id; continue; }
      const felder = Object.assign({}, e, { id: da ? da.id : undefined, schluessel: k, bereich: bereichId[e.bereich] || null, zielId: zielId[e.ziel] || null });
      delete felder.ziel;
      const r = D.eintragSpeichern(s, felder, jetzt);
      s = r.state;
      eintragId[k] = r.id;
      if (datei.nurNeu) { eintragId[k] = kennung(k); s.eintraege.find(x => x.id === r.id).id = eintragId[k]; }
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
        if (vorhanden && datei.nurNeu) continue;
        const felder = Object.assign({}, z, { id: vorhanden ? vorhanden.id : undefined, eintragId: eintragId[z.eintrag] || null });
        delete felder.eintrag;
        s = monatsziele().speichern(s, monat, felder, jetzt).state;
      }
      s = monatsziele().geplant(s, monat, jetzt);
    }
    // Workouts, Übungen, Reisen: nur, was es noch nicht gibt; Geändertes und Gelöschtes bleibt, wie es ist
    for (const x of stuecke) {
      const id = 'start-' + schl(x, x.art);
      if ((s.stuecke || []).some(y => y.id === id)) continue;
      const f = Object.assign({}, x, { id });
      delete f.schluessel; delete f.eintrag;
      if (x.workout) f.workout = 'start-' + x.workout;
      const e = x.eintrag && s.eintraege.find(y => y.aktiv && y.schluessel === x.eintrag);
      if (x.art === 'reise') {
        const da = mod().liste(s, 'reise').find(y => (e && y.eintragId === e.id) || y.titel.toLowerCase() === x.titel.toLowerCase());
        if (da) { s = mod().speichern(s, { id: da.id, bild: da.bild || x.bild, bildVon: da.bild ? da.bildVon : x.bildVon, bildOrt: da.bild ? da.bildOrt || null : x.bildOrt || null }, jetzt).state; continue; }
        if (e) f.eintragId = e.id;
      }
      s = mod().speichern(s, f, jetzt).state;
    }
    return s;
  }

  const api = { einspielen };
  root.KU = root.KU || {};
  root.KU.startdaten = api;
  if (inNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
