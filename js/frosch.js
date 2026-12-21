// Frösche: gefühlte gegen echte Zeit. Zählt jede Erledigung, bei der die Stoppuhr lief.
(function (root) {
  const inNode = typeof module !== 'undefined' && module.exports;
  const daten = () => (inNode ? require('./daten.js') : root.KU.daten);

  function statistik(state) {
    const mit = daten().erledigungen(state).filter(e => e.echtMin != null);
    const summeEcht = mit.reduce((n, e) => n + e.echtMin, 0);
    const summeGefuehlt = mit.reduce((n, e) => n + (e.gefuehltMin || 0), 0);
    return { anzahl: mit.length, schnittEcht: mit.length ? Math.round(summeEcht / mit.length) : null, summeGefuehlt, summeEcht };
  }

  const api = { statistik };
  root.KU = root.KU || {};
  root.KU.frosch = api;
  if (inNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
