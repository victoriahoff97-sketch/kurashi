// WaniKani: was aus den Antworten der Schnittstelle folgt. Reines Rechnen, geholt wird in ui-wanikani.js.
// Level → erreichte Schritte im Jahresziel, Reviews erledigt → Haken bei der Gewohnheit. Es kommt nur etwas dazu;
// was schon einmal abgehakt und zurückgenommen wurde, bleibt zurückgenommen.
(function (root) {
  const inNode = typeof module !== 'undefined' && module.exports;
  const mod = n => (inNode ? require('./' + n + '.js') : root.KU[n]);

  const ABSTAND = 10 * 60000; // so oft höchstens nachsehen
  const ALT = 3 * 3600000; // danach steht lieber keine Zahl da als eine falsche
  const GENUG = 100; // so viele Reviews an einem Tag reichen, auch wenn noch welche warten
  const FRUEHESTENS = 3600000; // Reviews kommen erst Stunden nach der Lektion: was gleich beim Anlegen entsteht, ist keins

  // Zugangsschlüssel von WaniKani haben immer diese Form
  const schluesselOk = t => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(String(t || '').trim());

  // Aus /user und /summary nur das, was gebraucht wird: Level, Pause und je Stunde die Zahl der Reviews
  function lesen(user, summary, jetzt) {
    const u = (user && user.data) || {}, s = (summary && summary.data) || {};
    if (!(u.level >= 1) || !Array.isArray(s.reviews)) return null;
    return { am: jetzt.getTime(), level: u.level, pause: !!u.current_vacation_started_at,
      stunden: s.reviews.map(r => ({ ab: Date.parse(r.available_at), n: (r.subject_ids || []).length })).filter(r => r.n && r.ab) };
  }

  // So viele Reviews warten jetzt; null = nicht bekannt
  function offen(stand, jetzt) {
    const t = jetzt.getTime();
    if (!stand || !Array.isArray(stand.stunden) || Math.abs(t - stand.am) > ALT) return null;
    return stand.stunden.reduce((n, r) => n + (r.ab <= t ? r.n : 0), 0);
  }

  // Der Tag beginnt um 4 Uhr, wie überall in Kurashi
  function tagesbeginn(tag) {
    const [j, m, t] = tag.split('-').map(Number);
    return new Date(j, m - 1, t, mod('zeit').TAGESBEGINN);
  }

  // /review_statistics?updated_after=<Tagesbeginn>: wie viel wurde heute beantwortet?
  // Je Kanji, Radikal oder Wort eine Zeile; was am selben Tag zweimal drankommt, zählt einmal.
  // Ein zurückgesetztes Level ändert die Zeilen auch, dann stehen sie aber auf null.
  function gemacht(antwort, tag) {
    const ab = tagesbeginn(tag).getTime();
    return ((antwort && antwort.data) || []).filter(x => {
      const d = x.data || {}, wann = Date.parse(x.data_updated_at);
      const antworten = ['meaning_correct', 'meaning_incorrect', 'reading_correct', 'reading_incorrect'].reduce((n, k) => n + (d[k] || 0), 0);
      return wann >= ab && antworten > 0 && !(wann - Date.parse(d.created_at) < FRUEHESTENS);
    }).length;
  }
  // Geschafft: alles weg und etwas getan, oder genug getan. In der Pause wartet nie etwas, da sagt die Null nichts
  const geschafft = (stand, anzahl, jetzt) => anzahl >= GENUG || (anzahl > 0 && !stand.pause && offen(stand, jetzt) === 0);

  const vonWanikani = e => e.schluessel === 'wk-reviews' || /wani\s?kani/i.test(e.titel) || /^https?:\/\/(www\.)?wanikani\.com(\/|$)/i.test(e.link || '');

  // Die Gewohnheit für die Reviews. Eine eigene für neue Lektionen ist nicht gemeint
  function gewohnheit(state) {
    const da = state.eintraege.filter(e => e.aktiv && e.art === 'gewohnheit' && !e.zaehler && vonWanikani(e) && !/lektion|lesson/i.test(e.titel));
    return da.find(e => e.schluessel === 'wk-reviews') || da.find(e => /review/i.test(e.titel)) || da[0] || null;
  }

  // Nach einem Neuanfang (startdaten.js) sind alle Haken gelöscht. Das hat niemand von Hand zurückgenommen.
  // Ein zurückgeholter Tag merkt sich seinen echten Neuanfang (sicherung.js)
  const neuanfang = state => Math.max(0, ...Object.values(state.tage).map(t => (t.zurueck !== undefined ? t.zurueck : t.neuanfang || 0)));
  const angefasst = (state, id, tag) => { const ab = neuanfang(state); return state.erledigt.some(x => x.eintragId === id && (!tag || x.tag === tag) && (!x.geloescht || (x.geaendert || 0) > ab)); };

  // „Level 22 fertig“ ist geschafft, wenn Level 23 läuft; ein Schritt „Level 22“ schon mit Level 22
  function schritte(state) {
    const ziele = new Set(state.ziele.filter(z => z.aktiv && /wani\s?kani/i.test(z.titel)).map(z => z.id));
    return state.eintraege.filter(e => e.aktiv && e.art === 'schritt' && (/^wk:\d+$/.test(e.schluessel || '') || ziele.has(e.zielId) || /wani\s?kani/i.test(e.titel)))
      .map(e => { const m = /\blevel\s*(\d+)/i.exec(e.titel); return m && { e, ab: Number(m[1]) + (/fertig|geschafft|abgeschlossen|beendet/i.test(e.titel) ? 1 : 0) }; }).filter(Boolean);
  }
  const erreicht = (state, level) => schritte(state).filter(x => level >= x.ab && !angefasst(state, x.e.id)).map(x => x.e);

  // Fehlt der Haken für heute noch, und hat ihn heute auch niemand weggenommen?
  function hakenFehlt(state, tag) {
    const e = gewohnheit(state);
    return e && !(e.ab && tag < e.ab) && !angefasst(state, e.id, tag) ? e : null;
  }

  // Zwei Geräte haken dasselbe ab: gleiche Kennung, dann bleibt es ein Haken. Als Zeit gilt der Tagesbeginn,
  // damit alles, was von Hand geändert wurde, beim Abgleich neuer ist.
  function abhaken(state, id, tag, kennung, jetzt, opt = {}) {
    const s = mod('daten').erledigen(state, id, jetzt, Object.assign({ tag }, opt));
    const x = s.erledigt.find(y => y.eintragId === id && y.tag === tag && !y.geloescht);
    if (!s.erledigt.some(y => y.id === kennung)) x.id = kennung;
    x.geaendert = Math.max(tagesbeginn(tag).getTime(), neuanfang(s) + 1);
    return s;
  }

  // An einem Tag mit wenig Batterie reichen ein paar Karten; der Haken ist dann klein gemacht, zählt aber ganz
  function reichtKlein(state, anzahl, tag) {
    const e = gewohnheit(state);
    return !!e && anzahl >= mod('mini').kartenReichen(state, tag, e);
  }

  // → {state, schritte: [Titel], gewohnheit: Titel | null}; state bleibt derselbe, wenn nichts dazukommt
  function anwenden(state, { level, fertig, klein }, tag, jetzt) {
    let s = state;
    const opt = klein && !fertig ? { mini: true, ganz: true } : {};
    const neu = erreicht(state, level);
    for (const e of neu) s = abhaken(s, e.id, tag, 'wk-' + e.id, jetzt);
    const g = fertig || klein ? hakenFehlt(s, tag) : null;
    if (g) {
      s = abhaken(s, g.id, tag, 'wk-' + g.id + '-' + tag, jetzt, opt);
      // Die Sammelkarte darüber zählt mit, wie beim Abhaken von Hand (reihe.js)
      const ueber = g.gruppe && s.eintraege.find(e => e.id === g.gruppe);
      if (ueber && !angefasst(s, ueber.id, tag)) s = abhaken(s, ueber.id, tag, 'wk-' + ueber.id + '-' + tag, jetzt, opt);
    }
    return { state: s, schritte: neu.map(e => e.titel), gewohnheit: g ? g.titel : null };
  }

  const api = { ABSTAND, schluesselOk, lesen, offen, tagesbeginn, gemacht, geschafft, reichtKlein, gewohnheit, schritte, erreicht, hakenFehlt, anwenden, abhaken, angefasst, neuanfang };
  root.KU = root.KU || {};
  root.KU.wanikani = api;
  if (inNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
