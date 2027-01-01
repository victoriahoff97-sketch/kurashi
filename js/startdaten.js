// Startdaten aus der Zielfindung (Kurashi-Start.json, git-ignoriert) einspielen.
// Bereiche, Ziele und Einträge tragen einen Schlüssel; zweimal Einspielen ändert, verdoppelt aber nichts.
// Mit nurNeu: true kommt nur dazu, was fehlt: ein inzwischen verschobenes Datum bleibt, auch auf einem zweiten Gerät entsteht nichts doppelt.
// Mit neuanfang: 'JJJJ-MM-TT' ersetzt die Datei alles, was bisher da war, auf allen Geräten, aber nur beim ersten Mal:
// einstellungen.neuanfang merkt sich den letzten, danach ergänzt dieselbe Datei wieder nur Fehlendes.
// orte: {tag: 'buero' | 'zuhause' | 'frei'} gilt nur für kommende Tage, für die noch nichts gewählt ist.
// Einträge verweisen per Schlüssel auf Bereich und Ziel, Monatsziele per Schlüssel auf ihren Eintrag.
(function (root) {
  const inNode = typeof module !== 'undefined' && module.exports;
  const daten = () => (inNode ? require('./daten.js') : root.KU.daten);
  const mod = () => (inNode ? require('./stuecke.js') : root.KU.stuecke);
  const onleihe = () => (inNode ? require('./onleihe.js') : root.KU.onleihe);
  const streaming = () => (inNode ? require('./streaming.js') : root.KU.streaming);
  const monatsziele = () => (inNode ? require('./monatsziele.js') : root.KU.monatsziele);

  const liste = (x, name) => {
    if (x == null) return [];
    if (!Array.isArray(x)) throw new Error('Startdaten: „' + name + '“ ist keine Liste.');
    return x;
  };
  const schl = (x, art) => x.schluessel || art + ':' + x.titel;
  const kennung = k => 'start-' + k.replace(/\//g, '-'); // die Wolke erlaubt keinen Schrägstrich

  const faengtNeuAn = (state, datei) => !!(datei && datei.neuanfang && (state.einstellungen.neuanfang || '') < datei.neuanfang);

  // Alles Bisherige abräumen. Es bleibt als verworfen gekennzeichnet liegen, sonst brächte das andere Gerät es zurück.
  // Was die Datei gleich unter derselben id neu anlegt, muss ganz weg. Bleiben: Homeoffice/Büro, feste Zeiten, der Leseplan.
  function abraeumen(state, datei, ms) {
    const s = daten().kopie(state);
    const wieder = new Set([...(datei.ziele || []).map(z => schl(z, 'ziel')), ...(datei.eintraege || []).map(e => schl(e, e.art)), ...(datei.stuecke || []).map(x => schl(x, x.art))].map(kennung));
    const weg = x => Object.assign(x, { aktiv: false, schluessel: null, verworfen: true, geaendert: ms });
    const fest = /^start-(skincare|keine-suessigkeiten|grundordnung|schritte)$/; // legt fest.js neu an
    s.eintraege = s.eintraege.filter(e => !wieder.has(e.id) && !fest.test(e.id)).map(weg);
    s.ziele = s.ziele.filter(z => !wieder.has(z.id)).map(weg);
    s.stuecke = (s.stuecke || []).filter(x => !wieder.has(x.id)).map(x => (/^lr-/.test(x.id) ? x : Object.assign(x, { geloescht: true, geaendert: ms }, x.art === 'bild' ? { daten: '' } : {})));
    for (const x of s.erledigt) Object.assign(x, { geloescht: true, geaendert: ms });
    for (const [tag, t] of Object.entries(s.tage)) s.tage[tag] = Object.assign({ reihe: [], extra: [], miniTag: false, festgelegt: null, stimmung: null, ort: t.ort || ((t.voll || []).includes('buero') ? 'buero' : null), neuanfang: ms, geaendert: ms }, t.festes ? { festes: t.festes } : {});
    for (const m of Object.keys(s.monate)) s.monate[m] = { thema: null, ziele: [], geaendert: ms };
    Object.assign(s.einstellungen, { neuanfang: datei.neuanfang, winterplan: null, kleinesAus: [], tagesordnung: { am: ms, tag: null, liste: [] }, geaendert: ms });
    if ((datei.bereiche || []).length) s.einstellungen.bereiche = []; // auch die Bereiche gelten nur noch aus der Datei
    delete s.einstellungen.kleineHaken;
    s.einstellungen.kleineHaken = { am: ms, liste: (inNode ? require('./kleines.js') : root.KU.kleines).alle(s) };
    return s;
  }

  function einspielen(state, datei, jetzt) {
    if (!faengtNeuAn(state, datei)) return einlesen(state, datei, jetzt);
    // Neuer als alles, was irgendein Gerät kennt, auch wenn die Uhr hier nachgeht
    const letzte = (inNode ? require('./abgleich.js') : root.KU.abgleich).kennzahl(state).letzte, ms = Math.max(jetzt.getTime(), letzte + 1);
    const heute = (inNode ? require('./zeit.js') : root.KU.zeit).tagUndStunde(jetzt).tag;
    const fest = inNode ? require('./fest.js') : root.KU.fest, reihe = inNode ? require('./reihe.js') : root.KU.reihe;
    let s = einlesen(abraeumen(state, datei, ms), Object.assign({}, datei, { nurNeu: true }), jetzt);
    if (datei.reihengroesse) Object.assign(s.einstellungen.reihengroesse, datei.reihengroesse);
    s = fest.pflegen(s, jetzt);
    for (const l of [s.eintraege, s.ziele, s.stuecke]) for (const x of l) if (x.id.startsWith('start-')) x.geaendert = ms;
    for (const m of Object.values(s.monate)) m.geaendert = ms;
    s.einstellungen.geaendert = ms;
    s = reihe.festschreiben(s, heute, jetzt);
    Object.assign(s.tage[heute], { neuanfang: ms, geaendert: ms });
    return s;
  }

  // Eine neuere Fassung der Liste am Projekt: Haken und Eigenes bleiben, Weggenommenes kommt nicht wieder.
  // listeAlt: die ids der früheren Fassung, daran erkennt man, was jemand selbst herausgenommen hat
  function listeErneuern(da, x) {
    const alt = new Set(x.listeAlt || []), hier = new Map(da.map(p => [p.id, p])), neu = new Set(x.liste.map(p => p.id));
    return [...x.liste.filter(p => hier.has(p.id) || !alt.has(p.id)).map(p => Object.assign({}, p, { da: !!(hier.get(p.id) || p).da })),
      ...da.filter(p => !neu.has(p.id) && (p.da || !alt.has(p.id)))];
  }

  function einlesen(state, datei, jetzt) {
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
      const kreis = typeof b.alltag === 'boolean' ? { alltag: b.alltag } : {}; // false: ohne eigene Zeile in der Monatsübersicht
      if (da) Object.assign(da, { name: b.name, farbe: b.farbe || da.farbe }, kreis);
      else s.einstellungen.bereiche.push(Object.assign({ id, name: b.name, farbe: b.farbe || 'cha' }, kreis));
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
    const art = inNode ? require('./tagesart.js') : root.KU.tagesart, heute = (inNode ? require('./zeit.js') : root.KU.zeit).tagUndStunde(jetzt).tag;
    for (const [tag, ort] of Object.entries(datei.orte || {})) {
      if (!['buero', 'zuhause', 'frei'].includes(ort) || !/^\d{4}-\d{2}-\d{2}$/.test(tag)) throw new Error('Startdaten: „orte“ kennt ' + tag + ' ' + ort + ' nicht.');
      const t = s.tage[tag] || {};
      if (tag >= heute && !t.ort && !(t.voll || []).length) s = art.ortSetzen(s, tag, ort, jetzt);
    }

    // Workouts, Übungen, Reisen: nur, was es noch nicht gibt; Geändertes und Gelöschtes bleibt, wie es ist
    for (const x of stuecke) {
      const id = 'start-' + schl(x, x.art);
      const schonDa = (s.stuecke || []).find(y => y.id === id);
      if (schonDa && !schonDa.geloescht && x.liste && (x.listeFassung || 1) > (schonDa.listeFassung || 1)) s = mod().speichern(s, { id, liste: listeErneuern(schonDa.liste || [], x), listeFassung: x.listeFassung, farben: x.farben || null, notiz: schonDa.notiz === x.notizAlt ? x.notiz : schonDa.notiz }, jetzt).state;
      const buch = x.art === 'buch' && x.onleiheStand && onleihe().finde(s, x);
      if (buch && onleihe().neuer(buch, x)) s = mod().speichern(s, Object.assign({ id: buch.id }, onleihe().angaben(x)), jetzt).state;
      if (schonDa && !schonDa.geloescht && x.art === 'film' && streaming().neuer(schonDa, x)) s = mod().speichern(s, Object.assign({ id }, streaming().angaben(x)), jetzt).state;
      if (schonDa && !schonDa.geloescht && x.art === 'erlebnis' && x.viertel && !schonDa.viertel) s = mod().speichern(s, Object.assign({ id, viertel: x.viertel }, x.adresse && !schonDa.adresse ? { adresse: x.adresse } : {}), jetzt).state;
      if (schonDa || x.nurWennDa) continue;
      const f = Object.assign({}, x, { id });
      delete f.schluessel; delete f.eintrag; delete f.listeAlt; delete f.notizAlt;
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

  const api = { einspielen, faengtNeuAn };
  root.KU = root.KU || {};
  root.KU.startdaten = api;
  if (inNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
