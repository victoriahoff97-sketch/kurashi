// Wo ein Film oder eine Serie läuft: im Abo enthalten bei einem der vier Dienste. Am Film: stream: ['netflix', …], streamAuch und leihen: Namen anderer Anbieter,
// streamStand: Tag der Abfrage, streamLink: Seite bei JustWatch. Die Angaben holt tools/streaming.mjs, von Hand geht es im Fenster des Films.
(function (root) {
  const inNode = typeof module !== 'undefined' && module.exports;
  const feld = (farbe, innen) => '<svg viewBox="0 0 24 24" aria-hidden="true"><rect width="24" height="24" rx="6" fill="' + farbe + '"/>' + innen + '</svg>';
  const DIENSTE = [
    ['netflix', 'Netflix', feld('#141414', '<path fill="#b1060f" d="M7.500 4.500h3v15h-3zM13.500 4.500h3v15h-3z"/><path fill="#e50914" d="M7.500 4.500h3.100l5.900 15h-3.100z"/>')],
    ['prime', 'Prime Video', feld('#1a6fe0', '<path fill="#fff" d="M9 5.500l6.500 3.700L9 12.900z"/><path fill="none" stroke="#fff" stroke-width="1.700" stroke-linecap="round" stroke-linejoin="round" d="M5 15.600c4 3.200 9.800 3.200 13.700.300M16.300 15.200l2.700.400-.700 2.600"/>')],
    ['crunchyroll', 'Crunchyroll', feld('#f47521', '<path fill="none" stroke="#fff" stroke-width="2.200" stroke-linecap="round" d="M5.200 13.800a7 7 0 1 1 13.500-3.600"/><path fill="#fff" fill-rule="evenodd" d="M13.400 8.300a5.400 5.400 0 1 0 5.300 6.500 2.700 2.700 0 1 1-3.300-5.900 5.300 5.300 0 0 0-2-.600z"/>')],
    ['apple', 'Apple TV', feld('#000', '<path fill="#fff" d="M7.300 9.300c.700 0 1.200-.500 2-.500.700 0 1.400.400 1.800 1-1.500.900-1.300 3 .300 3.600-.400 1.100-1.200 2.300-2.100 2.300-.700 0-.900-.400-1.800-.400s-1.100.400-1.800.400C4.500 15.700 3.300 13.500 3.300 11.900c0-1.900 1.200-3 2.400-3 .700 0 1.200.400 1.600.400zM8.900 6.200c0 1.200-.900 2-1.800 2C7 7.100 7.900 6.200 8.900 6.200z"/><path fill="none" stroke="#fff" stroke-width="1.500" stroke-linecap="round" stroke-linejoin="round" d="M13.600 8v6.200c0 .900.500 1.300 1.500 1.200M12.400 10h2.700M16.600 10l1.900 5.300 1.900-5.300"/>')],
  ];
  // Nur das Abo selbst; „Amazon Channel“ und „Apple TV channel“ kosten extra und zählen als andere Anbieter
  const NAMEN = { netflix: /^netflix/i, prime: /^amazon prime video/i, crunchyroll: /^crunchyroll$/i, apple: /^apple tv(\+| plus)?$/i };
  const dienst = name => Object.keys(NAMEN).find(k => NAMEN[k].test(String(name).trim())) || null;

  // angebote: [{monetizationType, package: {clearName}}]
  function ausAngeboten(angebote) {
    const namen = arten => [...new Set(angebote.filter(a => arten.includes(a.monetizationType)).map(a => a.package.clearName.trim()))], abo = namen(['FLATRATE', 'FLATRATE_AND_BUY', 'FREE', 'ADS']);
    const stream = DIENSTE.map(d => d[0]).filter(k => abo.some(n => dienst(n) === k));
    return { stream, streamAuch: abo.filter(n => !dienst(n) && !/channel$/i.test(n)), leihen: namen(['RENT']).map(n => (/^amazon video/i.test(n) ? 'Amazon' : /^apple tv store/i.test(n) ? 'Apple TV' : null)).filter(Boolean) };
  }

  // Neue Angaben an vorhandene Filme, sonst bleibt alles, wie es ist; Älteres als am Film steht zählt nicht
  const neuer = (da, x) => !!x.streamStand && (da.streamStand || '') < x.streamStand;
  const angaben = x => ({ stream: x.stream || [], streamAuch: x.streamAuch || [], leihen: x.leihen || [], streamStand: x.streamStand, streamLink: x.streamLink || null });
  const zeichen = f => DIENSTE.filter(d => (f.stream || []).includes(d[0]));

  const api = { DIENSTE, dienst, ausAngeboten, neuer, angaben, zeichen };
  root.KU = root.KU || {};
  root.KU.streaming = api;
  if (inNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
