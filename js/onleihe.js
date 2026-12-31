// Was es bei der Onleihe Hessen gibt. Am Buch: onleihe: [{art: 'lesen' | 'hoeren', sprache: 'DE' | 'EN', id, titel, frei, ab: Tag | null, warten}], onleiheStand: Tag der Abfrage.
// Die Angaben kommen mit der Aktualisierungsdatei (Kurashi-Start-Onleihe.json). Wer gerade ausgeliehen hat, ändert sich täglich, deshalb steht der Tag immer dabei.
(function (root) {
  const inNode = typeof module !== 'undefined' && module.exports;
  const SEITE = 'https://hessen.onleihe.de/search';
  const SPRACHEN = { DE: 'Deutsch', EN: 'Englisch', JA: 'Japanisch' };

  const neuer = (da, x) => !!x.onleiheStand && (da.onleiheStand || '') < x.onleiheStand;
  const angaben = x => ({ onleihe: x.onleihe || [], onleiheStand: x.onleiheStand });
  // Das Buch zu einer Angabe: aus dem Leseplan (buch: 'lr-…') oder aus den Startdaten
  const finde = (state, x) => (state.stuecke || []).find(y => y.art === 'buch' && !y.geloescht && y.id === (x.buch || 'start-' + x.schluessel)) || null;

  const sprache = b => (['EN', 'JA'].includes(b.sprache) ? b.sprache : 'DE');
  // So, wie es geplant ist: gelesen oder gehört, in dieser Sprache. Hörbücher haben oft keine Sprache am Buch stehen, dann Deutsch
  const passt = (b, o) => (o.art === 'hoeren') === !!b.hoeren && o.sprache === sprache(b);
  // 'da' wie geplant, 'anders' nur in anderer Sprache oder Form, 'nicht' gibt es dort nicht, 'offen' noch nicht nachgesehen
  const lage = b => (!b.onleiheStand ? 'offen' : !(b.onleihe || []).length ? 'nicht' : b.onleihe.some(o => passt(b, o)) ? 'da' : 'anders');
  // Wie geplant zuerst
  const liste = b => [...(b.onleihe || [])].sort((x, y) => Number(passt(b, y)) - Number(passt(b, x)));

  const link = o => SEITE + '/mediadetail?' + new URLSearchParams({ productId: o.id });
  const suche = b => SEITE + '?' + new URLSearchParams({ searchTerm: b.titel });
  const name = o => (o.art === 'hoeren' ? 'Hörbuch' : 'eBook') + ' auf ' + (SPRACHEN[o.sprache] || o.sprache);
  // Stand der Abfrage; ist der Tag vorbei, an dem es zurückkommen sollte, weiß man es nicht mehr
  function verleih(o, heute, datum) {
    if (o.frei) return 'frei';
    const n = o.warten ? o.warten + (o.warten === 1 ? ' Vormerkung' : ' Vormerkungen') : null;
    return ['ausgeliehen', o.ab && o.ab > heute ? 'voraussichtlich wieder ab ' + datum(o.ab) : null, n].filter(Boolean).join(', ');
  }

  const api = { neuer, angaben, finde, passt, lage, liste, link, suche, name, verleih };
  root.KU = root.KU || {};
  root.KU.onleihe = api;
  if (inNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
