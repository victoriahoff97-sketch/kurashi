// Was heute in Nihongo Techō gelernt wurde, hakt hier die passende Gewohnheit ab. Reine Logik; gelesen wird in nihongo-lesen.js.
// Nihongo Techō hält den Tag in seinen Einstellungen fest: dayHistory[Tag] = [Erledigtes] und dayLog = {date, done, reviews, listenSec}.
// Es zählt nur, was dort unter demselben Datum steht. Nach Mitternacht Gelerntes gehört dort wie hier zum neuen Tag.
(function (root) {
  const inNode = typeof module !== 'undefined' && module.exports;
  const mod = n => (inNode ? require('./' + n + '.js') : root.KU[n]);

  // Welche Gewohnheit gemeint ist: am Schlüssel der Startdaten oder am genauen Titel („Lernschlange · 10 Min“ geht auch)
  const PASST = {
    lernschlange: { schluessel: ['lernschlange'], titel: /^lernschlange(\s*·.*)?$/i },
    listening: { schluessel: ['listening'], titel: /^(listening|hör-?kette|japanisch hören)(\s*·.*)?$/i },
  };

  const meint = (k, e) => PASST[k].schluessel.includes(e.schluessel) || PASST[k].titel.test(e.titel);
  // So viele Karten waren es heute
  const wiederholt = (einst, tag) => { const l = (einst || {}).dayLog; return (l && l.date === tag && l.reviews) || 0; };

  const ganz = (wert, sonst, von, bis) => (Number.isFinite(wert) ? Math.min(bis, Math.max(von, Math.round(wert))) : sonst);
  // Ziel fürs Wiederholen wie in Nihongo Techō: das Tagespensum, sonst die eingestellte Zahl, sonst 25
  function kartenZiel(einst) {
    if (einst.pensum === 'on') {
      const n = einst.pensumSize == null || einst.pensumSize === '' ? 25 : Math.round(Number(einst.pensumSize));
      if (!Number.isFinite(n)) return 25;
      if (n > 0) return ganz(n, 25, 5, 200);
    }
    return ganz((einst.dayGoals || {}).reviews, 25, 5, 200);
  }

  // einst: die Einstellungen aus Nihongo Techō → {lernschlange, listening}
  function geschafft(einst, tag) {
    const e = einst || {};
    const stand = (e.dayHistory || {})[tag];
    const verlauf = Array.isArray(stand) ? stand : [];
    const log = e.dayLog && e.dayLog.date === tag ? e.dayLog : {};
    const hoeren = ganz((e.dayGoals || {}).listenMin, 1, 1, 60) * 60;
    return {
      lernschlange: verlauf.includes('review') || (log.reviews || 0) >= kartenZiel(e),
      listening: verlauf.includes('listen') || !!(log.done || {}).listen || (log.listenSec || 0) >= hoeren,
    };
  }

  // Gab es heute schon einen Haken, auch einen zurückgenommenen? Dann bleibt es, wie es ist, auch auf dem anderen Gerät
  const angefasst = (state, id, tag) => state.erledigt.some(x => x.eintragId === id && x.tag === tag);

  // An einem Tag mit wenig Batterie reichen bei der Lernschlange ein paar Karten
  const reichtKlein = (state, einst, tag, e) => meint('lernschlange', e) && wiederholt(einst, tag) >= mod('mini').kartenReichen(state, tag, e);

  function offene(state, einst, tag) {
    const fertig = geschafft(einst, tag);
    return state.eintraege.filter(e => e.aktiv && e.art === 'gewohnheit' && !(e.ab && e.ab > tag) && !angefasst(state, e.id, tag)
      && (Object.keys(PASST).some(k => fertig[k] && meint(k, e)) || reichtKlein(state, einst, tag, e)));
  }

  // → {state, titel: [neu abgehakt]}; ohne Neues kommt derselbe Zustand zurück
  function abhaken(state, einst, jetzt) {
    const tag = mod('zeit').tagUndStunde(jetzt).tag;
    const neu = offene(state, einst, tag);
    let s = state;
    const fertig = geschafft(einst, tag);
    for (const e of neu) {
      // Klein gemacht, zählt aber ganz
      const opt = Object.keys(PASST).some(k => fertig[k] && meint(k, e)) ? {} : { mini: true, ganz: true };
      // Ein Unterpunkt zählt sonst seine Sammelkarte mit; ist deren Haken heute weggenommen worden, bleibt sie offen
      s = e.gruppe && !angefasst(s, e.gruppe, tag) ? mod('reihe').unterErledigen(s, e.id, jetzt, opt) : mod('daten').erledigen(s, e.id, jetzt, opt);
    }
    return { state: s, titel: neu.map(e => e.titel) };
  }

  const api = { geschafft, offene, abhaken };
  root.KU = root.KU || {};
  root.KU.nihongo = api;
  if (inNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
