// Widget-Datei und Widget-Aktionen. Das Android-Widget rechnet nichts: Bei jedem Speichern legt die App
// fertig ab, welche Karten heute und morgen dran sind; Taps im Widget kommen als Aktionen zurück,
// die die App beim nächsten Öffnen anwendet. Reine Funktionen, die Eingabe bleibt unverändert.
(function (root) {
  const inNode = typeof module !== 'undefined' && module.exports;
  const mod = n => (inNode ? require('./' + n + '.js') : root.KU[n]);

  // oeffnet: der Kreis öffnet die App an dieser Stelle (Stoppuhr, Menge fragen, Atemübung) statt gleich abzuhaken
  function karte(state, e, tag) {
    const titel = e.frosch && e.ersterSchritt ? e.ersterSchritt : mod('mini').optionen(state, tag, e.id).mini && e.mini ? (e.weg ? (e.kurz || e.titel) + ': ' + e.mini : e.mini)
      : e.lage && e.lage.phase === 'vorher' && e.vorher ? e.vorher : e.verabredung && e.uhrzeit ? e.uhrzeit + ' ' + e.titel : e.titel;
    const k = { id: e.id, titel, farbe: mod('tracker').farbe(state, e) };
    if (e.frosch || e.menge || e.atmen) k.oeffnet = '#/heute?tun=' + encodeURIComponent(e.id);
    return k;
  }

  // Ein Tag, wie ihn die Heute-Seite zeigt. Steht die Reihe noch nicht fest: wie sie beim Öffnen entstünde (nichts wird gespeichert)
  function tagBauen(state, tag, jetzt) {
    const s = mod('reihe').festschreiben(state, tag, jetzt);
    const offen = mod('batterie').sicht(s, tag).offen;
    // In der Reihenfolge der Heute-Seite; welcher Block gerade dran ist, entscheidet das Widget nach der Uhr
    const karten = [['termin', offen.filter(e => e.verabredung)], ...mod('tagesplan').bloecke(s, tag, offen).map(b => [b.id, [...b.liste.filter(e => !mod('tagesplan').muss(s, e)), ...b.liste.filter(e => mod('tagesplan').muss(s, e))]])]
      .flatMap(([zeit, liste]) => liste.map(e => Object.assign(karte(s, e, tag), { zeit })));
    const t = { beginn: mod('tagesplan').beginn(s, tag), karten, frosch: (offen.find(e => e.frosch) || {}).id || null };
    if (mod('kleines').alle(state).some(x => x.id === 'wasser')) Object.assign(t, { wasser: mod('kleines').an(state, tag, 'wasser'), glaeser: mod('wasser').glaeser(state, tag), glasziel: mod('wasser').ziel(state) });
    return t;
  }

  function baue(state, jetzt) {
    const z = mod('zeit');
    const heute = z.tagUndStunde(jetzt).tag;
    const tage = {};
    for (const tag of [heute, z.plusTage(heute, 1)]) tage[tag] = tagBauen(state, tag, jetzt);
    return { erstellt: jetzt.getTime(), tage };
  }

  // Aktionen: {typ:'erledigt', eintragId, tag, zeit} | {typ:'klein', id, an, glas?, zeit} (glas: so viele Gläser dazu) | {typ:'notiz', text, zeit}; zeit in Millisekunden.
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
        s = mod('treffen').abgehakt(mod('daten').erledigen(s, e.id, wann, mod('mini').optionen(s, tag, e.id)), e.id, tag, wann);
      } else if (a.typ === 'klein') {
        const tag = mod('zeit').tagUndStunde(wann).tag;
        s = a.id === 'wasser' && a.glas > 0 ? mod('wasser').dazu(s, tag, a.glas, wann) : mod('kleines').setzen(s, tag, a.id, a.an, wann);
        // Der Tipp ist älter als das, was inzwischen vom anderen Gerät kam: trotzdem muss der Tag hoch
        const vorher = (state.tage[tag] || {}).geaendert || 0;
        if (s !== state && s.tage[tag] && s.tage[tag].geaendert <= vorher) { s = mod('daten').kopie(s); s.tage[tag].geaendert = vorher + 1; }
      } else if (a.typ === 'notiz') {
        const text = String(a.text || '').trim();
        if (!text) continue;
        s = mod('kopf').ablegen(s, text, { bereich: null }, wann).state;
      }
    }
    return s;
  }

  const api = { baue, anwenden };
  root.KU = root.KU || {};
  root.KU.widgetdaten = api;
  if (inNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
