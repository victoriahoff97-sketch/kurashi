// Wieder reinkommen: Lesen, Japanisch, Laufen und Krafttraining kommen nach einer Pause klein zurück, ohne Nachholen und ohne „seit …“.
// Einmal verpasst: das nächste Mal steht oben in der kleinen Variante und zählt ganz. Öfter verpasst oder krank gewesen: die ersten drei Male.
// Ab etwa einer Woche fragt eine Karte, immer nur zu einer Sache; die anderen langen Pausen ruhen so lange.
// Alles ergibt sich aus den Haken. Gemerkt wird nur die Antwort auf die Karte: eintrag.wieder = {wahl: 'heute' | 'morgen' | 'ruht', tag, bis}
// Krank: einstellungen.krank = {am, liste: [{von, bis: Tag | null}]}; diese Tage gelten nicht als verpasst, und bis auf Termine ruht alles.
(function (root) {
  const inNode = typeof module !== 'undefined' && module.exports;
  const mod = n => (inNode ? require('./' + n + '.js') : root.KU[n]);

  const ARTEN = [['lesen', /^lesen\b/i], ['japanisch-lernen', /^japanisch/i], ['laufen', /^(laufen|joggen)\b/i], ['training', /^krafttraining/i]];
  const MALE = 3;
  const LANG_TAGE = 7;
  const RUHE_TAGE = 7;
  const RUECKBLICK = 60;

  // --- Krank ---
  const zeiten = state => (state.einstellungen.krank || {}).liste || [];
  const krankAm = (state, tag) => zeiten(state).find(k => k.von <= tag && (!k.bis || tag <= k.bis)) || null;
  const istKrank = (state, tag) => !!krankAm(state, tag);
  function krankSchreiben(state, liste, jetzt) {
    const s = mod('daten').kopie(state);
    s.einstellungen.krank = { am: jetzt.getTime(), liste };
    s.einstellungen.geaendert = jetzt.getTime();
    return s;
  }
  // Was sich mit der neuen Zeit überschneidet, geht in ihr auf
  function krankMelden(state, von, jetzt) {
    const heute = mod('zeit').tagUndStunde(jetzt).tag, ab = von && von < heute ? von : heute;
    const alt = zeiten(state), dabei = alt.filter(k => !k.bis || k.bis >= ab);
    return krankSchreiben(state, [...alt.filter(k => !dabei.includes(k)), { von: dabei.reduce((m, k) => (k.von < m ? k.von : m), ab), bis: null }], jetzt);
  }
  // Heute ist man wieder da; am selben Tag wieder abgemeldet heißt: verklickt
  function gesund(state, jetzt) {
    const gestern = mod('zeit').plusTage(mod('zeit').tagUndStunde(jetzt).tag, -1);
    return krankSchreiben(state, zeiten(state).map(k => (k.bis ? k : { von: k.von, bis: gestern })).filter(k => k.von <= k.bis), jetzt);
  }

  // --- Welche Gewohnheiten? ---
  const platz = e => { const i = ARTEN.findIndex(([k]) => e.schluessel === k); return i >= 0 ? i : ARTEN.findIndex(([, m]) => m.test(e.titel)); };
  const gemeint = e => e.aktiv && e.art === 'gewohnheit' && !e.gruppe && !e.weg && !e.zaehler && !e.nurNachtragen && platz(e) >= 0;
  const liste = (state, tag) => state.eintraege.filter(e => gemeint(e) && !mod('ruhe').ruht(state, e, tag)).sort((a, b) => platz(a) - platz(b));

  // Wie oft war es zwischen zwei Tagen dran, die beiden selbst und Krankheitstage nicht mitgerechnet?
  function verpasst(state, e, von, bis, fuer) {
    const z = mod('zeit'), tage = [];
    for (let t = z.plusTage(von, 1); t < bis; t = z.plusTage(t, 1)) if (!istKrank(state, t)) tage.push(t);
    const mal = e.turnus ? (e.turnus.art === 'wochentage' && (e.turnus.jede || 1) === 1 ? tage.filter(t => (e.turnus.tage || []).includes(z.wochentag(t)) && !fuer.has(t)).length : 0)
      : Math.floor(e.proWoche ? (tage.length * e.proWoche) / 7 : tage.length / (e.alleTage || 1));
    return { mal, tage: tage.length };
  }

  // {klein: so viele kleine Male kommen noch, lang: war es eine lange Pause?, letzte}
  function lage(state, e, tag) {
    const z = mod('zeit'), max = (a, b) => (a > b ? a : b);
    const haken = mod('daten').erledigungen(state).filter(x => x.eintragId === e.id && x.tag < tag), fuer = new Set(haken.map(x => x.fuer).filter(Boolean));
    const alle = [...new Set(haken.map(x => x.tag))].sort();
    const stichtag = state.einstellungen.neustart ? z.plusTage(state.einstellungen.neustart, -1) : '';
    if (!alle.length) return { klein: 0, lang: false, letzte: null }; // noch nie gemacht: das ist kein Wiederkommen
    const beginn = [e.ab, e.turnus && e.turnus.seit, stichtag, z.plusTage(tag, -RUECKBLICK)].reduce((m, x) => max(m, x || ''), '');
    let vor = max(beginn, alle[0]), klein = 0, lang = false;
    for (const t of [...alle.filter(x => x > vor), tag]) {
      const p = verpasst(state, e, vor, t, fuer), krank = zeiten(state).some(k => k.von < t && (k.bis || t) > vor);
      klein = Math.max(klein, p.mal > 1 || krank ? MALE : p.mal);
      lang = p.mal > 1 && p.tage >= LANG_TAGE;
      if (t !== tag) klein = Math.max(0, klein - 1);
      vor = t;
    }
    return { klein, lang, letzte: alle[alle.length - 1] };
  }

  const hatMini = e => !!(e.mini && e.mini.trim());
  const istKlein = (state, tag, id) => { const e = state.eintraege.find(x => x.id === id); return !!e && hatMini(e) && gemeint(e) && !mod('ruhe').ruht(state, e, tag) && lage(state, e, tag).klein > 0; };
  // Stehen in ihrem Abschnitt oben
  const oben = (state, tag) => new Set(liste(state, tag).filter(e => hatMini(e) && lage(state, e, tag).klein > 0).map(e => e.id));

  // {frage: Eintrag | null, ruht: Menge von ids}
  function plan(state, tag) {
    const r = mod('rhythmus'), lange = istKrank(state, tag) ? [] : liste(state, tag).filter(e => lage(state, e, tag).lang);
    const wahl = e => (!e.wieder ? null : e.wieder.wahl === 'ruht' ? (tag < e.wieder.bis ? 'ruht' : null) : e.wieder.tag === tag ? e.wieder.wahl : null);
    const dabei = lange.filter(e => wahl(e) === 'heute' || r.heuteErledigt(state, e.id, tag));
    const frage = dabei.length ? null : lange.find(e => !wahl(e) && !((state.tage[tag] || {}).nicht || []).includes(e.id) && r.faellig(state, e, tag)) || null;
    return { frage, ruht: new Set(lange.filter(e => e !== frage && !dabei.includes(e)).map(e => e.id)) };
  }

  function antworten(state, id, wahl, jetzt) {
    const tag = mod('zeit').tagUndStunde(jetzt).tag;
    return mod('daten').eintragSpeichern(state, { id, wieder: { wahl, tag, bis: wahl === 'ruht' ? mod('zeit').plusTage(tag, RUHE_TAGE) : null } }, jetzt).state;
  }

  // So oft war es in diesem Jahr schon da
  const geschafft = (state, id, tag) => new Set(mod('daten').gezaehlt(state).filter(x => x.eintragId === id && x.tag.slice(0, 4) === tag.slice(0, 4)).map(x => x.tag)).size;

  const api = { istKrank, krankAm, krankMelden, gesund, gemeint, liste, lage, istKlein, oben, plan, antworten, geschafft };
  root.KU = root.KU || {};
  root.KU.wieder = api;
  if (inNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
