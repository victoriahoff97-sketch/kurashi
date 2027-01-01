// Körpermaße in cm: {art: 'masse', tag, bauch, po, schenkel}, eine Messung je Tag. Verglichen wird mit der ersten.
(function (root) {
  const inNode = typeof module !== 'undefined' && module.exports;
  const mod = n => (inNode ? require('./' + n + '.js') : root.KU[n]);

  const STELLEN = [['bauch', 'Bauch', ''], ['po', 'Po', ''], ['schenkel', 'Oberschenkel', 'in der Mitte gemessen']];
  const alle = state => mod('stuecke').liste(state, 'masse').sort((a, b) => (a.tag < b.tag ? 1 : -1)); // neueste zuerst
  const zahl = t => { const n = Math.round(Number(String(t ?? '').trim().replace(',', '.')) * 10) / 10; return n > 0 && n < 300 ? n : null; };

  function speichern(state, tag, werte, jetzt) {
    const neu = Object.fromEntries(STELLEN.map(([id]) => [id, zahl(werte[id])]));
    if (!Object.values(neu).some(Boolean)) return state;
    const da = alle(state).find(x => x.tag === tag);
    return mod('stuecke').speichern(state, Object.assign({ id: da ? da.id : 'masse-' + tag, art: 'masse', tag }, neu), jetzt).state;
  }

  // Je Stelle der letzte Wert; anders: Unterschied zur ersten Messung, null solange es nur eine gibt
  function zeilen(state) {
    const l = alle(state);
    return STELLEN.map(([id, name, wo]) => {
      const mit = l.filter(x => x[id]);
      return { id, name, wo, wert: mit.length ? mit[0][id] : null, anders: mit.length > 1 ? Math.round((mit[0][id] - mit[mit.length - 1][id]) * 10) / 10 : null };
    });
  }

  const api = { STELLEN, alle, speichern, zeilen };
  root.KU = root.KU || {};
  root.KU.masse = api;
  if (inNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
