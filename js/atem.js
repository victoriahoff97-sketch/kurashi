// Atemübung: 4 Sekunden ein, 6 Sekunden aus, drei Atemzüge oder fünf Minuten. Hier nur das Rechnen, die Ansicht ist ui-atem.js.
(function (root) {
  const inNode = typeof module !== 'undefined' && module.exports;
  const mod = n => (inNode ? require('./' + n + '.js') : root.KU[n]);

  const EIN = 4;
  const AUS = 6;
  const ZUEGE = { kurz: 3, lang: 30 };
  const dauer = laenge => ZUEGE[laenge] * (EIN + AUS);

  // Wo ist die Übung nach ms Millisekunden? groesse: 0 = kleinster, 1 = größter Kreis
  function lage(ms, laenge) {
    const s = ms / 1000;
    const alles = dauer(laenge);
    if (s >= alles) return { fertig: true, zug: ZUEGE[laenge], phase: 'aus', groesse: 0, rest: 0 };
    const imZug = s % (EIN + AUS);
    const ein = imZug < EIN;
    return { fertig: false, zug: Math.floor(s / (EIN + AUS)) + 1, phase: ein ? 'ein' : 'aus', groesse: ein ? imZug / EIN : 1 - (imZug - EIN) / AUS, rest: Math.ceil(alles - s) };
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

  function start(state, tag) {
    const g = gewohnheit(state);
    const klein = g && g.weg && mod('weg').stufe(state, g.id, tag) !== 'normal';
    return klein || mod('batterie').stufe(state, tag) !== 'voll' ? 'kurz' : 'lang';
  }

  const api = { EIN, AUS, ZUEGE, dauer, lage, eintrag, geschafft, start };
  root.KU = root.KU || {};
  root.KU.atem = api;
  if (inNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
