// Tag, Woche, Monat und Rechnen mit Tagen. Ein Tag beginnt um 4 Uhr früh,
// damit späte Abende noch zum selben Tag zählen. Tage sind Texte 'YYYY-MM-DD'.
(function (root) {
  const TAGESBEGINN = 4;
  const WOCHENTAGE = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
  const MONATE = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
  const zwei = n => String(n).padStart(2, '0');

  // stunde läuft von 4 bis 27: 1 Uhr nachts ist Stunde 25 des Vortags.
  function tagUndStunde(datum) {
    const d = new Date(datum.getFullYear(), datum.getMonth(), datum.getDate(), datum.getHours() - TAGESBEGINN);
    return {
      tag: d.getFullYear() + '-' + zwei(d.getMonth() + 1) + '-' + zwei(d.getDate()),
      stunde: d.getHours() + TAGESBEGINN,
    };
  }

  const alsZahl = tag => Date.UTC(Number(tag.slice(0, 4)), Number(tag.slice(5, 7)) - 1, Number(tag.slice(8, 10)));

  // 0 ist Sonntag, 6 ist Samstag
  const wochentag = tag => new Date(alsZahl(tag)).getUTCDay();
  const plusTage = (tag, n) => new Date(alsZahl(tag) + n * 86400000).toISOString().slice(0, 10);
  const abstand = (von, bis) => Math.round((alsZahl(bis) - alsZahl(von)) / 86400000);
  // Der Montag der Woche, in der tag liegt.
  const montag = tag => plusTage(tag, -((wochentag(tag) + 6) % 7));
  const wochenTage = tag => { const m = montag(tag); return [0, 1, 2, 3, 4, 5, 6].map(i => plusTage(m, i)); };
  const monat = tag => tag.slice(0, 7);

  function tageImMonat(m) {
    const tage = [];
    for (let t = m + '-01'; monat(t) === m; t = plusTage(t, 1)) tage.push(t);
    return tage;
  }

  const wochentagName = tag => WOCHENTAGE[wochentag(tag)];
  const monatName = m => MONATE[Number(m.slice(5, 7)) - 1];
  // z. B. '12. Januar'
  const datumLang = tag => Number(tag.slice(8, 10)) + '. ' + monatName(monat(tag));

  // „spätestens …“ für To-dos mit Frist, vom Tag aus gesehen
  function fristText(bis, tag) {
    const n = abstand(tag, bis), kurz = Number(bis.slice(8)) + '.' + Number(bis.slice(5, 7)) + '.';
    return n < 0 ? 'war bis ' + kurz + ' dran' : n === 0 ? 'spätestens heute' : n === 1 ? 'spätestens morgen' : 'spätestens ' + (n < 7 ? WOCHENTAGE[wochentag(bis)].slice(0, 2) + ', ' : '') + kurz + (bis.slice(0, 4) === tag.slice(0, 4) || n < 180 ? '' : bis.slice(0, 4));
  }

  // Getippte Uhrzeit → 'HH:MM', '' bei leer, null bei Unsinn. 1830, 18.30, 18:30, 18 Uhr und 9 gehen alle
  function uhrzeitAus(text) {
    const t = String(text == null ? '' : text).replace(/uhr/i, '').trim();
    if (!t) return '';
    const fertig = (st, mi) => (Number(st) > 24 || Number(mi) > 59 || (Number(st) === 24 && Number(mi)) ? null : String(Number(st) % 24).padStart(2, '0') + ':' + String(Number(mi)).padStart(2, '0'));
    const m = /^(\d{1,2})\s*[:.\s]\s*(\d{0,2})$/.exec(t);
    if (m) return fertig(m[1], m[2]);
    if (!/^\d{1,4}$/.test(t)) return null;
    if (t.length === 4) return fertig(t.slice(0, 2), t.slice(2));
    // Eine fehlende letzte Ziffer zählt als 0: 183 → 18:30, 95 → 9:50
    if (t.length === 3) return fertig(t[0], t.slice(1)) || fertig(t.slice(0, 2), t[2] + '0');
    return fertig(t, 0) || fertig(t[0], t[1] + '0');
  }

  const api = { uhrzeitAus, fristText, TAGESBEGINN, tagUndStunde, wochentag, plusTage, abstand, montag, wochenTage, monat, tageImMonat, wochentagName, monatName, datumLang };
  root.KU = root.KU || {};
  root.KU.zeit = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
