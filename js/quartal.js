// Quartale: der Weg durchs Jahr in vier Abschnitten. {art: 'quartal', jahr: 'JJJJ', nr: 1–4 (0 = das ganze Jahr über), titel, satz, punkte}
// Punkt: {id, text, art, …}
//   haken {fertig: Tag | null} · zaehler {soll, tage: [Tag, …]} werden angetippt, der Rest zählt sich selbst:
//   wochen {eintrag: Schlüssel, soll: Tage je Woche} · bis {ziel: Schlüssel, bis: Stand} · projekt {projekt: Id} · buecher {buecher: [Id, …]} · essen {soll}
(function (root) {
  const inNode = typeof module !== 'undefined' && module.exports;
  const mod = n => (inNode ? require('./' + n + '.js') : root.KU[n]);
  const VON = '2027';
  const NAMEN = ['Januar bis März', 'April bis Juni', 'Juli bis September', 'Oktober bis Dezember'];
  const KURZ = ['Jan–Mär', 'Apr–Jun', 'Jul–Sep', 'Okt–Dez'];

  const planJahr = heute => (heute.slice(0, 4) < VON ? VON : heute.slice(0, 4));
  const jetzt = heute => (heute.slice(0, 4) < VON ? 1 : Math.ceil(Number(heute.slice(5, 7)) / 3));
  function grenzen(jahr, nr) {
    const mm = n => String(n).padStart(2, '0');
    if (!nr) return { von: jahr + '-01-01', bis: jahr + '-12-31' };
    return { von: jahr + '-' + mm(nr * 3 - 2) + '-01', bis: jahr + '-' + mm(nr * 3) + '-' + (nr === 1 || nr === 4 ? '31' : '30') };
  }
  const liste = (state, jahr) => mod('stuecke').liste(state, 'quartal').filter(q => q.jahr === jahr).sort((a, b) => a.nr - b.nr);

  // Die Wochen, deren Montag im Quartal liegt: 'voll', 'halb' (wenigstens einmal) oder '' (nichts)
  function wochen(state, q, p) {
    const z = mod('zeit'), { von, bis } = grenzen(q.jahr, q.nr), e = state.eintraege.find(x => x.schluessel === p.eintrag);
    const tage = new Set(e ? mod('daten').erledigungen(state).filter(x => x.eintragId === e.id).map(x => x.tag) : []), aus = [];
    let mo = von;
    while (new Date(mo + 'T12:00:00').getDay() !== 1) mo = z.plusTage(mo, 1);
    for (; mo <= bis; mo = z.plusTage(mo, 7)) {
      const n = [0, 1, 2, 3, 4, 5, 6].filter(i => tage.has(z.plusTage(mo, i))).length;
      aus.push({ montag: mo, n, stand: n >= p.soll ? 'voll' : n ? 'halb' : '' });
    }
    return aus;
  }

  // {fertig, text, perlen}: perlen sind kleine Punkte, einer je Woche, Mal oder Buch
  function stand(state, q, p) {
    const aus = (wert, soll, einheit) => ({ fertig: wert >= soll, text: wert + ' von ' + soll + (einheit ? ' ' + einheit : ''), perlen: Array.from({ length: soll }, (_, i) => (i < wert ? 'voll' : '')) });
    if (p.art === 'zaehler') return aus((p.tage || []).length, p.soll, '');
    if (p.art === 'wochen') { const w = wochen(state, q, p), n = w.filter(x => x.stand === 'voll').length; return { fertig: w.length > 0 && n === w.length, text: n + ' von ' + w.length + ' Wochen', perlen: w.map(x => x.stand) }; }
    if (p.art === 'bis') { const z = state.ziele.find(x => x.schluessel === p.ziel), w = z ? mod('ziele').stand(state, z).wert || 0 : 0; return aus(Math.min(w, p.bis), p.bis, ''); }
    if (p.art === 'buecher') return aus(p.buecher.filter(id => (mod('stuecke').finde(state, id) || {}).stand === 'gelesen').length, p.buecher.length, '');
    if (p.art === 'essen') { const { von, bis } = grenzen(q.jahr, q.nr); return aus(Math.min(p.soll, mod('stuecke').liste(state, 'erlebnis').filter(x => x.sorte === 'essen' && x.gemacht >= von && x.gemacht <= bis).length), p.soll, ''); }
    if (p.art === 'projekt') {
      const g = mod('projekte').geordnet(state), pr = [...g.laeuft, ...g.ideen, ...g.fertig].find(x => x.id === p.projekt), s = pr ? mod('projekte').schritte(state, pr.id) : [];
      const da = s.filter(x => x.fertig).length;
      return { fertig: !!pr && pr.stand === 'fertig', text: !pr || pr.stand === 'fertig' ? '' : pr.stand === 'idee' && !da ? 'wartet noch' : da + ' von ' + s.length + ' Schritten', perlen: null };
    }
    return { fertig: !!p.fertig, text: '', perlen: null };
  }

  function punktAendern(state, id, punktId, fn, ms) {
    const q = mod('stuecke').finde(state, id);
    return q ? mod('stuecke').speichern(state, { id, punkte: q.punkte.map(p => (p.id === punktId ? Object.assign({}, p, fn(p)) : p)) }, ms).state : state;
  }
  const abhaken = (state, id, punktId, tag, ms) => punktAendern(state, id, punktId, p => ({ fertig: p.fertig ? null : tag }), ms);
  // Eine leere Perle zählt eins dazu, eine volle nimmt das letzte Mal zurück
  const zaehlen = (state, id, punktId, dazu, tag, ms) => punktAendern(state, id, punktId, p => ({ tage: dazu ? [...(p.tage || []), tag].slice(0, p.soll) : (p.tage || []).slice(0, -1) }), ms);

  // zeilen: [{id | null, text}]; leere fallen weg, neue sind zum Abhaken
  function bearbeiten(state, id, { titel, satz, zeilen }, ms) {
    const q = mod('stuecke').finde(state, id), alt = new Map(q.punkte.map(p => [p.id, p]));
    const punkte = zeilen.filter(z => String(z.text).trim()).map(z => Object.assign({ id: z.id || mod('daten').neueId(), art: 'haken', fertig: null }, alt.get(z.id), { text: String(z.text).trim() }));
    return mod('stuecke').speichern(state, { id, titel, satz: String(satz || '').trim(), punkte }, ms).state;
  }

  const api = { NAMEN, KURZ, planJahr, jetzt, grenzen, liste, wochen, stand, abhaken, zaehlen, bearbeiten };
  root.KU = root.KU || {};
  root.KU.quartal = api;
  if (inNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
