// Reisen: Zeitraum, Orte, Budget und Listen. {art: 'reise', titel, von, bis, budget, listen: {vorher, packen, orte: [{id, text, fertig}]}, ausgaben: [{id, text, betrag}], notiz, gemacht, eintragId}
(function (root) {
  const inNode = typeof module !== 'undefined' && module.exports;
  const mod = n => (inNode ? require('./' + n + '.js') : root.KU[n]);
  const LISTEN = [['vorher', 'Vor der Reise'], ['packen', 'Einpacken'], ['orte', 'Orte und Ideen']];
  const IDEEN = {
    vorher: ['Reisepass prüfen', 'Unterkunft buchen', 'Anreise buchen', 'Reiseversicherung', 'Geld wechseln', 'Internationaler Führerschein', 'Karten offline speichern'],
    packen: ['Ausweis', 'Ladekabel', 'Reiseadapter', 'Kopfhörer', 'Medikamente', 'Regenjacke', 'Buch'],
    orte: [],
  };

  // vorne: läuft gerade oder kommt, nach Datum; dann ohne Datum; vergangen: gemacht oder vorbei, neueste zuerst
  function geordnet(state, heute) {
    const alle = mod('stuecke').liste(state, 'reise'), vorbei = r => r.gemacht || ((r.bis || r.von) && (r.bis || r.von) < heute);
    const nach = f => (a, b) => (f(a) < f(b) ? -1 : f(a) > f(b) ? 1 : 0);
    return { kommend: alle.filter(r => !vorbei(r)).sort(nach(r => r.von || '9999')), vergangen: alle.filter(vorbei).sort(nach(r => r.von || '0')).reverse() };
  }

  function wann(r, heute) {
    if (!r.von) return 'Zeitraum offen';
    const z = mod('zeit'), n = z.abstand(heute, r.von), ende = r.bis || r.von;
    if (n > 1) return 'in ' + n + ' Tagen';
    if (n === 1) return 'morgen';
    return ende >= heute ? (n === 0 && ende === r.von ? 'heute' : 'Tag ' + (1 - n) + ' von ' + (z.abstand(r.von, ende) + 1)) : 'schön war’s';
  }
  function zeitraum(r) {
    if (!r.von) return '';
    const z = mod('zeit'), kurz = t => t.slice(8).replace(/^0/, '') + '.';
    if (!r.bis || r.bis === r.von) return z.datumLang(r.von) + ' ' + r.von.slice(0, 4);
    return (r.von.slice(0, 7) === r.bis.slice(0, 7) ? kurz(r.von) : z.datumLang(r.von)) + ' bis ' + z.datumLang(r.bis) + ' ' + r.bis.slice(0, 4);
  }

  const punkte = (r, liste) => ((r.listen || {})[liste] || []);
  function aendern(state, id, liste, fn, jetzt) {
    const r = mod('stuecke').finde(state, id);
    if (!r) return state;
    return mod('stuecke').speichern(state, { id, listen: Object.assign({}, r.listen, { [liste]: fn(punkte(r, liste)) }) }, jetzt).state;
  }
  function dazu(state, id, liste, text, jetzt) {
    const t = String(text || '').trim();
    return t ? aendern(state, id, liste, l => [...l, { id: mod('daten').neueId(), text: t, fertig: false }], jetzt) : state;
  }
  const abhaken = (state, id, liste, punkt, jetzt) => aendern(state, id, liste, l => l.map(p => (p.id === punkt ? Object.assign({}, p, { fertig: !p.fertig }) : p)), jetzt);
  const weg = (state, id, liste, punkt, jetzt) => aendern(state, id, liste, l => l.filter(p => p.id !== punkt), jetzt);

  function ausgabe(state, id, { text, betrag }, jetzt) {
    const r = mod('stuecke').finde(state, id), n = Number(String(betrag).replace(',', '.'));
    if (!r || !(n > 0)) return state;
    return mod('stuecke').speichern(state, { id, ausgaben: [...(r.ausgaben || []), { id: mod('daten').neueId(), text: String(text || '').trim() || 'Ausgabe', betrag: Math.round(n * 100) / 100 }] }, jetzt).state;
  }
  const ausgabeWeg = (state, id, a, jetzt) => mod('stuecke').speichern(state, { id, ausgaben: (mod('stuecke').finde(state, id).ausgaben || []).filter(x => x.id !== a) }, jetzt).state;
  const ausgegeben = r => Math.round((r.ausgaben || []).reduce((n, x) => n + x.betrag, 0) * 100) / 100;

  // Reiseschritte aus den Jahreszielen, zu denen es noch keine Reise gibt („Kurztrip gemacht“ → „Kurztrip“)
  const ausZielen = state => mod('stuecke').ausZielen(state, 'reise', /reise/i, /\s+gemacht$/);

  const gemacht = (state, id, wert, jetzt) => mod('stuecke').zielHaken(mod('stuecke').speichern(state, { id, gemacht: wert }, jetzt).state, mod('stuecke').finde(state, id).eintragId, wert, jetzt);

  const api = { LISTEN, IDEEN, geordnet, wann, zeitraum, punkte, dazu, abhaken, weg, ausgabe, ausgabeWeg, ausgegeben, ausZielen, gemacht };
  root.KU = root.KU || {};
  root.KU.reisen = api;
  if (inNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
