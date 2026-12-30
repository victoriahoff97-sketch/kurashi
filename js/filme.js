// Filme und Serien, die man sehen will. {art: 'film', titel, original, jahr, sorte: 'film' | 'serie' | 'kurz', plan: 'JJJJ' | null, gesehen: Tag | null, sterne, notiz, cover, quelle, quellen, hinweis}
// plan ist das Jahr, in dem man ihn sehen will; quelle der Beitrag, aus dem der Tipp kommt.
(function (root) {
  const inNode = typeof module !== 'undefined' && module.exports;
  const mod = n => (inNode ? require('./' + n + '.js') : root.KU[n]);
  const VON = '2027';

  // Das Jahr, um das es auf der Seite geht: vor 2027 schon das kommende
  const planJahr = heute => (heute.slice(0, 4) < VON ? VON : heute.slice(0, 4));

  function geordnet(state, jahr) {
    const alle = mod('stuecke').liste(state, 'film'), dabei = f => !f.gesehen && f.sorte === 'serie' && !!f.bis, offen = alle.filter(f => !f.gesehen && !dabei(f)).sort((a, b) => a.titel.localeCompare(b.titel, 'de'));
    const vorgenommen = alle.filter(f => f.plan === jahr);
    return {
      dabei: alle.filter(dabei).sort((a, b) => (b.geaendert || 0) - (a.geaendert || 0)),
      plan: offen.filter(f => f.plan === jahr), serien: offen.filter(f => f.plan !== jahr && f.sorte === 'serie'), spaeter: offen.filter(f => f.plan !== jahr && f.sorte !== 'serie'),
      gesehen: alle.filter(f => f.gesehen).sort((a, b) => (a.gesehen < b.gesehen ? 1 : a.gesehen > b.gesehen ? -1 : 0)),
      stand: { gesehen: vorgenommen.filter(f => f.gesehen).length, von: vorgenommen.length },
    };
  }
  const setze = (state, id, felder, jetzt) => mod('stuecke').speichern(state, Object.assign({ id }, felder), jetzt).state;
  const gesehen = (state, id, tag, jetzt) => setze(state, id, { gesehen: tag }, jetzt);

  const api = { planJahr, geordnet, setze, gesehen };
  root.KU = root.KU || {};
  root.KU.filme = api;
  if (inNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
