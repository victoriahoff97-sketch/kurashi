// Training: Workouts mit ihren Übungen, was an welchem Tag dran ist und was davon wirklich geschafft wurde.
// Workout: {art: 'workout', titel, folge, farbe, zaehlt} (zaehlt: false = hakt keine Gewohnheit ab)
//   hakt: Schlüssel einer eigenen Gewohnheit (Hüfte); fehlt = das Training
// Übung: {art: 'uebung', titel, workout, saetze, wdh, gewicht, tage: [0–6], folge}; ohne workout gehört sie zu „Dein Training“ (id '')
// Mal: {art: 'einheit', id: 'tr-<Tag>[-<Workout>]', tag, workout, start, dauer (Minuten), laeuft, saetze: {uebungId: n}, werte, gefuehl, notiz, fertig}
(function (root) {
  const inNode = typeof module !== 'undefined' && module.exports;
  const mod = n => (inNode ? require('./' + n + '.js') : root.KU[n]);
  const FARBEN = ['matcha', 'sora', 'momo', 'yamabuki', 'fuji', 'daidai'];
  const VERGESSEN = 240; // so viele Minuten trainiert niemand: dann fragt die Seite nach der Dauer

  const nachFolge = (a, b) => (a.folge || 0) - (b.folge || 0) || (a.titel < b.titel ? -1 : 1);
  const alle = state => mod('stuecke').liste(state, 'uebung').sort(nachFolge);
  function workouts(state) {
    const l = mod('stuecke').liste(state, 'workout').sort(nachFolge);
    const lose = alle(state).some(u => !l.some(w => w.id === u.workout));
    return (lose ? [...l, { id: '', titel: 'Dein Training' }] : l).map((w, i) => Object.assign({ farbe: FARBEN[i % FARBEN.length] }, w));
  }
  // w: Id eines Workouts, '' = lose Übungen, fehlt = alle
  const uebungen = (state, w) => { const da = new Set(mod('stuecke').liste(state, 'workout').map(x => x.id)); return alle(state).filter(u => w === undefined || (da.has(u.workout) ? u.workout : '') === w); };
  const fuerTag = (state, wtag, w) => uebungen(state, w).filter(u => !(u.tage || []).length || u.tage.includes(wtag));
  const tage = (state, w) => [...new Set(uebungen(state, w).flatMap(u => u.tage || []))].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));

  // Welcher Plan heute zählt: der von heute, sonst der des nächsten Trainingstags
  function dran(state, heute, w) {
    const da = tage(state, w), t = mod('zeit').wochentag(heute);
    for (let i = 0; i < 7; i++) if (da.includes((t + i) % 7)) return (t + i) % 7;
    return t;
  }

  const kennung = (tag, w) => 'tr-' + tag + (w ? '-' + w : '');
  const einheit = (state, tag, w) => mod('stuecke').finde(state, kennung(tag, w));
  const einheiten = state => mod('stuecke').liste(state, 'einheit').filter(x => x.fertig).sort((a, b) => (a.tag < b.tag ? 1 : a.tag > b.tag ? -1 : (b.start || 0) - (a.start || 0)));
  const amTag = (state, tag) => einheiten(state).filter(x => x.tag === tag);
  const laufend = state => mod('stuecke').liste(state, 'einheit').find(x => x.laeuft) || null;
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

  function anlegen(state, liste, wtage, jetzt, w) {
    let s = state, folge = alle(state).reduce((n, u) => Math.max(n, u.folge || 0), 0);
    for (const u of liste) s = mod('stuecke').speichern(s, Object.assign({ art: 'uebung', tage: wtage, folge: ++folge }, w ? { workout: w } : {}, u), jetzt).state;
    return s;
  }
  function workoutSpeichern(state, f, jetzt) {
    const l = mod('stuecke').liste(state, 'workout');
    return mod('stuecke').speichern(state, Object.assign({ art: 'workout' }, f.id ? {} : { folge: l.reduce((n, x) => Math.max(n, x.folge || 0), 0) + 1, farbe: FARBEN[l.length % FARBEN.length] }, f), jetzt);
  }
  const workoutLoeschen = (state, id, jetzt) => uebungen(state, id).reduce((s, u) => mod('stuecke').loeschen(s, u.id, jetzt), mod('stuecke').loeschen(state, id, jetzt));

  // --- Trainieren ---
  // Zweimal dasselbe Workout an einem Tag: das erste bleibt stehen
  function frei(state, id) {
    let n = id;
    for (let i = 2; (mod('stuecke').finde(state, n) || {}).fertig; i++) n = id + '-' + i;
    return n;
  }
  // Ein anderes, das noch läuft, wird dabei verworfen, wenn nichts abgehakt war, sonst beendet
  function starten(state, tag, w, jetzt) {
    const l = laufend(state);
    let s = state;
    if (l) s = Object.values(l.saetze || {}).some(Boolean) ? beenden(s, l.id, jetzt) : mod('stuecke').loeschen(s, l.id, jetzt);
    return mod('stuecke').speichern(s, { id: frei(s, kennung(tag, w)), art: 'einheit', tag, workout: w || '', start: jetzt.getTime(), dauer: null, laeuft: true, fertig: false, saetze: {}, werte: [], gefuehl: null, notiz: '' }, jetzt).state;
  }
  const minuten = (e, jetzt) => Math.max(1, Math.round((jetzt.getTime() - e.start) / 60000));
  // Übung ganz abhaken oder wieder öffnen
  function abhaken(state, id, u, jetzt) {
    const e = mod('stuecke').finde(state, id);
    return e ? mod('stuecke').speichern(state, { id, saetze: Object.assign({}, e.saetze, { [u.id]: (e.saetze || {})[u.id] ? 0 : u.saetze || 1 }) }, jetzt).state : state;
  }

  const gewohnheit = state => { const l = mod('sport').liste(state).filter(e => !e.menge); return l.find(e => e.schluessel === 'training') || l[0] || null; };

  // Festhalten, womit trainiert wurde; was früher als Wert notiert war, behält sein Gewicht von damals
  function werteVon(state, e, saetze) {
    const alt = new Map((e.werte || []).map(w => [w.id, w]));
    const ids = [...alle(state).map(u => u.id), ...alt.keys()].filter((x, i, l) => l.indexOf(x) === i && saetze[x] > 0);
    return ids.map(id => { const u = alt.get(id) || alle(state).find(x => x.id === id); return { id, titel: u.titel, saetze: saetze[id], wdh: u.wdh || '', gewicht: u.gewicht || '' }; });
  }
  const hakt = (state, w) => (w && w.hakt && state.eintraege.find(e => e.aktiv && e.schluessel === w.hakt)) || gewohnheit(state);

  // Der Haken an der Gewohnheit bekommt die Sätze aller Workouts dieses Tages, die zu ihr gehören
  function zurGewohnheit(state, einheit, gefuehl, jetzt) {
    const tag = einheit.tag, l = new Map(mod('stuecke').liste(state, 'workout').map(w => [w.id, w])), zaehlt = x => (l.get(x.workout) || {}).zaehlt !== false;
    if (!zaehlt(einheit)) return state;
    const e = hakt(state, l.get(einheit.workout)), da = amTag(state, tag).filter(x => zaehlt(x) && hakt(state, l.get(x.workout)) === e);
    if (!e || !da.length) return state;
    let s = mod('rhythmus').heuteErledigt(state, e.id, tag) ? state : mod('daten').erledigen(state, e.id, jetzt, { tag });
    const haken = mod('daten').erledigungen(s).find(x => x.eintragId === e.id && x.tag === tag), summe = da.flatMap(x => x.werte || []).reduce((n, w) => n + w.saetze, 0);
    return mod('sport').notieren(s, haken.id, Object.assign(gefuehl === null || gefuehl === undefined ? {} : { danach: gefuehl }, summe ? { saetze: summe } : {}), jetzt);
  }
  function beenden(state, id, jetzt) {
    const e = mod('stuecke').finde(state, id);
    if (!e) return state;
    const s = mod('stuecke').speichern(state, { id, laeuft: false, fertig: true, dauer: minuten(e, jetzt), werte: werteVon(state, e, e.saetze || {}) }, jetzt).state;
    return zurGewohnheit(s, e, null, jetzt);
  }
  // Hinterher geradeziehen: Dauer, Sätze, Gefühl, Notiz
  function nachtragen(state, id, { dauer, saetze, gefuehl = null, notiz = '' }, jetzt) {
    const e = mod('stuecke').finde(state, id), n = Math.round(Number(dauer));
    if (!e) return state;
    const s = mod('stuecke').speichern(state, { id, dauer: n > 0 ? n : null, saetze, werte: werteVon(state, e, saetze), gefuehl, notiz: String(notiz).trim() }, jetzt).state;
    return zurGewohnheit(s, e, gefuehl, jetzt);
  }
  const verwerfen = (state, id, jetzt) => mod('stuecke').loeschen(state, id, jetzt);

  // So war es beim letzten Mal davor
  function vorher(state, uebungId, tag) {
    for (const x of einheiten(state)) { if (x.tag >= tag) continue; const w = (x.werte || []).find(y => y.id === uebungId); if (w) return Object.assign({ tag: x.tag }, w); }
    return null;
  }
  // Mo–So: was geplant ist und was war
  const woche = (state, heute) => mod('zeit').wochenTage(heute).map(tag => ({ tag, geplant: workouts(state).filter(w => tage(state, w.id).includes(mod('zeit').wochentag(tag))), gemacht: amTag(state, tag) }));

  const api = { VERGESSEN, workouts, workoutSpeichern, workoutLoeschen, uebungen, fuerTag, tage, dran, einheit, einheiten, amTag, laufend, minuten, satzText, lesen, anlegen, starten, abhaken, beenden, nachtragen, verwerfen, vorher, woche, gewohnheit, hakt };
  root.KU = root.KU || {};
  root.KU.training = api;
  if (inNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
