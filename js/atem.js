// Atemübung: drei Arten, drei Atemzüge, drei oder fünf Minuten. Hier nur das Rechnen, die Ansicht ist ui-atem.js.
(function (root) {
  const inNode = typeof module !== 'undefined' && module.exports;
  const mod = n => (inNode ? require('./' + n + '.js') : root.KU[n]);

  const EIN = 4;
  const AUS = 6;
  // Je Schritt: Art, Wort, Sekunden, wie weit die Seerose danach offen ist (0…1)
  const ARTEN = {
    ruhig: { name: 'Ruhig werden', text: '4 ein, 6 aus', schritte: [['ein', 'Einatmen', EIN, 1], ['aus', 'Ausatmen', AUS, 0]] },
    seufzer: { name: 'Seufzer', text: 'zweimal ein, lang aus', schritte: [['ein', 'Einatmen', 3, 0.8], ['ein', 'Noch ein Schluck', 1, 1], ['aus', 'Lang ausatmen', 6, 0]] },
    quadrat: { name: 'Quadrat', text: 'je 4 Sekunden', schritte: [['ein', 'Einatmen', 4, 1], ['halt', 'Halten', 4, 1], ['aus', 'Ausatmen', 4, 0], ['halt', 'Halten', 4, 0]] },
  };
  const KURZ = 3; // Atemzüge
  const SEKUNDEN = { mittel: 180, lang: 300 };
  const schritteVon = art => (ARTEN[art] || ARTEN.ruhig).schritte;
  const zugDauer = art => schritteVon(art).reduce((s, x) => s + x[2], 0);
  const zuege = (laenge, art) => (SEKUNDEN[laenge] ? Math.round(SEKUNDEN[laenge] / zugDauer(art)) : KURZ);
  const dauer = (laenge, art) => zuege(laenge, art) * zugDauer(art);

  // Wo ist die Übung nach ms Millisekunden? groesse: 0 = Seerose zu, 1 = ganz offen; nr = welcher Schritt im Zug
  function lage(ms, laenge, art) {
    const s = ms / 1000;
    const alles = dauer(laenge, art);
    if (s >= alles) return { fertig: true, zug: zuege(laenge, art), nr: 0, phase: 'aus', wort: '', groesse: 0, rest: 0 };
    const zug = Math.floor(s / zugDauer(art)) + 1, schritte = schritteVon(art), rest = Math.ceil(alles - s);
    let t = s % zugDauer(art), vorher = 0, nr = 0;
    while (t >= schritte[nr][2]) { t -= schritte[nr][2]; vorher = schritte[nr][3]; nr++; }
    const [phase, wort, sek, ziel] = schritte[nr];
    return { fertig: false, zug, nr, phase, wort, groesse: vorher + (ziel - vorher) * (t / sek), rest };
  }

  const gewohnheit = state => state.eintraege.find(e => e.aktiv && e.atmen && !e.wegVon) || null;

  // Beim Vorbereiten zählt der Schritt „ausprobieren“, sonst die Gewohnheit
  function eintrag(state) {
    const g = gewohnheit(state);
    if (!g) return null;
    const probe = g.weg && !g.weg.von && mod('weg').schritte(state, g.id).find(x => x.eintrag.atmen && !x.fertig);
    return probe ? probe.eintrag : g;
  }

  function geschafft(state, laenge, jetzt) {
    const e = eintrag(state);
    if (!e) return state;
    return mod('daten').erledigen(state, e.id, jetzt, e.wegVon ? {} : { mini: laenge === 'kurz', ganz: laenge === 'kurz' });
  }

  // An wie vielen Tagen dieser Woche war die Atemgewohnheit dran?
  function dieseWoche(state, tag) {
    const g = gewohnheit(state);
    if (!g) return 0;
    const woche = mod('zeit').wochenTage(tag);
    return new Set(mod('daten').erledigungen(state).filter(x => x.eintragId === g.id && woche.includes(x.tag)).map(x => x.tag)).size;
  }

  function start(state, tag) {
    const g = gewohnheit(state);
    const klein = g && g.weg && mod('weg').stufe(state, g.id, tag) !== 'normal';
    return klein || mod('batterie').stufe(state, tag) !== 'voll' ? 'kurz' : 'lang';
  }

  const api = { EIN, AUS, KURZ, ARTEN, zugDauer, dauer, lage, eintrag, geschafft, dieseWoche, start };
  root.KU = root.KU || {};
  root.KU.atem = api;
  if (inNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
