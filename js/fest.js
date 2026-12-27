// Fest hinterlegt, weil so gewünscht: läuft auf jedem Gerät von selbst, jede Sache nur einmal. Wer sie danach ändert oder
// entfernt, behält recht. Überall kommt dasselbe heraus, darum steht hier nie die Uhrzeit des Geräts.
// - Sport an festen Tagen (sport.js)
// - Die Hautpflege am Abend heißt „Skincare“; einen eigenen kleinen Haken „Abendroutine“ gibt es nicht mehr (kleines.js)
// - Titelbilder der Reisen: passendere statt der mitgelieferten; selbst ausgesuchte bleiben
// - Ab 2027 jeden Tag „Keine Süßigkeiten“, abends und im Tagesabschluss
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
    const alle = state.eintraege.filter(e => e.art === 'gewohnheit' && !e.gruppe && !e.verabredung && (e.festAbend || PFLEGE.test(e.titel)));
    if (!alle.length) {
      if (!state.einstellungen.bereiche.length) return state;
      const s = mod('daten').kopie(state);
      s.eintraege.push(gewohnheit({ id: SKINCARE, titel: 'Skincare', bereich: bereich(state, /pflege|beauty/i), festAbend: true }));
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
    s.eintraege.push(gewohnheit({ id: SUESSES, titel: 'Keine Süßigkeiten', bereich: bereich(state, /gesund/i), ab: '2027-01-01' }));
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

  const pflegen = (state, jetzt) => reisebilder(suessesAnlegen(skincare(mod('sport').ausPlan(state, jetzt))));

  // Tägliches für den Abend, im Tagesabschluss immer zum Antippen: [{eintrag, an}], auch wenn es wegen der Batterie heute ruht
  function amAbend(state, tag) {
    return state.eintraege.filter(e => e.aktiv && !e.gruppe && !e.verabredung && !e.menge && !(e.ab && e.ab > tag) && (e.festAbend || mod('reihe').istTaeglich(e)) && mod('anfang').tageszeit(e) === 'abend')
      .map(eintrag => ({ eintrag, an: mod('rhythmus').heuteErledigt(state, eintrag.id, tag) }));
  }

  const api = { pflegen, amAbend };
  root.KU = root.KU || {};
  root.KU.fest = api;
  if (inNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
