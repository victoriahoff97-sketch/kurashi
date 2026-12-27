// Training: der eigene Plan je Wochentag und was davon wirklich geschafft wurde.
// Übung: {art: 'uebung', titel, saetze, wdh, gewicht, tage: [0–6], folge} · Trainingstag: {art: 'einheit', id: 'tr-<Tag>', tag, saetze: {uebungId: n}, werte, gefuehl, notiz, fertig}
(function (root) {
  const inNode = typeof module !== 'undefined' && module.exports;
  const mod = n => (inNode ? require('./' + n + '.js') : root.KU[n]);

  const uebungen = state => mod('stuecke').liste(state, 'uebung').sort((a, b) => (a.folge || 0) - (b.folge || 0) || (a.titel < b.titel ? -1 : 1));
  const fuerTag = (state, wtag) => uebungen(state).filter(u => !(u.tage || []).length || u.tage.includes(wtag));
  const tage = state => [...new Set(uebungen(state).flatMap(u => u.tage || []))].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));

  // Welcher Plan heute zählt: der von heute, sonst der des nächsten Trainingstags
  function dran(state, heute) {
    const alle = tage(state), w = mod('zeit').wochentag(heute);
    for (let i = 0; i < 7; i++) if (alle.includes((w + i) % 7)) return (w + i) % 7;
    return w;
  }

  const einheit = (state, tag) => mod('stuecke').finde(state, 'tr-' + tag);
  const einheiten = state => mod('stuecke').liste(state, 'einheit').filter(x => x.fertig).sort((a, b) => (a.tag < b.tag ? 1 : -1));
  const satzText = u => [u.saetze && u.wdh ? u.saetze + ' × ' + u.wdh : u.saetze ? u.saetze + (u.saetze === 1 ? ' Satz' : ' Sätze') : u.wdh, u.gewicht].filter(Boolean).join(' · ');

  // „Beckenheben 3x12 10 kg“ → Übung; ohne Zahlen bleibt nur der Name
  function lesen(text) {
    return String(text || '').split(/\r?\n/).map(z => z.replace(/^[\s\-–•*\d]+[.)]\s+|^[\s\-–•*]+/, '').trim()).filter(Boolean).map(z => {
      const kg = z.match(/(\d+(?:[.,]\d+)?)\s*kg\b/i);
      let rest = kg ? z.replace(kg[0], ' ') : z;
      const m = rest.match(/(\d+)\s*(?:x|×|\*)\s*(\d+(?:\s*[-–]\s*\d+)?(?:\s*(?:sekunden|sek|minuten|min|s)\b\.?)?)/i);
      if (m) rest = rest.replace(m[0], ' ');
      const titel = rest.replace(/[\s,;:·–-]+$/, '').replace(/\s*[,;:]\s*(?=\s|$)/g, ' ').replace(/\s+/g, ' ').trim();
      return { titel: titel || z, saetze: m ? Number(m[1]) : 3, wdh: m ? m[2].replace(/\s+/g, ' ') : '', gewicht: kg ? kg[1].replace('.', ',') + ' kg' : '' };
    });
  }

  function anlegen(state, liste, wtage, jetzt) {
    let s = state, folge = uebungen(state).reduce((n, u) => Math.max(n, u.folge || 0), 0);
    for (const u of liste) s = mod('stuecke').speichern(s, Object.assign({ art: 'uebung', tage: wtage, folge: ++folge }, u), jetzt).state;
    return s;
  }

  // Ein Tipp = ein Satz mehr; nach dem letzten beginnt es wieder bei null
  function satz(state, tag, uebung, jetzt) {
    const da = einheit(state, tag) || {}, bisher = (da.saetze || {})[uebung.id] || 0;
    const n = bisher >= (uebung.saetze || 1) ? 0 : bisher + 1;
    return mod('stuecke').speichern(state, { id: 'tr-' + tag, art: 'einheit', tag, saetze: Object.assign({}, da.saetze, { [uebung.id]: n }) }, jetzt).state;
  }

  const gewohnheit = state => { const l = mod('sport').liste(state).filter(e => !e.menge); return l.find(e => e.schluessel === 'training') || l[0] || null; };

  // Festhalten, womit trainiert wurde, und die Gewohnheit dazu abhaken
  function fertig(state, tag, { gefuehl = null, notiz = '' }, jetzt) {
    const da = einheit(state, tag) || {}, saetze = da.saetze || {};
    const werte = uebungen(state).filter(u => saetze[u.id]).map(u => ({ id: u.id, titel: u.titel, saetze: saetze[u.id], wdh: u.wdh || '', gewicht: u.gewicht || '' }));
    let s = mod('stuecke').speichern(state, { id: 'tr-' + tag, art: 'einheit', tag, saetze, werte, gefuehl, notiz: String(notiz).trim(), fertig: true }, jetzt).state;
    const e = gewohnheit(s), summe = werte.reduce((n, w) => n + w.saetze, 0);
    if (e) {
      s = mod('daten').erledigen(s, e.id, jetzt, { tag });
      const haken = mod('daten').erledigungen(s).find(x => x.eintragId === e.id && x.tag === tag);
      s = mod('sport').notieren(s, haken.id, Object.assign({ danach: gefuehl }, summe ? { saetze: summe } : {}), jetzt);
    }
    return s;
  }

  // So war es beim letzten Mal davor
  function vorher(state, uebungId, tag) {
    for (const x of einheiten(state)) { if (x.tag >= tag) continue; const w = (x.werte || []).find(y => y.id === uebungId); if (w) return Object.assign({ tag: x.tag }, w); }
    return null;
  }

  const api = { uebungen, fuerTag, tage, dran, einheit, einheiten, satzText, lesen, anlegen, satz, fertig, vorher, gewohnheit };
  root.KU = root.KU || {};
  root.KU.training = api;
  if (inNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
