// Anfangen leicht machen: ein erster Schritt unter 30 Sekunden für Aufgaben, die liegen geblieben sind,
// und die Tageszeit, in die ein Eintrag gehört.
// eintrag.tageszeit = 'morgen' | 'tag' (egal wann, früher „mittags“) | 'abend' | fehlt = nach dem Titel
(function (root) {
  const inNode = typeof module !== 'undefined' && module.exports;
  const mod = n => (inNode ? require('./' + n + '.js') : root.KU[n]);

  const ZEITEN = [['morgen', 'Morgens'], ['tag', 'Egal wann'], ['abend', 'Abends']];
  const LIEGT_TAGE = 7;
  const ALLGEMEIN = 'Alles bereitlegen, was du dafür brauchst';

  // Der erste Treffer gilt, deshalb steht Genaueres vor Allgemeinem
  const SCHRITTE = [
    [/ja oder nein/i, 'Aus dem Bauch entscheiden: ja oder nein'],
    [/waschmaschine/i, 'Waschmaschine aufmachen'],
    [/wäsche(?!tisch)/i, 'Wäschekorb zur Maschine tragen'],
    [/katzenklo/i, 'Schaufel und Beutel holen'],
    [/küche(?!nmüll|nfront)/i, 'Ein Teil wegräumen'],
    [/müll|plastik raus/i, 'Einen Beutel zuknoten'],
    [/saugen/i, 'Staubsauger holen'],
    [/putzen|wischen|reinigen|abstauben|polieren/i, 'Lappen nass machen'],
    [/ordnung|aufräumen/i, 'Einen leeren Korb holen'],
    [/lernschlange|reviews|wanikani/i, 'App öffnen und eine Karte machen'],
    [/genki|lernen/i, 'Buch auf der richtigen Seite aufschlagen'],
    [/lesen/i, 'Buch in die Hand nehmen'],
    [/laufen|joggen|spazier/i, 'Schuhe anziehen'],
    [/training|kraft|yoga|dehnen/i, 'Matte ausrollen'],
    [/hautpflege/i, 'Ins Bad gehen und Haare zusammenbinden'],
    [/whatsapp|geburtstag|schreiben|erfragen/i, 'Chat öffnen'],
    [/anruf|ausmachen|vereinbaren|einladen/i, 'Nummer raussuchen'],
    [/papierkram|brief|unterlagen/i, 'Den obersten Brief in die Hand nehmen'],
    [/buchen|raussuchen|prüfen/i, 'Die Seite dazu öffnen'],
    [/kaufen|besorgen|geschenk/i, 'Auf die Einkaufsliste schreiben'],
  ];
  const TITEL_ZEIT = [
    ['morgen', /\bmorgens\b|morgenroutine|katzenklo|vitamin|tablette|medikament/i],
    ['abend', /\blesen\b|hautpflege|abend/i],
  ];

  function ersterSchritt(e) {
    if (e.ersterSchritt && e.ersterSchritt.trim()) return e.ersterSchritt.trim();
    const t = SCHRITTE.find(([muster]) => muster.test(e.titel));
    return t ? t[1] : e.art === 'mensch' ? 'Chat öffnen' : ALLGEMEIN;
  }

  function tageszeit(e) {
    if (ZEITEN.some(([id]) => id === e.tageszeit)) return e.tageszeit;
    const t = TITEL_ZEIT.find(([, muster]) => muster.test(e.titel));
    return t ? t[0] : 'tag';
  }

  const nachTageszeit = liste => { const i = e => ZEITEN.findIndex(([id]) => id === tageszeit(e)); return liste.map((e, k) => [e, k]).sort((a, b) => i(a[0]) - i(b[0]) || a[1] - b[1]).map(x => x[0]); };

  // Der erste Schritt für eine Aufgabe, die seit Tagen liegt oder überfällig ist; ohne passenden Vorschlag keiner
  function liegtSchritt(e, tag) {
    if (e.art !== 'aufgabe' && e.art !== 'schritt') return null;
    if (!e.ueberfaellig && !(e.erstellt && mod('zeit').abstand(e.erstellt, tag) >= LIEGT_TAGE)) return null;
    const t = ersterSchritt(e);
    return t === ALLGEMEIN ? null : t;
  }

  const api = { ZEITEN, ersterSchritt, tageszeit, nachTageszeit, liegtSchritt };
  root.KU = root.KU || {};
  root.KU.anfang = api;
  if (inNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
