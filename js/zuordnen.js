// Zuordnen: Gehört ein Gedanke zu einer Reise oder einem Projekt? Verglichen werden die Namen, nichts verlässt das Gerät.
// „Einreise London klären“ → Projekt „London mit … planen“ oder Reise „London“. Projekte gehen vor, denn ihre Schritte stehen auf Heute.
(function (root) {
  const inNode = typeof module !== 'undefined' && module.exports;
  const mod = n => (inNode ? require('./' + n + '.js') : root.KU[n]);

  // Wörter, die in vielen Namen stehen und nichts verraten
  const LEER = new Set(('reise reisen urlaub kurztrip trip ausflug wochenende projekt projekte planen planung buchen kaufen machen bauen einbauen erneuern reparieren reparatur anmelden vorbereiten organisieren ' +
    'termin neue neuer neues neuen alte alten kleine kleiner große großer eine einen einer eines nächste nächsten unser unsere meine jahr monat januar februar märz april juni juli august september oktober november dezember ' +
    'nach oder über unter beim fertig aufräumen streichen schreiben reduzieren kilo gewicht').split(' '));
  const woerter = t => String(t || '').toLowerCase().split(/[^\p{L}]+/u).filter(Boolean);
  // „London mit Lena planen“: wer mitkommt, sagt nichts über das Thema
  // und nur Hauptwörter zählen: „überweisen“ verbindet nichts. Steht alles klein da, gelten alle Wörter
  const gross = t => { const l = t.split(/[^\p{L}]+/u).filter(w => /^\p{Lu}/u.test(w)); return l.length ? l.join(' ') : t; };
  const kern = (titel, mindestens) => woerter(gross(titel.replace(/\smit\s.*$/iu, ' '))).filter(w => w.length >= mindestens && !LEER.has(w));

  function gleich(wort, k) {
    if (wort === k || wort === k + 's' || wort === k + 'n') return true;
    if (k.length >= 5 && wort.startsWith(k)) return !/^(?:isch|er)/.test(wort.slice(k.length)); // Japanreise ja, Japanisch nein
    if (k.length >= 5 && wort.endsWith(k)) return true;
    return wort.length >= 5 && !LEER.has(wort) && (k.startsWith(wort) || k.endsWith(wort)); // Klima ↔ Klimaanlage
  }

  // Mögliche Orte, der passendste zuerst: [{art: 'projekt' | 'reise', id, name}]
  function passend(state, titel, heute) {
    const text = woerter(titel);
    const wert = (name, mindestens) => [...new Set(kern(name, mindestens))].reduce((n, k) => n + (text.some(w => gleich(w, k)) ? k.length : 0), 0);
    const g = mod('projekte').geordnet(state);
    return [
      ...[...g.laeuft, ...g.ideen].map(p => ({ art: 'projekt', id: p.id, name: p.titel, wert: wert(p.titel, 5) + 0.5 })),
      ...mod('reisen').geordnet(state, heute).kommend.map(r => ({ art: 'reise', id: r.id, name: r.titel, wert: wert(r.titel, 3) })),
    ].filter(x => x.wert >= 1).sort((a, b) => b.wert - a.wert).map(({ art, id, name }) => ({ art, id, name }));
  }

  // Ein neuer Gedanke. x: {titel, termin, frist, uhrzeit} aus kopf.js
  function ablegen(state, x, ziel, jetzt) {
    if (ziel.art === 'reise') return mod('reisen').dazu(state, ziel.id, 'vorher', x.titel, jetzt);
    const vorher = new Set(state.eintraege.map(e => e.id));
    const s = mod('projekte').schrittDazu(state, ziel.id, x.titel, jetzt), neu = s.eintraege.find(e => !vorher.has(e.id));
    return x.termin && neu ? mod('daten').eintragSpeichern(s, Object.assign({ id: neu.id, termin: x.termin }, x.frist ? { frist: true, vorlauf: mod('daten').FRIST_VORLAUF } : {}), jetzt).state : s;
  }
  // Ein Termin mit Uhrzeit bleibt ein Termin; mit Tag geht es nur in ein Projekt, die Liste der Reise kennt keine Tage
  const erlaubt = (x, ziele) => (x.uhrzeit ? [] : x.termin ? ziele.filter(z => z.art === 'projekt') : ziele);

  // Lose To-dos, die schon da sind und wohl irgendwo hingehören: [{eintrag, ziel}]
  function vorschlaege(state, heute) {
    return mod('projekte').freie(state).filter(e => !e.bleibtFrei).map(e => ({ eintrag: e, ziel: erlaubt(e, passend(state, e.titel, heute))[0] })).filter(x => x.ziel);
  }
  function verschieben(state, id, ziel, jetzt) {
    const e = state.eintraege.find(x => x.id === id);
    if (ziel.art === 'projekt') return mod('projekte').holen(state, ziel.id, id, jetzt);
    return mod('daten').eintragAus(mod('reisen').dazu(state, ziel.id, 'vorher', e.titel, jetzt), id, jetzt);
  }
  const soLassen = (state, id, jetzt) => mod('daten').eintragSpeichern(state, { id, bleibtFrei: true }, jetzt).state;

  const api = { passend, erlaubt, ablegen, vorschlaege, verschieben, soLassen };
  root.KU = root.KU || {};
  root.KU.zuordnen = api;
  if (inNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
