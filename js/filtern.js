// Filtern und Suchen auf den Sammelseiten: Filme, Erleben, Bücher. Reine Logik, der Knopf dazu steht in ui-filter.js.
// Eine Auswahl ist {suche, …}; leere Werte heißen „egal“. Jede Liste von Möglichkeiten ist [[wert, Text mit Anzahl], …].
(function (root) {
  const inNode = typeof module !== 'undefined' && module.exports;
  const mod = n => (inNode ? require('./' + n + '.js') : root.KU[n]);

  const flach = t => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss');
  // Jedes Wort muss irgendwo vorkommen
  function passtText(suche, ...felder) {
    const w = flach(suche).split(/\s+/).filter(Boolean), t = felder.map(flach).join(' ');
    return w.every(x => t.includes(x));
  }
  const aktiv = wahl => Object.values(wahl).some(w => String(w || '').trim() !== '');
  const mitZahl = (liste, wert, text, passt) => { const n = liste.filter(passt).length; return n ? [[wert, text + ' · ' + n]] : []; };

  // --- Filme: wo läuft es? ---
  // JustWatch TV ist nur das Verzeichnis selbst, kein Dienst, bei dem man etwas hat
  const anbieter = f => [...mod('streaming').zeichen(f).map(d => d[1]), ...(f.streamAuch || []).filter(n => !/^justwatch/i.test(n))];
  // 'abo' bei einem Streamingdienst, 'leihen' nur einzeln zu bezahlen, 'keins' nirgends, 'offen' noch nicht nachgesehen oder im Verzeichnis nicht gefunden
  function lage(f) {
    if (anbieter(f).length) return 'abo';
    if ((f.leihen || []).length) return 'leihen';
    return f.streamStand && f.streamLink ? 'keins' : 'offen';
  }
  const woPasst = (f, wo) => !wo || (wo === 'ohne' ? ['leihen', 'keins'].includes(lage(f)) : wo === 'vier' ? mod('streaming').zeichen(f).length > 0 : wo.startsWith('bei:') ? anbieter(f).includes(wo.slice(4)) : lage(f) === wo);
  const filmPasst = (f, { suche = '', wo = '', sorte = '' } = {}) => woPasst(f, wo) && (!sorte || (f.sorte || 'film') === sorte) && passtText(suche, f.titel, f.original, f.notiz, f.fazit, f.jahr);
  function wege(liste) {
    const eigene = mod('streaming').DIENSTE.map(d => d[1]), namen = [...new Set(liste.flatMap(anbieter))], rang = n => (eigene.includes(n) ? eigene.indexOf(n) : 99);
    namen.sort((a, b) => rang(a) - rang(b) || a.localeCompare(b, 'de'));
    return [...mitZahl(liste, 'abo', 'Bei einem Streamingdienst', f => woPasst(f, 'abo')), ...mitZahl(liste, 'vier', '\u2003Netflix, Prime, Crunchyroll, Apple', f => woPasst(f, 'vier')), ...namen.flatMap(n => mitZahl(liste, 'bei:' + n, '\u2003' + n, f => woPasst(f, 'bei:' + n))),
      ...mitZahl(liste, 'ohne', 'Bei keinem Streamingdienst', f => woPasst(f, 'ohne')), ...mitZahl(liste, 'leihen', '\u2003Nur zum Leihen', f => woPasst(f, 'leihen')), ...mitZahl(liste, 'offen', 'Noch nicht bekannt', f => woPasst(f, 'offen'))];
  }

  // --- Erleben: wo ist es? wo: 'Frankfurt, Hochstraße 48'; viertel: 'Bahnhofsviertel, Sachsenhausen' bei mehreren Läden ---
  const stadt = x => String(x.wo || '').split(',')[0].trim();
  const viertel = x => String(x.viertel || '').split(',').map(t => t.trim()).filter(Boolean);
  const ortPasst = (x, ort) => { if (!ort) return true; if (ort === '-') return !stadt(x); const [s, v] = ort.split('|'); return stadt(x) === s && (!v || (v === '-' ? !viertel(x).length : viertel(x).includes(v))); };
  const erlebnisPasst = (x, { suche = '', sorte = '', ort = '' } = {}) => ortPasst(x, ort) && (!sorte || x.sorte === sorte) && passtText(suche, x.titel, x.wo, x.viertel, x.notiz, x.fazit);
  function orte(liste) {
    const l = liste.filter(x => x.sorte !== 'rezept'), zahl = s => l.filter(x => stadt(x) === s).length;
    const staedte = [...new Set(l.map(stadt).filter(Boolean))].sort((a, b) => zahl(b) - zahl(a) || a.localeCompare(b, 'de'));
    return [...staedte.flatMap(s => {
      const v = [...new Set(l.filter(x => stadt(x) === s).flatMap(viertel))].sort((a, b) => a.localeCompare(b, 'de'));
      return [...mitZahl(l, s, s, x => ortPasst(x, s)), ...v.flatMap(n => mitZahl(l, s + '|' + n, '\u2003' + n, x => ortPasst(x, s + '|' + n))), ...(v.length ? mitZahl(l, s + '|-', '\u2003Stadtteil offen', x => ortPasst(x, s + '|-')) : [])];
    }), ...mitZahl(l, '-', 'Ohne Ort', x => ortPasst(x, '-'))];
  }
  // Für die Karte: Name und so viel Adresse, wie bekannt ist
  const kartenAdresse = x => (x.sorte === 'rezept' || !stadt(x) ? null : 'https://www.google.com/maps/search/?' + new URLSearchParams({ api: '1', query: [x.titel, x.adresse, x.wo].filter(Boolean).join(', ') }));

  // --- Bücher ---
  const SPRACHEN = [['DE', 'Deutsch'], ['EN', 'Englisch'], ['JA', 'Japanisch']];
  const sprache = b => (['EN', 'JA'].includes(b.sprache) ? b.sprache : 'DE');
  const buchStand = b => (b.stand === 'gelesen' || b.stand === 'laeuft' || b.stand === 'abgebrochen' ? b.stand : 'stapel');
  const buchPasst = (b, { suche = '', art = '', sprache: s = '', stand = '', onleihe = '' } = {}) => (!onleihe || mod('onleihe').lage(b) === onleihe) && (!art || (art === 'hoeren') === !!b.hoeren) && (!s || sprache(b) === s) && (!stand || buchStand(b) === stand) && passtText(suche, b.titel, b.autor, b.notiz);

  const zaehle = (liste, werte, passt) => werte.flatMap(([w, t]) => mitZahl(liste, w, t, x => passt(x, w)));

  const api = { flach, passtText, aktiv, anbieter, lage, filmPasst, wege, stadt, viertel, erlebnisPasst, orte, kartenAdresse, SPRACHEN, sprache, buchStand, buchPasst, zaehle };
  root.KU = root.KU || {};
  root.KU.filtern = api;
  if (inNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
