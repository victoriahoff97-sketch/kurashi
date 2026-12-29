// Haushalt: wann war etwas zuletzt dran, wann ungefähr wieder. Nutzt die vorhandenen Einträge, zählt und bewertet nichts.
// Dazu gehört, was in einer Sammelkarte steckt oder im selben Bereich liegt und einen Abstand hat.
(function (root) {
  const inNode = typeof module !== 'undefined' && module.exports;
  const mod = n => (inNode ? require('./' + n + '.js') : root.KU[n]);
  const ALLTAG = 7; // was öfter dran ist, steht zugeklappt für sich

  const sammelkarte = state => { const l = state.eintraege.filter(e => e.aktiv && !e.gruppe), k = l.filter(e => state.eintraege.some(x => x.aktiv && x.gruppe === e.id)); return l.find(e => e.schluessel === 'haushalt') || k.find(e => /haushalt/i.test(e.titel)) || k.find(e => e.schluessel !== 'japanisch-lernen') || null; };
  const bereichVon = state => { const k = sammelkarte(state); return k ? k.bereich : (state.einstellungen.bereiche.find(b => /haushalt|zuhause/i.test(b.name)) || {}).id || null; };

  function dazu(state) {
    const karte = sammelkarte(state);
    const bereich = bereichVon(state);
    const fremd = e => e.gruppe && karte && e.gruppe !== karte.id && state.eintraege.some(x => x.id === e.gruppe); // steckt in einer anderen Sammelkarte (Japanisch lernen)
    return state.eintraege.filter(e => e.aktiv && e.art === 'gewohnheit' && !fremd(e) && (e.gruppe || (bereich && e.bereich === bereich && e !== karte)) && (e.alleTage || e.turnus) && !e.zaehler);
  }

  function zeile(state, e, heute) {
    const z = mod('zeit'), letzte = mod('rhythmus').letzte(state, e.id);
    const vor = letzte ? Math.max(0, z.abstand(letzte, heute)) : null;
    let naechstes = null;
    if (e.turnus) naechstes = mod('turnus').kommende(state, e, heute, z.plusTage(heute, 400))[0] || null;
    else if (letzte) naechstes = z.plusTage(letzte, e.alleTage);
    const dran = mod('rhythmus').faellig(state, e, heute);
    return { eintrag: e, letzte, vor, naechstes, stand: letzte === null ? 'nie' : dran ? 'dran' : 'zeit' };
  }

  // dran: am längsten überfällig zuerst · zeit: was als Nächstes kommt zuerst · nie: noch ohne Datum · alltag: öfter als wöchentlich
  function uebersicht(state, heute) {
    const aus = { dran: [], zeit: [], nie: [], alltag: [] };
    for (const e of dazu(state)) { const x = zeile(state, e, heute); aus[!e.turnus && e.alleTage < ALLTAG ? 'alltag' : x.stand].push(x); }
    const quote = x => (x.eintrag.alleTage ? x.vor / x.eintrag.alleTage : 1);
    aus.dran.sort((a, b) => quote(b) - quote(a));
    aus.zeit.sort((a, b) => ((a.naechstes || '9') < (b.naechstes || '9') ? -1 : 1));
    return aus;
  }

  function vorText(n) {
    if (n === null) return 'noch kein Datum';
    if (n === 0) return 'heute';
    if (n === 1) return 'gestern';
    if (n < 14) return 'vor ' + n + ' Tagen';
    if (n < 60) return 'vor ' + Math.round(n / 7) + ' Wochen';
    if (n < 365) return 'vor ' + Math.round(n / 30.4) + ' Monaten';
    return n < 700 ? 'vor einem Jahr' : 'vor ' + Math.round(n / 365) + ' Jahren';
  }

  const ABSTAENDE = [[1, 'jeden Tag'], [7, 'jede Woche'], [14, 'alle 2 Wochen'], [28, 'alle 4 Wochen'], [91, 'alle 3 Monate'], [182, 'alle 6 Monate'], [365, 'einmal im Jahr']];
  const abstandText = n => { const da = ABSTAENDE.find(([t]) => t === n); return da ? da[1] : n === 1 ? 'jeden Tag' : 'alle ' + n + ' Tage'; };

  const zuletzt = (state, id, tag, jetzt) => mod('reihe').zuletztGemacht(state, id, tag, jetzt);

  function neu(state, { titel, alleTage, tag }, jetzt) {
    const karte = sammelkarte(state);
    const r = mod('daten').eintragSpeichern(state, { art: 'gewohnheit', titel, alleTage, bereich: bereichVon(state), gruppe: karte ? karte.id : 'haushalt' }, jetzt);
    return tag ? zuletzt(r.state, r.id, tag, jetzt) : r.state;
  }

  // Vom Brett nehmen. Ein Vorschlag ohne eigenen Eintrag wird dabei als gelöscht gemerkt, sonst stünde er gleich wieder da
  function loeschen(state, { id, titel, alleTage }, jetzt) {
    if (id) return { state: mod('daten').eintragAus(state, id, jetzt), id };
    return mod('daten').eintragSpeichern(state, { art: 'gewohnheit', titel, alleTage, bereich: bereichVon(state), aktiv: false }, jetzt);
  }

  // Steht immer am Notizbrett, auch bevor es je gemacht wurde, außer es wurde gelöscht. Das Muster erkennt dieselbe Sache unter anderem Namen
  const IMMER = [['Vorhänge waschen', 365, /vorh[aä]ng|gardinen/i], ['Bettwäsche wechseln', 14, /bettw[aä]sche|bett.*bezieh/i], ['Fenster putzen', 91, /fenster/i], ['Matratze wenden', 182, /matratze.*(wend|dreh)/i], ['Kissen und Decken waschen', 182, /(kissen|decke).*wasch/i],
    ['Backofen reinigen', 91, /backofen/i], ['Kühlschrank auswischen', 91, /kühlschrank/i], ['Gefrierfach abtauen', 365, /gefrier|abtau/i], ['Spülmaschine reinigen', 91, /spülmaschine/i], ['Waschmaschine reinigen', 91, /waschmaschine/i],
    ['Wasserkocher entkalken', 91, /entkalk|wasserkocher/i], ['Dunstabzug reinigen', 182, /dunstabzug/i], ['Heizkörper abstauben', 182, /heizk/i], ['Rauchmelder prüfen', 365, /rauchmelder/i]];
  const ideen = state => { const da = state.eintraege.filter(e => (e.aktiv && !e.frei) || (!e.aktiv && !e.verworfen && e.art === 'gewohnheit')).map(e => e.titel); return IMMER.filter(([, , m]) => !da.some(x => m.test(x))).map(([t, n]) => [t, n]); };

  // Das Notizbrett: oefter = öfter als einmal im Jahr, Häufiges zuerst; jahr = einmal im Jahr oder seltener; alltag. Feste Reihenfolge, damit man sich zurechtfindet
  function brett(state, heute) {
    const u = uebersicht(state, heute), alle = [...u.dran, ...u.zeit, ...u.nie, ...ideen(state).map(([t, n]) => ({ titel: t, alleTage: n, letzte: null, vor: null, stand: 'nie' }))];
    const t = x => (x.eintrag || {}).turnus, tage = x => (t(x) ? (t(x).art === 'jahr' || (t(x).monate || []).length === 1 ? 365 : t(x).art === 'wochentage' ? 7 * (t(x).jede || 1) : 30) : (x.eintrag || x).alleTage);
    const nr = t => { const i = IMMER.findIndex(([, , m]) => m.test(t)); return i < 0 ? IMMER.length : i; }, titel = x => (x.eintrag ? x.eintrag.titel : x.titel);
    const ordne = l => l.sort((a, b) => tage(a) - tage(b) || nr(titel(a)) - nr(titel(b)) || titel(a).localeCompare(titel(b), 'de'));
    return { oefter: ordne(alle.filter(x => tage(x) < 365)), jahr: ordne(alle.filter(x => tage(x) >= 365)), alltag: u.alltag };
  }

  const api = { brett, uebersicht, vorText, abstandText, ABSTAENDE, zuletzt, neu, loeschen, ideen, sammelkarte };
  root.KU = root.KU || {};
  root.KU.haushalt = api;
  if (inNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
