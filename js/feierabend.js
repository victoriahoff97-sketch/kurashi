// Feierabend-Zettel: am Ende des Arbeitstags aufschreiben, was offen ist. Am nächsten Arbeitstag liegt er morgens da.
// Liegt bei den stuecken: {id: 'fa-' + Tag, art: 'feierabend', tag, text, gelesen: Tag | null}
(function (root) {
  const inNode = typeof module !== 'undefined' && module.exports;
  const mod = n => (inNode ? require('./' + n + '.js') : root.KU[n]);
  const AB = 14, WEIT = 21;

  const arbeitstag = (state, tag) => mod('tagesart').ort(state, tag) !== 'frei';
  const text = (state, tag) => (mod('stuecke').finde(state, 'fa-' + tag) || {}).text || '';
  const schreiben = (state, tag, t, jetzt) => mod('stuecke').speichern(state, { id: 'fa-' + tag, art: 'feierabend', tag, text: String(t).trim(), gelesen: null }, jetzt).state;
  const gelesen = (state, id, tag, jetzt) => mod('stuecke').speichern(state, { id, gelesen: tag }, jetzt).state;

  // Der letzte Zettel, höchstens drei Wochen alt (Urlaub)
  function vonGestern(state, tag) {
    if (!arbeitstag(state, tag)) return null;
    const z = mod('stuecke').liste(state, 'feierabend').filter(x => x.tag < tag && x.text).sort((a, b) => (a.tag < b.tag ? 1 : -1))[0];
    return z && !z.gelesen && mod('zeit').abstand(z.tag, tag) <= WEIT ? z : null;
  }
  const dran = (state, tag, stunde) => arbeitstag(state, tag) && stunde >= AB;

  const api = { AB, text, schreiben, gelesen, vonGestern, dran };
  root.KU = root.KU || {};
  root.KU.feierabend = api;
  if (inNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
