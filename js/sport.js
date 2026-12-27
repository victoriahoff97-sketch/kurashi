// Sport: wie oft, wie viele Sätze, die letzten Wochen und „Wie war es danach?“.
// eintrag.sport = true | false (fehlt: Training und Laufen aus den Startdaten gelten als Sport)
// eintrag.uebungen, saetzeJe = Plan einer vollen Einheit · haken.saetze = selbst eingetragene Zahl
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
    const ziel = state.ziele.find(x => x.id === e.zielId && x.aktiv && x.mass.art === (e.menge ? 'zahl' : 'anzahl'));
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
      wochen, reihen: Math.max(e.proWoche || 1, ...wochen.map(w => w.anzahl)),
      danach: antworten(alle), letzte: alle,
    };
  }

  // „14 von 17 Mal ging es dir danach besser“: nur, wenn es genug Antworten gibt und es stimmt
  function beweis(state, id) {
    const d = antworten(haken(state, id));
    return d.antworten >= AB_ANTWORTEN && d.besser * 2 > d.antworten ? { besser: d.besser, antworten: d.antworten } : null;
  }

  const api = { istSport, liste, plan, saetze, fragen, notieren, kw, uebersicht, beweis };
  root.KU = root.KU || {};
  root.KU.sport = api;
  if (inNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
