// Was machen wir? Vorschläge aus Erleben und Filmen, je drei von verschiedener Art. Dazu das Abhaken mit Sternen und was als Nächstes nachrutscht.
// Ein geplanter Vorschlag wird ein Termin mit idee: Id; nach dem Tag fragt die Seite, wie es war.
(function (root) {
  const inNode = typeof module !== 'undefined' && module.exports;
  const mod = n => (inNode ? require('./' + n + '.js') : root.KU[n]);

  const WER = [['paar', 'Zu zweit'], ['freunde', 'Mit Freunden'], ['allein', 'Nur ich']];
  const WO = [['egal', 'Egal'], ['raus', 'Unterwegs'], ['zuhause', 'Zu Hause']];
  const ARTEN = { egal: ['essen', 'film', 'ausflug', 'rezept'], raus: ['essen', 'ausflug'], zuhause: ['film', 'rezept'] };
  const feld = x => (x.art === 'film' ? 'gesehen' : 'gemacht');
  const fertig = x => x[feld(x)] || null;
  const sorte = x => (x.art === 'film' ? 'film' : x.sorte);

  const alle = state => [...mod('stuecke').liste(state, 'film'), ...mod('stuecke').liste(state, 'erlebnis')];

  // Gemischt, aber für dieselbe Zahl immer gleich: beim Neuzeichnen springt nichts
  function streu(text) {
    let n = 2166136261;
    for (const c of text) n = Math.imul(n ^ c.charCodeAt(0), 16777619);
    n ^= n >>> 15; n = Math.imul(n, 2246822507); n ^= n >>> 13;
    return n >>> 0;
  }
  const gemischt = (liste, salz) => liste.map(x => [streu(salz + x.id), x]).sort((a, b) => a[0] - b[0] || (a[1].id < b[1].id ? -1 : 1)).map(p => p[1]);

  const geplantIds = (state, heute) => new Set(state.eintraege.filter(e => e.aktiv && e.idee && e.termin >= heute).map(e => e.idee));
  // Offenes je Art; Serien eignen sich nicht für einen Abend, vorgenommene Filme gehen vor
  function topf(state, art, heute) {
    const weg = geplantIds(state, heute), l = alle(state).filter(x => sorte(x) === art && !fertig(x) && !weg.has(x.id));
    if (art !== 'film') return l;
    const filme = l.filter(f => f.sorte !== 'serie'), jahr = filme.filter(f => f.plan === mod('filme').planJahr(heute));
    return jahr.length ? jahr : filme;
  }

  // runde zählt „Andere zeigen“ weiter; ist eine Art leer, springt die nächste ein
  function vorschlaege(state, { wo = 'egal', runde = 0, salz = '' } = {}, heute) {
    const toepfe = ARTEN[wo].map(a => gemischt(topf(state, a, heute), salz + heute)).filter(l => l.length), aus = [];
    if (!toepfe.length) return aus;
    const gesamt = toepfe.reduce((n, l) => n + l.length, 0), zeiger = toepfe.map(() => 0), reihe = [];
    for (let i = 0; reihe.length < gesamt; i++) { const k = i % toepfe.length; if (zeiger[k] < toepfe[k].length) reihe.push(toepfe[k][zeiger[k]++]); }
    for (let i = 0; i < Math.min(3, gesamt); i++) aus.push(reihe[(runde * 3 + i) % gesamt]);
    return aus;
  }

  // Die ersten Offenen in fester Mischung; abgehakt oder geplant rückt das nächste nach
  function naechste(state, arten, zahl, heute) {
    const l = arten.map(a => gemischt(topf(state, a, heute), '')), aus = [];
    for (let i = 0; aus.length < zahl && l.some(x => x.length > i); i++) for (const x of l) if (x[i] && aus.length < zahl) aus.push(x[i]);
    return aus;
  }

  const abhaken = (state, id, tag, jetzt) => { const x = mod('stuecke').finde(state, id); return mod('stuecke').speichern(state, Object.assign({ id, [feld(x)]: tag }, tag ? {} : { sterne: null }), jetzt).state; };
  const sterne = (state, id, n, jetzt) => mod('stuecke').speichern(state, { id, sterne: n || null }, jetzt).state;

  // Sterne und ein, zwei Sätze dazu
  const bewerten = (state, id, { sterne: n, fazit }, jetzt) => mod('stuecke').speichern(state, { id, sterne: n || null, fazit: String(fazit || '').trim() }, jetzt).state;

  // Abgehaktes, neuestes oder bestes zuerst
  function gemacht(liste, beste) {
    const zeit = (a, b) => (fertig(a) < fertig(b) ? 1 : fertig(a) > fertig(b) ? -1 : 0);
    return liste.filter(fertig).sort((a, b) => (beste ? (b.sterne || 0) - (a.sterne || 0) : 0) || zeit(a, b));
  }

  const titelFuer = (x, wer, name) => (wer === 'freunde' && name ? x.titel + ' mit ' + name : wer === 'paar' ? 'Paarabend: ' + x.titel : x.titel);
  function planen(state, id, { wer, name = '', tag, uhrzeit = null }, jetzt) {
    const x = mod('stuecke').finde(state, id);
    if (!x || !tag) return state;
    const paar = wer === 'paar' && state.eintraege.find(e => e.aktiv && /paarabend|date ?night/i.test(e.titel) && e.bereich);
    return mod('daten').eintragSpeichern(state, { art: 'aufgabe', titel: titelFuer(x, wer, name.trim()), verabredung: true, pflicht: false, termin: tag, uhrzeit: uhrzeit || null, bereich: paar ? paar.bereich : null, idee: id }, jetzt).state;
  }

  // Termine, deren Tag vorbei ist und die noch niemand beantwortet hat: [{eintrag, x}]
  const wieWars = (state, heute) => state.eintraege.filter(e => e.aktiv && e.idee && e.termin && e.termin < heute && !e.ideeGefragt)
    .map(e => ({ eintrag: e, x: mod('stuecke').finde(state, e.idee) })).filter(p => p.x && !fertig(p.x));
  function beantworten(state, eintragId, ja, jetzt) {
    const e = state.eintraege.find(x => x.id === eintragId), s = mod('daten').eintragSpeichern(state, { id: eintragId, ideeGefragt: true }, jetzt).state;
    return ja ? abhaken(s, e.idee, e.termin, jetzt) : s;
  }

  // „Paarabend“ oder „Mit Lena verabreden“ auf Heute: dazu passen Ideen
  function anlass(titel) {
    const m = /^mit (.+?) verabreden/i.exec(titel || '');
    return m ? { wer: 'freunde', name: m[1] } : /^(?:paarabend|date ?night)$/i.test((titel || '').trim()) ? { wer: 'paar', name: '' } : null;
  }

  const api = { WER, WO, fertig, sorte, vorschlaege, naechste, abhaken, sterne, bewerten, gemacht, planen, wieWars, beantworten, anlass };
  root.KU = root.KU || {};
  root.KU.was = api;
  if (inNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
