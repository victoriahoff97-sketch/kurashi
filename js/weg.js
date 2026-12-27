// Weg zum Ziel: vorbereiten (kleine einmalige Schritte), klein anfangen (gut zwei Wochen), normal weitermachen.
// Der Weg hängt an der Gewohnheit, seine Schritte sind normale Aufgaben mit wegVon (so geht er ohne Umbau durch die Wolke).
// eintrag.weg = {art, start, platz, tage: [0–6], wenn, dann, von: {stufe, seit} | null (selbst gesprungen)}
// Schritt: eintrag.wegVon = Id der Gewohnheit, eintrag.wegPlatz = Reihenfolge. Schritte haben kein zielId:
// sie füllen den Kreis des Bereichs, aber „100 Mal Training“ steigt nur durch echtes Training.
(function (root) {
  const inNode = typeof module !== 'undefined' && module.exports;
  const mod = n => (inNode ? require('./' + n + '.js') : root.KU[n]);

  const ARTEN = {
    training: { name: 'Training', tage: [1, 3, 5], platz: 'nach der Mittagspause', mini: '1 Übung', wenn: 'ich zu müde bin', dann: 'ich nur die erste Übung',
      schritte: ['Übungen aufschreiben', 'Matte sichtbar hinlegen', 'Hörbuch aussuchen, das nur beim Training läuft'] },
    runterkommen: { name: 'Runterkommen am Abend', tage: [0, 1, 2, 3, 4, 5, 6], platz: 'nach dem Zähneputzen', mini: '3 Atemzüge', wenn: 'es spät geworden ist', dann: 'ich nur drei Atemzüge',
      schritte: [{ titel: 'Atemübung einmal ausprobieren', atmen: true }, 'Einen ruhigen Platz dafür aussuchen'] },
  };
  const STUFEN = [['vorbereiten', 'Vorbereiten'], ['klein', 'Klein anfangen'], ['normal', 'Normal weitermachen']];
  const KLEIN_TAGE = 14;
  const KLEIN_MALE = 4;

  const finde = (state, id) => state.eintraege.find(e => e.id === id);
  const laufende = state => state.eintraege.filter(e => e.aktiv && e.weg);
  const tagVon = jetzt => mod('zeit').tagUndStunde(jetzt).tag;
  const speichern = (state, felder, jetzt) => mod('daten').eintragSpeichern(state, felder, jetzt);

  // Die Gewohnheit, an die der Weg kommt, falls es sie schon gibt
  function vorhanden(state, art) {
    const g = state.eintraege.filter(e => e.aktiv && e.art === 'gewohnheit' && !e.gruppe && (!e.turnus || (e.turnus.art === 'wochentage' && mod('sport').istSport(e))));
    return art === 'training' ? g.find(e => e.schluessel === 'training') || g.find(e => /training/i.test(e.titel)) || null : g.find(e => e.atmen) || null;
  }

  function vorschlag(state, art) {
    const v = ARTEN[art];
    const e = vorhanden(state, art);
    const w = (e && e.weg) || {};
    return { id: e ? e.id : null, titel: e ? e.titel : v.name, platz: w.platz || v.platz, tage: (w.tage || (e && e.turnus && e.turnus.tage) || v.tage).slice(), mini: (e && e.mini) || v.mini, wenn: w.wenn || v.wenn, dann: w.dann || v.dann, schritte: v.schritte.slice() };
  }

  const schrittTitel = x => String((x && x.titel) || (typeof x === 'string' ? x : '')).trim();

  // Schritte angleichen: mit id umbenennen, ohne id anlegen, Fehlendes entfernen
  function schritteSetzen(state, id, liste, jetzt) {
    const g = finde(state, id);
    let s = state;
    const bleiben = new Set(liste.map(x => x && x.id).filter(Boolean));
    for (const { eintrag } of schritte(s, id)) if (!bleiben.has(eintrag.id)) s = mod('daten').eintragAus(s, eintrag.id, jetzt);
    liste.filter(schrittTitel).forEach((x, i) => {
      const felder = { art: 'aufgabe', pflicht: false, titel: schrittTitel(x), bereich: g.bereich, wegVon: id, wegPlatz: i };
      if (x.id) felder.id = x.id;
      if (x.atmen) felder.atmen = true;
      s = speichern(s, felder, jetzt).state;
    });
    return s;
  }

  const grund = f => ({ proWoche: f.tage.length, alleTage: null, turnus: null, mini: String(f.mini || '').trim() });
  const wegFelder = f => ({ platz: String(f.platz || '').trim(), tage: f.tage.slice(), wenn: String(f.wenn || '').trim(), dann: String(f.dann || '').trim() });

  function anlegen(state, art, f, jetzt) {
    const felder = Object.assign(grund(f), { weg: Object.assign({ art, start: tagVon(jetzt), von: null }, wegFelder(f)) });
    if (f.id) felder.id = f.id;
    else {
      const gesund = state.einstellungen.bereiche.find(b => /gesund|fitness|sport/i.test(b.name));
      Object.assign(felder, { art: 'gewohnheit', titel: f.titel || ARTEN[art].name, bereich: gesund ? gesund.id : null, imTracker: false });
    }
    if (art === 'runterkommen') Object.assign(felder, { atmen: true, tageszeit: 'abend', kurz: 'Runterkommen' });
    const r = speichern(state, felder, jetzt);
    return { state: schritteSetzen(r.state, r.id, f.schritte || [], jetzt), id: r.id };
  }

  function anpassen(state, id, f, jetzt) {
    const s = speichern(state, Object.assign({ id, weg: Object.assign({}, finde(state, id).weg, wegFelder(f)) }, grund(f)), jetzt).state;
    return f.schritte ? schritteSetzen(s, id, f.schritte, jetzt) : s;
  }

  // Der Weg endet, die Gewohnheit bleibt; geschaffte Schritte bleiben als geschafft stehen
  function beenden(state, id, jetzt) {
    const e = finde(state, id);
    let s = speichern(state, { id, weg: null }, jetzt).state;
    if (mod('sport').istSport(e) && e.weg.tage.length < 7) s = mod('sport').tageSetzen(s, id, e.weg.tage, jetzt); // die Tage gelten weiter
    for (const { eintrag, fertig } of schritte(s, id)) if (!fertig) s = mod('daten').eintragAus(s, eintrag.id, jetzt);
    return ablehnen(s, finde(state, id).weg.art, jetzt); // nicht gleich wieder anbieten
  }

  const schritte = (state, id) => state.eintraege.filter(e => e.aktiv && e.wegVon === id).sort((a, b) => (a.wegPlatz || 0) - (b.wegPlatz || 0))
    .map(eintrag => ({ eintrag, fertig: mod('rhythmus').letzte(state, eintrag.id) }));

  const maleSeit = (state, id, von, bis) => mod('daten').erledigungen(state).filter(x => x.eintragId === id && x.tag >= von && x.tag <= bis).length;

  // {stufe, seit}: ergibt sich aus dem, was geschafft ist, nur Springen wird gemerkt
  function lage(state, id, tag) {
    const w = finde(state, id).weg;
    let seit = w.start;
    if (w.von) {
      if (w.von.stufe === 'normal') return { stufe: 'normal', seit: w.von.seit };
      seit = w.von.seit;
    } else {
      const alle = schritte(state, id);
      if (alle.some(x => !x.fertig)) return { stufe: 'vorbereiten', seit };
      const zuletzt = alle.reduce((m, x) => (x.fertig > m ? x.fertig : m), '');
      if (zuletzt) seit = mod('zeit').plusTage(zuletzt, 1);
    }
    const genug = mod('zeit').abstand(seit, tag) >= KLEIN_TAGE && maleSeit(state, id, seit, tag) >= KLEIN_MALE;
    return { stufe: genug ? 'normal' : 'klein', seit };
  }
  const stufe = (state, id, tag) => lage(state, id, tag).stufe;

  function springen(state, id, neu, jetzt) {
    const w = Object.assign({}, finde(state, id).weg, { von: neu === 'vorbereiten' ? null : { stufe: neu, seit: tagVon(jetzt) } });
    return speichern(state, { id, weg: w }, jetzt).state;
  }

  // Dran an den festen Tagen; war gestern einer davon und nichts, steht es heute noch da, danach nicht mehr.
  function dran(state, e, tag, seit) {
    if (tag < seit) return false;
    const z = mod('zeit');
    const montag = z.montag(tag);
    const imWochentag = t => e.weg.tage.includes(z.wochentag(t));
    if (maleSeit(state, e.id, montag, tag) >= e.weg.tage.length) return false;
    if (imWochentag(tag)) return true;
    const ab = [seit, e.weg.tageAb || ''].sort().pop(), gestern = z.plusTage(tag, -1);
    if (!imWochentag(gestern) || gestern < ab || mod('rhythmus').heuteErledigt(state, e.id, gestern)) return false;
    if (gestern < montag) return true;
    const von = [ab, montag].sort().pop(); // neue Tage fordern die Woche davor nicht nach
    const geplant = z.wochenTage(tag).filter(t => t >= von && t < tag && imWochentag(t)).length;
    return geplant > maleSeit(state, e.id, montag, tag);
  }

  // Was heute von den Wegen auf der Heute-Seite steht; auchFertige: samt dem, was heute schon geschafft ist
  function heute(state, tag, auchFertige) {
    const nicht = new Set((state.tage[tag] || {}).nicht || []);
    const aus = [];
    for (const e of laufende(state)) {
      const l = lage(state, e.id, tag);
      const alle = schritte(state, e.id);
      const heuteFertig = alle.filter(x => x.fertig === tag).map(x => x.eintrag);
      if (heuteFertig.length) { if (auchFertige) aus.push(...heuteFertig); continue; }
      const x = l.stufe === 'vorbereiten' ? alle.find(y => !y.fertig).eintrag : e;
      if (nicht.has(x.id)) continue;
      if (x === e && mod('rhythmus').heuteErledigt(state, e.id, tag)) { if (auchFertige) aus.push(e); continue; }
      if (x !== e || dran(state, e, tag, l.seit)) aus.push(x);
    }
    return aus;
  }

  // Kleine Zeile unter der Karte
  function text(state, e, tag) {
    if (e.wegVon) {
      const alle = schritte(state, e.wegVon);
      return 'Vorbereiten · ' + (alle.findIndex(x => x.eintrag.id === e.id) + 1) + ' von ' + alle.length;
    }
    if (!e.weg) return null;
    return [stufe(state, e.id, tag) === 'klein' ? 'Klein anfangen' : null, e.weg.platz].filter(Boolean).join(' · ') || null;
  }
  const wennDann = e => (e.weg && e.weg.wenn && e.weg.dann ? 'Wenn ' + e.weg.wenn + ', mache ' + e.weg.dann + '.' : null);

  // Im Januar werden nur diese zwei Dinge neu eingeübt, eins nach dem anderen angeboten,
  // das nächste frühestens am Tag danach
  function anbieten(state, tag) {
    const nein = state.einstellungen.wegNein || [];
    if (!state.eintraege.length || laufende(state).some(e => e.weg.start === tag)) return null;
    return Object.keys(ARTEN).find(art => !nein.includes(art) && !laufende(state).some(e => e.weg.art === art) && (art !== 'training' || vorhanden(state, art))) || null;
  }
  function ablehnen(state, art, jetzt) {
    const s = mod('daten').kopie(state);
    s.einstellungen.wegNein = [...new Set([...(s.einstellungen.wegNein || []), art])];
    s.einstellungen.geaendert = jetzt.getTime();
    return s;
  }

  const api = { ARTEN, STUFEN, laufende, vorhanden, vorschlag, anlegen, anpassen, beenden, schritte, lage, stufe, springen, heute, text, wennDann, anbieten, ablehnen };
  root.KU = root.KU || {};
  root.KU.weg = api;
  if (inNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
