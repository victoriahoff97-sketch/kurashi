// Schritte und Läufe aus Health Connect (Android): was daraus folgt. Reines Rechnen, geholt wird in ui-gesundheit.js.
// Ab 10.000 Schritten kommt der Haken, ein Lauf hakt das Laufen ab, mit km. Es kommt nur etwas dazu: was von Hand
// eingetragen oder zurückgenommen wurde, bleibt so. haken.lauf = km, die von hier kamen; weicht haken.menge davon ab,
// hat jemand die Menge geändert, dann bleibt sie stehen.
(function (root) {
  const inNode = typeof module !== 'undefined' && module.exports;
  const mod = n => (inNode ? require('./' + n + '.js') : root.KU[n]);

  const ABSTAND = 5 * 60000; // so oft höchstens nachsehen
  const GENUG = 10000;
  const LAUFTAGE = 7;
  const KURZ = 5 * 60000; // kürzer war es ein Versehen
  const SCHNELL = 30; // km/h: darüber stimmt die Strecke nicht

  // Der Tag beginnt um 4 Uhr; die Hülle bekommt fertige Zeitpunkte
  function zeiten(jetzt) {
    const z = mod('zeit'), heute = z.tagUndStunde(jetzt).tag, gestern = z.plusTage(heute, -1);
    const ab = tag => mod('wanikani').tagesbeginn(tag).getTime();
    return { heute, gestern, abHeute: ab(heute), abGestern: ab(gestern), abLaeufe: ab(z.plusTage(heute, 1 - LAUFTAGE)) };
  }

  const zahl = n => (typeof n === 'number' && Number.isFinite(n) && n >= 0 ? n : null);

  // Uhr und Handy können denselben Lauf melden: überschneiden sich zwei, bleibt der mit der längeren Strecke
  function einzeln(laeufe) {
    const aus = [];
    for (const l of laeufe.slice().sort((a, b) => (b.km || 0) - (a.km || 0) || (b.bis - b.von) - (a.bis - a.von))) if (!aus.some(x => l.von < x.bis && x.von < l.bis)) aus.push(l);
    return aus.sort((a, b) => a.von - b.von);
  }

  // Antwort der Hülle → {am, tag, heute, gestern, laeufe: [{von, bis, km, tag}]}; null = unbrauchbar.
  // alt: der letzte Stand. Ein Lauf behält seinen Tag, auch wenn das Handy inzwischen in einer anderen Zeitzone ist
  function lesen(antwort, z, jetzt, alt) {
    if (!antwort || typeof antwort !== 'object' || antwort.fehler) return null;
    const s = antwort.schritte || {}, bekannt = (alt && alt.laeufe) || [];
    const laeufe = (Array.isArray(antwort.laeufe) ? antwort.laeufe : [])
      .filter(l => l && zahl(l.von) && zahl(l.bis) && l.bis - l.von >= KURZ && l.von <= jetzt.getTime())
      .map(l => {
        const km = Math.round((zahl(l.meter) || 0) / 10) / 100, da = bekannt.find(x => l.von < x.bis && x.von < l.bis);
        return { von: l.von, bis: l.bis, km: km >= 0.1 && km / ((l.bis - l.von) / 3600000) <= SCHNELL ? km : null, tag: da ? da.tag : mod('zeit').tagUndStunde(new Date(l.von)).tag };
      });
    return { am: jetzt.getTime(), tag: z.heute, heute: zahl(s.heute), gestern: zahl(s.gestern), laeufe: einzeln(laeufe) };
  }

  const gewohnheiten = state => state.eintraege.filter(e => e.aktiv && e.art === 'gewohnheit' && !e.zaehler);
  const schritteEintrag = state => { const g = gewohnheiten(state); return g.find(e => e.id === 'start-schritte') || g.find(e => /10[.\s]?000\s*schritte/i.test(e.titel)) || null; };
  const laufEintrag = state => { const g = gewohnheiten(state); return g.find(e => e.schluessel === 'laufen') || g.find(e => /^\s*(laufen|joggen)\b/i.test(e.titel)) || null; };

  const kennung = (e, tag) => 'hc-' + e.id + '-' + tag;
  // Vor einem Neuanfang (startdaten.js) und vor dem Beginn der Gewohnheit wird nichts nachgetragen
  function darf(state, e, tag) {
    const W = mod('wanikani'), neu = W.neuanfang(state);
    return !(e.ab && tag < e.ab) && !(neu && tag < mod('zeit').tagUndStunde(new Date(neu)).tag) && !W.angefasst(state, e.id, tag);
  }

  function haken(state, e, tag, jetzt, menge) {
    const W = mod('wanikani');
    let s = W.abhaken(state, e.id, tag, kennung(e, tag), jetzt, { menge });
    // Die Sammelkarte darüber zählt mit, wie beim Abhaken von Hand (reihe.js)
    const ueber = e.gruppe && s.eintraege.find(x => x.id === e.gruppe);
    if (ueber && !W.angefasst(s, ueber.id, tag)) s = W.abhaken(s, ueber.id, tag, kennung(ueber, tag), jetzt);
    return s;
  }

  const inKm = e => /^\s*(km|kilometer)\b/i.test(e.menge || '');

  function laufTag(state, e, tag, laeufe, jetzt) {
    const km = inKm(e) ? Math.round(laeufe.reduce((n, l) => n + (l.km || 0), 0) * 10) / 10 || null : null;
    if (darf(state, e, tag)) {
      const s = haken(state, e, tag, jetzt, km);
      s.erledigt.find(x => x.eintragId === e.id && x.tag === tag && !x.geloescht).lauf = km;
      return s;
    }
    const da = state.erledigt.filter(x => x.eintragId === e.id && x.tag === tag && !x.geloescht);
    const mein = da.find(x => x.id === kennung(e, tag) && 'lauf' in x && (x.menge ?? null) === x.lauf);
    if (!mein) return state;
    // Auf einem anderen Gerät inzwischen von Hand eingetragen: das geht vor, sonst zählten die km doppelt
    const felder = da.length > 1 ? { geloescht: true } : km && km > (mein.lauf || 0) ? { menge: km, lauf: km } : null;
    if (!felder) return state;
    const s = mod('daten').kopie(state), x = s.erledigt.find(y => y.id === mein.id);
    Object.assign(x, felder, { geaendert: (x.geaendert || 0) + 1 });
    return s;
  }

  // → {state, titel: [neu abgehakt]}; state bleibt derselbe, wenn nichts dazukommt
  function anwenden(state, stand, jetzt) {
    let s = state;
    const titel = [], merke = (e, neu, still) => { if (neu !== s) { s = neu; if (!still && !titel.includes(e.titel)) titel.push(e.titel); } };
    const schritte = schritteEintrag(state), lauf = laufEintrag(state);
    if (schritte) for (const [tag, n] of [[mod('zeit').plusTage(stand.tag, -1), stand.gestern], [stand.tag, stand.heute]]) if (n >= GENUG && darf(s, schritte, tag)) merke(schritte, haken(s, schritte, tag, jetzt));
    if (lauf) for (const tag of [...new Set(stand.laeufe.map(l => l.tag))]) {
      const neu = laufTag(s, lauf, tag, stand.laeufe.filter(l => l.tag === tag), jetzt);
      merke(lauf, neu, neu.erledigt.some(x => x.id === kennung(lauf, tag) && x.geloescht));
    }
    return { state: s, titel };
  }

  const api = { ABSTAND, GENUG, zeiten, lesen, schritteEintrag, laufEintrag, anwenden };
  root.KU = root.KU || {};
  root.KU.gesundheit = api;
  if (inNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
