// Sport: wie oft, wie viele Sätze, die letzten Wochen und „Wie war es danach?“.
// eintrag.sport = true | false (fehlt: Training und Laufen aus den Startdaten gelten als Sport)
// eintrag.uebungen, saetzeJe = Plan einer vollen Einheit · haken.saetze = selbst eingetragene Zahl
// eintrag.tageEgal = true: bewusst ohne feste Tage · eintrag.tageAusPlan: Tage des Übungsplans, als sie zuletzt übernommen wurden
// haken.danach = 1 besser | 0 gleich | -1 schlechter | null = nicht gefragt werden | fehlt = noch offen
(function (root) {
  const inNode = typeof module !== 'undefined' && module.exports;
  const mod = n => (inNode ? require('./' + n + '.js') : root.KU[n]);

  const VON_SELBST = ['training', 'laufen'];
  const UEBUNGEN = 6;
  const SAETZE_JE = 3;
  const WOCHEN = 6;
  const AB_ANTWORTEN = 3;

  const istSport = e => !!e.aktiv && e.art === 'gewohnheit' && (e.sport === undefined ? VON_SELBST.includes(e.schluessel) : !!e.sport);
  const liste = state => state.eintraege.filter(istSport);
  const plan = e => ({ uebungen: e.uebungen || UEBUNGEN, saetzeJe: e.saetzeJe || SAETZE_JE });

  // --- Feste Tage ---
  // Nur „2× pro Woche“ sagt nicht, wann: solcher Sport steht nicht von selbst da, die Heute-Seite fragt einmal nach den Tagen
  const wartet = e => istSport(e) && e.proWoche > 0 && e.proWoche < 7 && !e.turnus && !e.weg && !e.gruppe && !e.tageEgal;
  const ohneTage = state => state.eintraege.filter(wartet);

  // Die fest hinterlegten Tage gelten ab hier, nicht erst ab dem Tag, an dem ein Gerät sie einträgt:
  // sonst fehlt am Montag der verpasste Sonntag
  const FEST_SEIT = '2026-12-27';

  function tageFelder(e, tage, heute) {
    if (e.weg) return { proWoche: tage.length, weg: Object.assign({}, e.weg, { tage: tage.slice(), tageAb: heute }) };
    // Ohne Spielraum: Nachholen am Tag danach (turnus.js) zählt für das verpasste Mal, nicht schon für das nächste
    return { proWoche: null, alleTage: null, tageEgal: false, immer: false, spielraum: 0, darfAusfallen: false, turnus: { art: 'wochentage', tage: tage.slice(), seit: heute } };
  }

  // tage: [0–6], leer oder null = egal wann, dann gilt wieder das Wochensoll
  function tageSetzen(state, id, tage, jetzt) {
    const e = finde(state, id);
    if (!e) return state;
    const felder = tage && tage.length ? tageFelder(e, tage, mod('zeit').tagUndStunde(jetzt).tag) : { tageEgal: true };
    return mod('daten').eintragSpeichern(state, Object.assign({ id }, felder), jetzt).state;
  }

  // Das Training übernimmt die Tage aus dem Übungsplan, und noch einmal, wenn der sich ändert.
  // Ohne Plan gelten die fest hinterlegten Tage (so gewünscht); selbst Gewähltes bleibt.
  // Läuft auf jedem Gerät von selbst. Deshalb steht hier nicht die Uhrzeit: am selben Tag kommt überall dasselbe heraus,
  // und was jemand wirklich selbst eingestellt hat, ist immer neuer.
  const FEST = { training: [2, 4, 6], laufen: [3, 5, 0] };
  function ausPlan(state, jetzt) {
    const t = mod('training'), e = t.gewohnheit(state);
    const tage = [1, 2, 3, 4, 5, 6, 0].filter(d => t.workouts(state).some(w => w.zaehlt !== false && !w.hakt && t.tage(state, w.id).includes(d)));
    if (!tage.length && e && e.schluessel === 'training' && wartet(e)) tage.push(...FEST.training);
    const plan = tage.join(',');
    const neu = [];
    if (e && plan && plan !== e.tageAusPlan && !(e.tageAusPlan === undefined && (e.turnus || e.tageEgal))) neu.push([e, tage, { tageAusPlan: plan }]);
    const lauf = ohneTage(state).find(x => x.schluessel === 'laufen');
    if (lauf) neu.push([lauf, FEST.laufen, {}]);
    // Am 28.12. eingetragen: der Sonntag davor gehört dazu
    const spaet = state.eintraege.find(x => istSport(x) && x.schluessel === 'laufen' && x.turnus && x.turnus.seit === '2026-12-28' && String(x.turnus.tage) === String(FEST.laufen));
    if (spaet) neu.push([spaet, FEST.laufen, {}]);
    if (!neu.length) return state;
    const s = mod('daten').kopie(state), heute = mod('zeit').tagUndStunde(jetzt).tag;
    for (const [x, d, dazu] of neu) Object.assign(finde(s, x.id), tageFelder(x, d, d === FEST.laufen && heute > FEST_SEIT ? FEST_SEIT : heute), dazu, { geaendert: (x.geaendert || 0) + 1 + Math.max(0, mod('zeit').abstand('2026-01-01', heute)) });
    return s;
  }

  // Sätze einer Einheit; Sport mit eigener Menge (km) hat keine. Die Mini-Variante zählt als eine Übung.
  function saetze(e, haken) {
    if (e.menge) return null;
    const p = plan(e);
    return haken.saetze ?? (haken.mini ? 1 : p.uebungen) * p.saetzeJe;
  }

  const finde = (state, id) => state.eintraege.find(e => e.id === id);

  // Heute geschaffter Sport, zu dem die Antwort noch fehlt
  const fragen = (state, tag) => mod('daten').erledigungen(state).filter(x => x.tag === tag && x.danach === undefined)
    .map(haken => ({ haken, eintrag: finde(state, haken.eintragId) })).filter(x => x.eintrag && istSport(x.eintrag));

  function notieren(state, hakenId, felder, jetzt) {
    const s = mod('daten').kopie(state);
    const x = s.erledigt.find(y => y.id === hakenId);
    if (!x) return state;
    if ('danach' in felder) x.danach = felder.danach;
    if ('saetze' in felder) x.saetze = felder.saetze;
    x.geaendert = jetzt.getTime();
    return s;
  }

  // Kalenderwoche: die Woche gehört zu dem Jahr, in dem ihr Donnerstag liegt
  function kw(tag) {
    const z = mod('zeit');
    const donnerstag = z.plusTage(z.montag(tag), 3);
    return Math.floor(z.abstand(donnerstag.slice(0, 4) + '-01-01', donnerstag) / 7) + 1;
  }

  const rund = n => Math.round(n * 10) / 10;
  const haken = (state, id) => mod('daten').gezaehlt(state).filter(x => x.eintragId === id).sort((a, b) => (a.tag < b.tag ? 1 : -1));

  function antworten(alle) {
    const n = w => alle.filter(x => x.danach === w).length;
    const d = { besser: n(1), gleich: n(0), schlechter: n(-1) };
    d.antworten = d.besser + d.gleich + d.schlechter;
    return d;
  }

  function uebersicht(state, id, heute) {
    const z = mod('zeit');
    const e = finde(state, id);
    const alle = haken(state, id);
    const ziel = state.ziele.find(x => x.id === e.zielId && x.aktiv && x.mass.art === (e.menge ? 'zahl' : 'anzahl')
      && alle.every(h => mod('daten').zaehltFuerZiel(state, x, h.tag))); // „1 von 100“ nur, wenn alles davon fürs Ziel zählt
    const dieseWoche = z.montag(heute);
    // Nie Wochen vor dem ersten Mal zeigen: die wären nur leer
    const erste = alle.length ? z.montag(alle[alle.length - 1].tag) : dieseWoche;
    const wochen = [];
    for (let i = WOCHEN - 1; i >= 0; i--) {
      const montag = z.plusTage(dieseWoche, -7 * i);
      if (montag < erste) continue;
      const bis = z.plusTage(montag, 6);
      wochen.push({ montag, kw: kw(montag), anzahl: alle.filter(x => x.tag >= montag && x.tag <= bis).length });
    }
    return {
      eintrag: e, anzahl: alle.length, ziel: ziel && !e.menge ? ziel.mass.ziel : null, mengenZiel: ziel && e.menge ? ziel.mass.ziel : null,
      saetze: e.menge ? null : alle.reduce((n, x) => n + saetze(e, x), 0),
      menge: e.menge ? rund(alle.reduce((n, x) => n + (Number(x.menge) || 0), 0)) : null, einheit: e.menge || null,
      wochen, reihen: Math.max(e.proWoche || (e.turnus && e.turnus.tage && e.turnus.tage.length) || 1, ...wochen.map(w => w.anzahl)),
      danach: antworten(alle), letzte: alle,
    };
  }

  // „14 von 17 Mal ging es dir danach besser“: nur, wenn es genug Antworten gibt und es stimmt
  function beweis(state, id) {
    const d = antworten(haken(state, id));
    return d.antworten >= AB_ANTWORTEN && d.besser * 2 > d.antworten ? { besser: d.besser, antworten: d.antworten } : null;
  }

  const api = { wartet, ohneTage, tageSetzen, ausPlan, istSport, liste, plan, saetze, fragen, notieren, kw, uebersicht, beweis };
  root.KU = root.KU || {};
  root.KU.sport = api;
  if (inNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
