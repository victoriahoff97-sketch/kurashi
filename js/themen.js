// Monatsthemen: Name, Akzentfarbe (Token aus der Nihongo-Techō-Palette) und kleine Bilder.
// Tracker bleiben immer Kreise; das Thema zeigt sich nur in Farbe und Bildern am Rand.
// Im Januar-Start hat nur „Galaxie“ Bilder, die anderen folgen.
(function (root) {
  const liste = [
    { id: 'galaxie', name: 'Galaxie', monat: 1, akzent: 'ai' },
    { id: 'schnee-tee', name: 'Schnee & Tee', monat: 2, akzent: 'cha' },
    { id: 'fruehlingsgarten', name: 'Frühlingsgarten', monat: 3, akzent: 'matcha' },
    { id: 'kirschbluete', name: 'Kirschblüte', monat: 4, akzent: 'sakura' },
    { id: 'blumenwiese', name: 'Blumenwiese', monat: 5, akzent: 'yamabuki' },
    { id: 'regenzeit', name: 'Regenzeit & Hortensien', monat: 6, akzent: 'fuji' },
    { id: 'meer', name: 'Meer', monat: 7, akzent: 'sora' },
    { id: 'sommerfest', name: 'Sommerfest', monat: 8, akzent: 'shu' },
    { id: 'mondnacht', name: 'Mondnacht', monat: 9, akzent: 'murasaki' },
    { id: 'herbstwald', name: 'Herbstwald & Kürbis', monat: 10, akzent: 'daidai' },
    { id: 'lesecafe', name: 'Lesecafé', monat: 11, akzent: 'budo' },
    { id: 'winterlichter', name: 'Winterlichter', monat: 12, akzent: 'yamabuki' },
  ];

  const vorschlag = monat => liste[Number(monat.slice(5, 7)) - 1].id;
  const finde = id => liste.find(t => t.id === id) || liste[0];

  const f = v => 'style="fill:var(' + v + ')"';
  const stern = (x, y, r) => '<path d="M' + x + ' ' + (y - r) + ' L' + (x + r * .28) + ' ' + (y - r * .28) + ' L' + (x + r) + ' ' + y + ' L' + (x + r * .28) + ' ' + (y + r * .28) + ' L' + x + ' ' + (y + r) + ' L' + (x - r * .28) + ' ' + (y + r * .28) + ' L' + (x - r) + ' ' + y + ' L' + (x - r * .28) + ' ' + (y - r * .28) + 'Z" ' + f('--ai-soft') + '/>';
  const punkt = (x, y, r, c) => '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" ' + f(c) + '/>';
  const mond = (x, y, r) => punkt(x, y, r, '--fuji-soft') + punkt(x + r * .5, y - r * .4, r * .88, '--paper');

  // Winterlichter: Draht als Kurve, warme Lichter mit weichem Hof, die leise funkeln
  const kette = (x0, y0, cx, cy, x1, y1, n, farben, start) => {
    let s = '<path d="M' + x0 + ' ' + y0 + ' Q' + cx + ' ' + cy + ' ' + x1 + ' ' + y1 + '" style="fill:none;stroke:var(--ink-2);stroke-opacity:.45;stroke-width:1"/>';
    for (let i = 1; i <= n; i++) {
      const u = i / (n + 1), v = 1 - u;
      const x = +(v * v * x0 + 2 * u * v * cx + u * u * x1).toFixed(1), y = +(v * v * y0 + 2 * u * v * cy + u * u * y1).toFixed(1);
      const c = farben[(i + start) % farben.length];
      s += '<g class="funkeln" style="animation-delay:' + (((i + start) * 0.7) % 3.2).toFixed(1) + 's">' +
        '<circle cx="' + x + '" cy="' + (y + 4) + '" r="6.5" style="fill:var(' + c + ');fill-opacity:.22"/>' +
        '<ellipse cx="' + x + '" cy="' + (y + 4) + '" rx="2.3" ry="3.2" style="fill:var(' + c + ')"/>' +
        '<rect x="' + (x - 1.2) + '" y="' + (y - 0.2) + '" width="2.4" height="1.6" style="fill:var(--ink-2);fill-opacity:.55"/></g>';
    }
    return s;
  };
  const WARM = ['--yamabuki', '--daidai', '--shu', '--yamabuki', '--matcha'];
  const schnee = pts => pts.map(([x, y, r]) => '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" style="fill:var(--sora-soft)"/>').join('');

  const BILDER = {
    winterlichter: {
      kopf: '<svg viewBox="0 0 150 80" width="150" height="80" aria-hidden="true">' +
        kette(4, 6, 60, 46, 146, 10, 6, WARM, 0) + schnee([[30, 52, 1.6], [92, 62, 1.3], [128, 44, 1.8], [12, 30, 1.2], [70, 72, 1.4]]) + '</svg>',
      fuss: '<svg viewBox="0 0 300 58" width="100%" height="58" preserveAspectRatio="xMidYMax meet" aria-hidden="true">' +
        kette(0, 8, 75, 40, 150, 10, 5, WARM, 1) + kette(150, 10, 225, 42, 300, 8, 5, WARM, 3) +
        schnee([[20, 44, 1.5], [62, 52, 1.2], [110, 46, 1.7], [188, 52, 1.3], [240, 47, 1.6], [282, 40, 1.2]]) + '</svg>',
    },

    galaxie: {
      kopf: '<svg viewBox="0 0 120 70" width="120" height="70" aria-hidden="true">' + mond(88, 30, 16) + punkt(40, 18, 1.6, '--ai') + punkt(60, 44, 1.2, '--fuji') + punkt(112, 58, 1.4, '--ai') + stern(26, 40, 6) + '</svg>',
      fuss: '<svg viewBox="0 0 300 58" width="100%" height="58" preserveAspectRatio="xMidYMax meet" aria-hidden="true">' +
        punkt(40, 32, 13, '--ai-soft') + '<ellipse cx="40" cy="32" rx="22" ry="5" style="fill:none;stroke:var(--ai);stroke-opacity:.35;stroke-width:2"/>' +
        mond(250, 26, 15) + punkt(100, 16, 1.6, '--ai') + punkt(130, 44, 1.3, '--fuji') + punkt(170, 22, 1.8, '--ai') + punkt(205, 48, 1.2, '--fuji') +
        stern(150, 30, 7) + stern(286, 47, 5) + '</svg>',
    },
  };

  const bild = (id, art = 'fuss') => (BILDER[id] && BILDER[id][art]) || '';

  const api = { liste, vorschlag, finde, bild };
  root.KU = root.KU || {};
  root.KU.themen = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
