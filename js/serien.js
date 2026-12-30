// Wie weit bin ich in einer Serie? Am Film mit sorte 'serie': staffeln: [{nr, folgen}], bis: {staffel, folge} | null (zuletzt gesehen),
// tvmaze: Nummer im Serienverzeichnis, staffelnStand: Tag der Abfrage, eigene: true, wenn die Staffeln von Hand stammen.
(function (root) {
  const inNode = typeof module !== 'undefined' && module.exports;
  const FRISCH = 7; // Tage, bis wieder nach neuen Folgen gesehen wird

  // Nur schon ausgestrahlte Folgen mit Nummer, keine Specials
  function ausFolgen(folgen, heute) {
    const n = new Map();
    for (const e of folgen || []) if (e.number && e.airdate && e.airdate <= heute) n.set(e.season, Math.max(n.get(e.season) || 0, e.number));
    return [...n].sort((a, b) => a[0] - b[0]).map(([nr, zahl]) => ({ nr, folgen: zahl }));
  }
  const folgenadresse = id => 'https://api.tvmaze.com/shows/' + Number(id) + '/episodes';

  function stand(f) {
    const l = f.staffeln || [], b = f.bis, von = l.reduce((n, s) => n + s.folgen, 0);
    if (!b) return { gesehen: 0, von, text: '', fertig: false };
    const gesehen = l.reduce((n, s) => n + (s.nr < b.staffel ? s.folgen : s.nr === b.staffel ? Math.min(b.folge, s.folgen) : 0), 0);
    return { gesehen, von, text: 'Staffel ' + b.staffel + ', Folge ' + b.folge, fertig: von > 0 && gesehen >= von };
  }
  // Die Folge nach der zuletzt gesehenen; null, wenn es noch keine gibt
  function naechste(f) {
    const l = f.staffeln || [], b = f.bis;
    if (!l.length) return b ? { staffel: b.staffel, folge: b.folge + 1 } : { staffel: 1, folge: 1 };
    if (!b) return { staffel: l[0].nr, folge: 1 };
    const s = l.find(x => x.nr === b.staffel);
    if (s && b.folge < s.folgen) return { staffel: s.nr, folge: b.folge + 1 };
    const dann = l.find(x => x.nr > b.staffel);
    return dann ? { staffel: dann.nr, folge: 1 } : null;
  }
  // Angetippt heißt: bis hierhin gesehen. Noch einmal auf dieselbe nimmt sie zurück
  function tippen(f, staffel, folge) {
    if (!f.bis || f.bis.staffel !== staffel || f.bis.folge !== folge) return { staffel, folge };
    if (folge > 1) return { staffel, folge: folge - 1 };
    const davor = (f.staffeln || []).filter(s => s.nr < staffel).pop();
    return davor ? { staffel: davor.nr, folge: davor.folgen } : null;
  }
  const gesehenBis = (f, staffel, folge) => !!f.bis && (staffel < f.bis.staffel || (staffel === f.bis.staffel && folge <= f.bis.folge));
  // Von Hand: die nächste Staffel mit so vielen Folgen
  const staffelDazu = (f, folgen) => [...(f.staffeln || []), { nr: Math.max(0, ...(f.staffeln || []).map(s => s.nr)) + 1, folgen }];

  const api = { FRISCH, ausFolgen, folgenadresse, stand, naechste, tippen, gesehenBis, staffelDazu };
  root.KU = root.KU || {};
  root.KU.serien = api;
  if (inNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
