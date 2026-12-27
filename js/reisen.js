// Reisen: Zeitraum, Orte, Budget und Listen. {art: 'reise', titel, von, bis, budget, listen: {vorher, packen, orte: [{id, text, fertig}]}, ausgaben: [{id, text, betrag}], notiz, gemacht, eintragId,
// plan: {'1': [{id, zeit, text}]} nach Reisetag, toepfe: {essen: 200}, bild: https-Adresse, bildVon: {name, seite}, bildOrt: Ausschnitt '50% 40%'}; eigene Fotos: {art: 'bild', reise, daten: data:-Bild}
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

  function ausgabe(state, id, { text, betrag, topf }, jetzt) {
    const r = mod('stuecke').finde(state, id), n = Number(String(betrag).replace(',', '.'));
    if (!r || !(n > 0)) return state;
    return mod('stuecke').speichern(state, { id, ausgaben: [...(r.ausgaben || []), { id: mod('daten').neueId(), text: String(text || '').trim() || 'Ausgabe', betrag: Math.round(n * 100) / 100, topf: topf || 'sonstiges' }] }, jetzt).state;
  }
  // --- Tagesplan --- Tage sind durchgezählt, damit alles bleibt, wenn sich das Datum verschiebt
  function tage(r) {
    const n = r.von ? mod('zeit').abstand(r.von, r.bis || r.von) + 1 : 0, belegt = Object.keys(r.plan || {}).filter(k => r.plan[k].length).map(Number);
    return Array.from({ length: Math.min(60, Math.max(n || r.anzahl || 3, ...belegt)) }, (x, i) => ({ nr: i + 1, tag: r.von && i < n ? mod('zeit').plusTage(r.von, i) : null, punkte: sortiert((r.plan || {})[i + 1] || []) }));
  }
  const sortiert = l => l.filter(p => p.zeit).sort((a, b) => (a.zeit < b.zeit ? -1 : a.zeit > b.zeit ? 1 : 0)).concat(l.filter(p => !p.zeit));
  // „9:30 Café“, „14 Uhr Museum“ → Uhrzeit und Text
  function lesen(text) {
    const t = String(text || '').trim(), m = t.match(/^(?:um |ab )?(\d{1,2})(?:[:.](\d{2})(?:\s*uhr)?|\s*uhr(?:\s+(\d{2})(?!\d))?)\s*[,:–-]?\s+(.+)$/i);
    return m && Number(m[1]) < 24 && Number(m[2] || m[3] || 0) < 60 ? { zeit: m[1].padStart(2, '0') + ':' + (m[2] || m[3] || '00'), text: m[4] } : { zeit: '', text: t };
  }
  const planen = (state, id, nr, fn, jetzt) => { const r = mod('stuecke').finde(state, id); return r ? mod('stuecke').speichern(state, { id, plan: Object.assign({}, r.plan, { [nr]: fn((r.plan || {})[nr] || []) }) }, jetzt).state : state; };
  const punktDazu = (state, id, nr, text, jetzt) => { const p = lesen(text); return p.text ? planen(state, id, nr, l => [...l, Object.assign({ id: mod('daten').neueId() }, p)], jetzt) : state; };
  const punktWeg = (state, id, nr, punkt, jetzt) => planen(state, id, nr, l => l.filter(p => p.id !== punkt), jetzt);
  function punktAendern(state, id, nr, punkt, { zeit, text, nach = nr }, jetzt) {
    const t = String(text || '').trim(), neu = { id: punkt, zeit: zeit || '', text: t };
    if (!t) return state;
    return nach === nr ? planen(state, id, nr, l => l.map(p => (p.id === punkt ? neu : p)), jetzt) : planen(punktWeg(state, id, nr, punkt, jetzt), id, nach, l => [...l, neu], jetzt);
  }
  // Ein Ort aus der Sammlung bekommt seinen Tag und verschwindet dort
  function ortAufTag(state, id, ort, nr, jetzt) {
    const p = punkte(mod('stuecke').finde(state, id), 'orte').find(x => x.id === ort);
    return p ? weg(punktDazu(state, id, nr, p.text, jetzt), id, 'orte', ort, jetzt) : state;
  }

  // --- Budget nach Töpfen ---
  const TOEPFE = [['anreise', 'Anreise'], ['unterkunft', 'Unterkunft'], ['essen', 'Essen'], ['unternehmungen', 'Unternehmungen'], ['sonstiges', 'Sonstiges']];
  function budget(r) {
    const t = r.toepfe || {}, l = TOEPFE.map(([id, name]) => ({ id, name, geplant: t[id] || 0, aus: Math.round((r.ausgaben || []).filter(a => (TOEPFE.some(([x]) => x === a.topf) ? a.topf : 'sonstiges') === id).reduce((n, a) => n + a.betrag, 0) * 100) / 100 }));
    const summe = l.reduce((n, x) => n + x.geplant, 0);
    return { toepfe: l, geplant: r.budget || summe, verteilt: summe, aus: ausgegeben(r) };
  }
  const topfSetzen = (state, id, topf, n, jetzt) => mod('stuecke').speichern(state, { id, toepfe: Object.assign({}, mod('stuecke').finde(state, id).toepfe, { [topf]: n > 0 ? Math.round(n) : 0 }) }, jetzt).state;

  // --- Eigene Fotos --- liegen klein gerechnet im Stand; zusammen begrenzt, damit der Speicher des Geräts reicht
  const PLATZ = 2500000;
  const bilder = (state, id) => mod('stuecke').liste(state, 'bild').filter(b => b.reise === id).sort((a, b) => a.am - b.am);
  const platz = (state, n) => mod('stuecke').liste(state, 'bild').reduce((s, b) => s + b.daten.length, 0) + n <= PLATZ;
  const bildDazu = (state, id, daten, jetzt) => mod('stuecke').speichern(state, { art: 'bild', reise: id, daten, am: jetzt.getTime() }, jetzt).state;
  const bildWeg = (state, bild, jetzt) => { const r = mod('stuecke').liste(state, 'reise').find(x => x.eigenes === bild); let s = mod('stuecke').loeschen(mod('stuecke').speichern(state, { id: bild, daten: '' }, jetzt).state, bild, jetzt); return r ? mod('stuecke').speichern(s, { id: r.id, eigenes: null }, jetzt).state : s; };
  const loeschen = (state, id, jetzt) => bilder(state, id).reduce((s, b) => bildWeg(s, b.id, jetzt), mod('stuecke').loeschen(state, id, jetzt));

  const ausgabeWeg = (state, id, a, jetzt) => mod('stuecke').speichern(state, { id, ausgaben: (mod('stuecke').finde(state, id).ausgaben || []).filter(x => x.id !== a) }, jetzt).state;
  const ausgegeben = r => Math.round((r.ausgaben || []).reduce((n, x) => n + x.betrag, 0) * 100) / 100;

  // Reiseschritte aus den Jahreszielen, zu denen es noch keine Reise gibt („Kurztrip gemacht“ → „Kurztrip“)
  const ausZielen = state => mod('stuecke').ausZielen(state, 'reise', /reise/i, /\s+gemacht$/);

  const gemacht = (state, id, wert, jetzt) => mod('stuecke').zielHaken(mod('stuecke').speichern(state, { id, gemacht: wert }, jetzt).state, mod('stuecke').finde(state, id).eintragId, wert, jetzt);

  const api = { TOEPFE, tage, lesen, punktDazu, punktWeg, punktAendern, ortAufTag, budget, topfSetzen, bilder, platz, bildDazu, bildWeg, loeschen, LISTEN, IDEEN, geordnet, wann, zeitraum, punkte, dazu, abhaken, weg, ausgabe, ausgabeWeg, ausgegeben, ausZielen, gemacht };
  root.KU = root.KU || {};
  root.KU.reisen = api;
  if (inNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
