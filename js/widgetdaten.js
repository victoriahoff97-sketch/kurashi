// Widget-Datei und Widget-Aktionen. Das Android-Widget rechnet nichts: Bei jedem Speichern legt die App
// fertig ab, welche Karten heute und morgen dran sind; Taps im Widget kommen als Aktionen zurück,
// die die App beim nächsten Öffnen anwendet. Reine Funktionen, die Eingabe bleibt unverändert.
(function (root) {
  const inNode = typeof module !== 'undefined' && module.exports;
  const mod = n => (inNode ? require('./' + n + '.js') : root.KU[n]);

  const karte = (state, e, mini) => ({
    id: e.id,
    titel: e.frosch && e.ersterSchritt ? e.ersterSchritt : mini && e.mini ? e.mini : e.titel,
    farbe: mod('tracker').farbe(state, e),
  });

  function baue(state, jetzt) {
    const z = mod('zeit');
    const heute = z.tagUndStunde(jetzt).tag;
    const morgen = z.plusTage(heute, 1);
    const nachId = new Map(state.eintraege.map(e => [e.id, e]));
    const tage = {};
    // heute: die festgelegte Reihe (fehlt sie, wie sie beim Öffnen entstünde); morgen: Vorschau, nichts festgeschrieben
    const heuteState = state.tage[heute] && state.tage[heute].festgelegt ? state : mod('reihe').festschreiben(state, heute, jetzt);
    const fest = (st, tag) => mod('reihe').termine(st, tag).map(e => (e.lage.phase === 'vorher' && e.vorher ? Object.assign({}, e, { titel: e.vorher }) : e.verabredung && e.uhrzeit ? Object.assign({}, e, { titel: e.uhrzeit + ' ' + e.titel }) : e));
    const offen = [...fest(heuteState, heute), ...mod('reihe').offeneReihe(heuteState, heute)];
    tage[heute] = {
      karten: offen.map(e => karte(state, e, mod('mini').istMiniKarte(heuteState, heute, e.id))),
      frosch: (offen.find(e => e.frosch) || {}).id || null,
    };
    const vorschau = [...fest(state, morgen), ...mod('reihe').baue(state, morgen).map(id => nachId.get(id)).filter(Boolean)];
    tage[morgen] = { karten: vorschau.map(e => karte(state, e, mod('ruhe').istVoll(state, morgen))), frosch: (vorschau.find(e => e.frosch) || {}).id || null };
    return { erstellt: jetzt.getTime(), tage };
  }

  // Aktionen: {typ:'erledigt', eintragId, tag, zeit} | {typ:'notiz', text, zeit}; zeit in Millisekunden.
  function anwenden(state, aktionen, jetzt) {
    if (!Array.isArray(aktionen)) return state;
    let s = state;
    for (const a of aktionen) {
      if (!a || typeof a !== 'object') continue;
      const wann = Number.isFinite(a.zeit) ? new Date(a.zeit) : jetzt;
      if (a.typ === 'erledigt') {
        const e = s.eintraege.find(x => x.id === a.eintragId);
        if (!e || !e.aktiv) continue;
        const tag = mod('zeit').tagUndStunde(wann).tag;
        s = mod('daten').erledigen(s, e.id, wann, { mini: mod('mini').istMiniKarte(s, tag, e.id) });
      } else if (a.typ === 'notiz') {
        const text = String(a.text || '').trim();
        if (!text) continue;
        s = mod('daten').eintragSpeichern(s, { art: 'aufgabe', titel: text, bereich: null }, wann).state;
      }
    }
    return s;
  }

  const api = { baue, anwenden };
  root.KU = root.KU || {};
  root.KU.widgetdaten = api;
  if (inNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
