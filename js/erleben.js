// Erleben: was man ausprobieren will. {art: 'erlebnis', sorte: 'essen' | 'ausflug' | 'rezept', titel, wo, gang: 'herzhaft' | 'suess' | 'drink' (nur Rezepte), quelle: Beitrag, cover: Bild, notiz, gemacht: Tag | null}
(function (root) {
  const inNode = typeof module !== 'undefined' && module.exports;
  const mod = n => (inNode ? require('./' + n + '.js') : root.KU[n]);
  const SORTEN = [['essen', 'Essen gehen'], ['ausflug', 'Unternehmen'], ['rezept', 'Kochen und backen']];
  const GAENGE = [['herzhaft', 'Herzhaft'], ['suess', 'Süß'], ['drink', 'Drinks']];

  const flach = t => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  // offen je Sorte nach Namen, Gemachtes zusammen, neuestes zuerst; suche und gang gelten nur für die Rezepte
  function geordnet(state, { suche = '', gang = '' } = {}) {
    const alle = mod('stuecke').liste(state, 'erlebnis'), offen = alle.filter(x => !x.gemacht).sort((a, b) => a.titel.localeCompare(b.titel, 'de')), w = flach(suche).split(/\s+/).filter(Boolean);
    const passt = x => (!gang || x.gang === gang) && w.every(t => flach(x.titel + ' ' + (x.notiz || '')).includes(t));
    return {
      essen: offen.filter(x => x.sorte === 'essen'), ausflug: offen.filter(x => x.sorte === 'ausflug'), rezept: offen.filter(x => x.sorte === 'rezept' && passt(x)),
      rezepte: offen.filter(x => x.sorte === 'rezept').length, gemacht: alle.filter(x => x.gemacht).sort((a, b) => (a.gemacht < b.gemacht ? 1 : a.gemacht > b.gemacht ? -1 : 0)),
    };
  }
  const gemacht = (state, id, tag, jetzt) => mod('stuecke').speichern(state, { id, gemacht: tag }, jetzt).state;

  // Worum es in einem geteilten Beitrag wohl geht
  function ratenAus(text) {
    if (/\b(zutaten|ingredients?|rezept|recipe|tbsp|tsp|\d+ ?g )/i.test(text)) return 'rezept';
    if (/📍|\brestaurant|caf[eé]\b|foodspot|foodguide|brunch/i.test(text)) return 'essen';
    return /\b(movie|film|serie|series|anime|netflix|kino|cinema|horror)/i.test(text) ? 'film' : null;
  }

  const api = { SORTEN, GAENGE, geordnet, gemacht, ratenAus };
  root.KU = root.KU || {};
  root.KU.erleben = api;
  if (inNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
