// Fest hinterlegt, weil so gewünscht: läuft auf jedem Gerät von selbst, jede Sache nur einmal. Wer sie danach ändert oder
// entfernt, behält recht. Überall kommt dasselbe heraus, darum steht hier nie die Uhrzeit des Geräts.
// - Sport an festen Tagen (sport.js)
// - Die Hautpflege am Abend heißt „Skincare“; einen eigenen kleinen Haken „Abendroutine“ gibt es nicht mehr (kleines.js)
// - Jeden Tag ein bisschen Grundordnung, falls es sie noch nicht gibt
// - Reisen gehören zu ihrem Schritt im Jahresziel; ohne das stünden sie doppelt da
// - Menschen heißen einheitlich „Mit … verabreden“ (treffen.js)
// - „15 Tagebuchsätze“ als Monatsziel wird Satz für Satz gezählt (monatsziele.js)
// - Titelbilder der Reisen: passendere statt der mitgelieferten; selbst ausgesuchte bleiben
// - Ab 2027 jeden Tag „Keine Süßigkeiten“, dazu jeden Tag „10.000 Schritte“. Beides weiß man erst am Abend: es steht nicht
//   in der Liste für heute, der Tagesabschluss fragt danach. Ja ist der gewöhnliche Haken, Nein steht in tage[tag].kleines['nein:' + id]
(function (root) {
  const inNode = typeof module !== 'undefined' && module.exports;
  const mod = n => (inNode ? require('./' + n + '.js') : root.KU[n]);

  const SUESSES = 'start-keine-suessigkeiten', SKINCARE = 'start-skincare';
  const ANGELEGT = Date.UTC(2026, 11, 27);

  const gewohnheit = f => Object.assign({ art: 'gewohnheit', zielId: null, proWoche: 7, alleTage: null, termin: null, frosch: false, ersterSchritt: '', mini: '', menge: '', link: null, imTracker: true, aktiv: true, pflicht: false,
    tageszeit: 'abend', erstellt: '2026-12-27', geaendert: ANGELEGT }, f);
  const bereich = (state, muster) => (state.einstellungen.bereiche.find(x => muster.test(x.name)) || {}).id || null;

  // Dieselbe Sache hieß Abendroutine, Hautpflege oder beides: eine bleibt und heißt Skincare. Fehlt sie ganz, kommt sie dazu.
  const PFLEGE = /^\s*(abendroutine|hautpflege|skincare)\b/i;
  function skincare(state) {
    const alle = state.eintraege.filter(e => !e.verworfen && e.art === 'gewohnheit' && !e.gruppe && !e.verabredung && (e.festAbend || PFLEGE.test(e.titel)));
    if (!alle.length) {
      if (!state.einstellungen.bereiche.length) return state;
      const s = mod('daten').kopie(state);
      s.eintraege.push(gewohnheit({ id: SKINCARE, titel: 'Skincare', bereich: bereich(state, /pflege|beauty/i), festAbend: true, imTracker: false }));
      return s;
    }
    // Eigenes geht vor dem hier Angelegten, sonst das Ältere
    const an = alle.filter(e => e.aktiv).sort((x, y) => (x.id === SKINCARE) - (y.id === SKINCARE) || (x.erstellt < y.erstellt ? -1 : x.erstellt > y.erstellt ? 1 : x.id < y.id ? -1 : 1));
    const bleibt = an[0], zuviel = an.slice(1);
    if (!bleibt || (bleibt.festAbend && !zuviel.length)) return state;
    const s = mod('daten').kopie(state), setzen = (e, f) => Object.assign(s.eintraege.find(x => x.id === e.id), f, { geaendert: (e.geaendert || 0) + 1 });
    if (!bleibt.festAbend) setzen(bleibt, { titel: 'Skincare', kurz: null, tageszeit: 'abend', pflicht: false, imTracker: true, festAbend: true });
    for (const e of zuviel) setzen(e, { aktiv: false });
    return s;
  }

  // Erst mit Bereichen: ein leeres, noch nicht angemeldetes Gerät legt nichts an
  function suessesAnlegen(state) {
    if (!state.einstellungen.bereiche.length || state.eintraege.some(e => e.id === SUESSES || (e.aktiv && /keine süßigkeiten/i.test(e.titel)))) return state;
    const s = mod('daten').kopie(state);
    s.eintraege.push(gewohnheit({ id: SUESSES, titel: 'Keine Süßigkeiten', bereich: bereich(state, /süß|schoko/i) || bereich(state, /gesund|sport/i), ab: '2027-01-01' }));
    return s;
  }

  const SCHRITTE = 'start-schritte';
  function schritteAnlegen(state) {
    if (!state.einstellungen.bereiche.length || state.eintraege.some(e => e.id === SCHRITTE || (e.aktiv && e.art === 'gewohnheit' && /10[.\s]?000\s*schritte/i.test(e.titel)))) return state;
    const s = mod('daten').kopie(state);
    s.eintraege.push(gewohnheit({ id: SCHRITTE, titel: '10.000 Schritte', bereich: bereich(state, /gesund|sport|körper/i), erstellt: '2026-12-30', geaendert: Date.UTC(2026, 11, 30) }));
    return s;
  }

  // Wer sie entfernt hat, behält recht; kommt aus dem Konto eine eigene dazu, geht die vor
  const ORDNUNG = 'start-grundordnung', IST_ORDNUNG = /^\s*grundordnung\b/i;
  function grundordnung(state) {
    const alle = state.eintraege.filter(e => !e.verworfen && e.art === 'gewohnheit' && IST_ORDNUNG.test(e.titel)), hier = alle.find(e => e.id === ORDNUNG && e.aktiv);
    const doppelt = hier && alle.some(e => e.id !== ORDNUNG && e.aktiv);
    if (alle.length ? !doppelt : !state.einstellungen.bereiche.length) return state;
    const s = mod('daten').kopie(state);
    if (doppelt) Object.assign(s.eintraege.find(e => e.id === ORDNUNG), { aktiv: false, geaendert: (hier.geaendert || 0) + 1 });
    else s.eintraege.push(gewohnheit({ id: ORDNUNG, titel: 'Grundordnung · 10 Min', kurz: 'Grundordnung', mini: '5 Min: alles Herumliegende in einen Korb', bereich: bereich(state, /haushalt/i), tageszeit: 'tag', imTracker: false }));
    return s;
  }

  // London ist der Kurztrip mit Denise. Eine noch leere zweite Reise zum selben Ziel verschwindet
  const ZIEL = { london: 'reise:Kurztrip mit Denise' };
  const unberuehrt = r => !r.von && !r.notiz && !r.budget && !r.gemacht && !r.eigenes && !(r.ausgaben || []).length && !Object.values(r.listen || {}).some(l => l.length) && !Object.values(r.plan || {}).some(l => l.length);
  function reisenVerbinden(state) {
    let s = state;
    const setzen = (id, f) => { if (s === state) s = mod('daten').kopie(state); const x = s.stuecke.find(y => y.id === id); Object.assign(x, f, { geaendert: (x.geaendert || 0) + 1 }); };
    const reisen = mod('stuecke').liste(state, 'reise');
    for (const r of reisen.filter(x => !x.eintragId)) {
      const k = ZIEL[r.titel.toLowerCase()] || 'reise:' + r.titel, e = state.eintraege.find(x => x.aktiv && x.schluessel === k);
      if (!e) continue;
      const andere = reisen.find(x => x.id !== r.id && x.eintragId === e.id);
      if (andere && !unberuehrt(andere)) { if (unberuehrt(r) && !andere.bild && r.bild) setzen(andere.id, { bild: r.bild, bildVon: r.bildVon, bildOrt: r.bildOrt || null }); if (unberuehrt(r)) setzen(r.id, { geloescht: true }); continue; }
      if (andere) setzen(andere.id, { geloescht: true });
      setzen(r.id, { eintragId: e.id });
    }
    return s;
  }

  const BILDER = [
    ['Kiyomizu', { bild: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/6/65/%E6%A1%9C%E5%B3%B6%E3%83%95%E3%82%A7%E3%83%AA%E3%83%BC%E3%81%8B%E3%82%89%E3%81%AE%E6%A1%9C%E5%B3%B620210923-IMG_6634.jpg/1280px-%E6%A1%9C%E5%B3%B6%E3%83%95%E3%82%A7%E3%83%AA%E3%83%BC%E3%81%8B%E3%82%89%E3%81%AE%E6%A1%9C%E5%B3%B620210923-IMG_6634.jpg', bildVon: { name: 'くろふね, CC BY 4.0', seite: 'https://commons.wikimedia.org/wiki/File:%E6%A1%9C%E5%B3%B6%E3%83%95%E3%82%A7%E3%83%AA%E3%83%BC%E3%81%8B%E3%82%89%E3%81%AE%E6%A1%9C%E5%B3%B620210923-IMG_6634.jpg' }, bildOrt: '50% 48%' }],
    ['BAVIERA', { bild: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/6/6e/2010_03_27_Koenigssee.jpg/1280px-2010_03_27_Koenigssee.jpg', bildVon: { name: 'Jens Perschke, CC BY-SA 3.0', seite: 'https://commons.wikimedia.org/wiki/File:2010_03_27_Koenigssee.jpg' }, bildOrt: '50% 45%' }],
    ['Tower_Bridge_at_Dawn', { bild: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/9/94/Tower_Bridge_from_west_River_Thames_London_England_01.jpg/1280px-Tower_Bridge_from_west_River_Thames_London_England_01.jpg', bildVon: { name: 'Acabashi, CC BY-SA 4.0', seite: 'https://commons.wikimedia.org/wiki/File:Tower_Bridge_from_west_River_Thames_London_England_01.jpg' }, bildOrt: '50% 42%' }],
  ];
  function reisebilder(state) {
    const neu = r => (BILDER.find(([alt]) => (r.bild || '').includes(alt)) || [])[1], alle = (state.stuecke || []).filter(r => r.art === 'reise' && !r.geloescht && neu(r));
    if (!alle.length) return state;
    const s = mod('daten').kopie(state);
    for (const r of alle) Object.assign(s.stuecke.find(x => x.id === r.id), neu(r), { geaendert: (r.geaendert || 0) + 1 });
    return s;
  }

  // Wer in der Liste steht, heißt einheitlich „Mit … verabreden“; nur einmal, danach gilt, was selbst geändert wird
  function menschenNamen(state) {
    const alle = state.eintraege.filter(e => e.art === 'mensch' && !e.namen && mod('treffen').einheitlich(e.titel) !== e.titel);
    if (!alle.length) return state;
    const s = mod('daten').kopie(state);
    for (const a of alle) { const e = s.eintraege.find(x => x.id === a.id); Object.assign(e, { titel: mod('treffen').einheitlich(a.titel), namen: 1, geaendert: (a.geaendert || 0) + 1 }); }
    return s;
  }

  // „15 Tagebuchsätze“ war nur im Ganzen abzuhaken, jetzt zählt jeder Satz. Nur einmal: wer es zurückstellt, behält recht
  const SAETZE = /^\s*(\d+)\s+\S*sätze\b/i;
  function satzZiele(state) {
    const meint = z => z.art === 'haken' && !z.erledigtAm && !z.gezaehltAb && SAETZE.test(z.titel);
    const monate = Object.keys(state.monate).filter(m => (state.monate[m].ziele || []).some(meint));
    if (!monate.length) return state;
    const s = mod('daten').kopie(state);
    for (const m of monate) {
      for (const z of s.monate[m].ziele.filter(meint)) Object.assign(z, { art: 'zahl', ziel: Number(SAETZE.exec(z.titel)[1]), einheit: 'Sätze', gezaehltAb: 1 });
      s.monate[m].geaendert = (s.monate[m].geaendert || 0) + 1;
    }
    return s;
  }

  const pflegen = (state, jetzt) => satzZiele(menschenNamen(reisebilder(reisenVerbinden(grundordnung(schritteAnlegen(suessesAnlegen(skincare(mod('sport').ausPlan(state, jetzt)))))))));

  const FRAGEN = [[SUESSES, /keine süßigkeiten/i, 'Ohne Süßigkeiten geblieben?'], [SCHRITTE, /10[.\s]?000\s*schritte/i, '10.000 Schritte geschafft?']];
  const frage = e => { const f = e.art === 'gewohnheit' && !e.gruppe && FRAGEN.find(([id, muster]) => e.id === id || muster.test(e.titel)); return f ? f[2] : null; };
  const istFrage = e => !!frage(e);
  // true, false oder null = noch nicht beantwortet. Ein Haken (auch der vom Schrittzähler) geht vor
  const antwort = (state, tag, id) => (mod('rhythmus').heuteErledigt(state, id, tag) ? true : (((state.tage[tag] || {}).kleines || {})['nein:' + id] || {}).an ? false : null);
  function antworten(state, tag, id, wert, jetzt) {
    const an = mod('rhythmus').heuteErledigt(state, id, tag);
    const s = mod('daten').kopie(wert === true ? (an ? state : mod('daten').erledigen(state, id, jetzt)) : an ? mod('daten').rueckgaengig(state, id, tag, jetzt) : state);
    const t = mod('ruhe').tagHolen(s, tag);
    t.kleines = Object.assign({}, t.kleines, { ['nein:' + id]: { an: wert === false, am: jetzt.getTime() } });
    t.geaendert = jetzt.getTime();
    return s;
  }

  // Tägliches für den Abend, im Tagesabschluss immer zum Antippen: [{eintrag, an}], auch wenn es wegen der Batterie heute ruht
  function amAbend(state, tag) {
    return state.eintraege.filter(e => e.aktiv && !e.gruppe && !e.verabredung && !e.menge && !(e.ab && e.ab > tag) && (e.festAbend || mod('reihe').istTaeglich(e)) && (istFrage(e) || mod('anfang').tageszeit(e) === 'abend'))
      .map(eintrag => ({ eintrag, an: mod('rhythmus').heuteErledigt(state, eintrag.id, tag) }));
  }

  const api = { pflegen, amAbend, frage, istFrage, antwort, antworten };
  root.KU = root.KU || {};
  root.KU.fest = api;
  if (inNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
