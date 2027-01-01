// Kopf leeren: viele Zeilen auf einmal ablegen. Jede Zeile ist eine Sache; steht ein Tag darin, bekommt sie ihn,
// mit Uhrzeit wird sie ein Termin, Dringendes steht gleich heute, alles andere liegt bei „Irgendwann“.
(function (root) {
  const inNode = typeof module !== 'undefined' && module.exports;
  const mod = n => (inNode ? require('./' + n + '.js') : root.KU[n]);

  const TAGE = ['sonntag', 'montag', 'dienstag', 'mittwoch', 'donnerstag', 'freitag', 'samstag'];
  const MONATE = ['januar', 'februar', 'märz', 'april', 'mai', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'dezember'];
  // Ganze Wörter, auch mit Umlauten; davor darf „am“, „bis zum“, „nächsten“ stehen und fällt mit weg
  const DAVOR = '(?<![\\p{L}\\d])(?:(?:bis|am|zum|ab|den|dem|nächsten|kommenden|diesen)\\s+){0,3}';
  const ENDE = '(?![\\p{L}\\d])';
  const re = kern => new RegExp(DAVOR + kern + ENDE, 'iu');
  const NICHT = /(?<!\p{L})(?:jede[nrs]?|alle)\s/iu; // Wiederholtes ist kein Datum
  const WORT = re('(übermorgen|heute|morgen)(?!\\s+(?:früh|abend)\\s*$)');
  const DRINGEND = re('(?:dringend|überfällig|sofort|eilt)');
  const WOCHENTAG = re('(' + TAGE.join('|') + '|sonnabend)');
  const ZAHL = new RegExp(DAVOR + '(\\d{1,2})\\.\\s?(\\d{1,2})\\.(\\d{4}|\\d{2})?' + ENDE, 'iu');
  const NAME = re('(\\d{1,2})\\.\\s?(' + MONATE.join('|') + ')(?:\\s+(\\d{4}))?');
  const UHR = /(?<![\p{L}\d])(?:um\s+|ab\s+)?(?:([01]?\d|2[0-3])[:.]([0-5]\d)\s*uhr|([01]?\d|2[0-3]):([0-5]\d)|([01]?\d|2[0-3])\s*uhr)(?![\p{L}\d])/iu;

  // „15:30 bis 17:30“, „15-17 Uhr“: ohne Minuten nur mit „Uhr“ dahinter
  const STUNDE = '([01]?\\d|2[0-3])(?:[:.]([0-5]\\d))?';
  const VONBIS = new RegExp('(?<![\\p{L}\\d])(?:(?:um|ab|von)\\s+)?' + STUNDE + '(?:\\s*uhr)?\\s*(?:bis|-|–)\\s*' + STUNDE + '(\\s*uhr)?(?![\\p{L}\\d])', 'iu');
  function block(t) {
    const m = t.match(VONBIS);
    if (!m || !(m[5] || (m[2] && m[4]))) return null;
    const von = zwei(m[1]) + ':' + (m[2] || '00'), dauerMin = mod('wochenplan').dauerAus(von, zwei(m[3]) + ':' + (m[4] || '00'));
    return dauerMin && { von, dauerMin, fund: m[0] };
  }

  const zwei = n => String(n).padStart(2, '0');
  function datum(tag, monat, jahr, heute) {
    const bau = j => { const t = j + '-' + zwei(monat) + '-' + zwei(tag); return monat >= 1 && monat <= 12 && tag >= 1 && tag <= mod('zeit').tageImMonat(j + '-' + zwei(monat)).length ? t : null; };
    if (jahr) return bau(String(jahr).length === 2 ? '20' + jahr : jahr);
    const j = Number(heute.slice(0, 4));
    const t = bau(j);
    return t && t < heute ? bau(j + 1) : t;
  }

  // → {tag, fund} oder null
  function tagFinden(t, heute) {
    const plus = n => mod('zeit').plusTage(heute, n);
    let m = t.match(ZAHL) || t.match(NAME);
    if (m) {
      const monat = /^\d/.test(m[2]) ? Number(m[2]) : MONATE.indexOf(m[2].toLowerCase()) + 1;
      const tag = datum(Number(m[1]), monat, m[3], heute);
      return tag && { tag, fund: m[0] };
    }
    m = t.match(WORT);
    if (m && !/^am\s+morgen$/i.test(m[0])) return { tag: plus({ heute: 0, morgen: 1, 'übermorgen': 2 }[m[1].toLowerCase()]), fund: m[0] };
    m = t.match(WOCHENTAG);
    if (m) {
      const i = m[1].toLowerCase() === 'sonnabend' ? 6 : TAGE.indexOf(m[1].toLowerCase());
      return { tag: plus((i - mod('zeit').wochentag(heute) + 7) % 7 || 7), fund: m[0] };
    }
    m = t.match(DRINGEND);
    return m && { tag: heute, fund: m[0] };
  }

  const sauber = t => t.replace(/\s{2,}/g, ' ').replace(/^[\s,;:–-]+|[\s,;:–-]+$/g, '').trim();

  function zeile(text, heute) {
    const ohne = { titel: text, termin: null, uhrzeit: null };
    if (NICHT.test(text)) return ohne;
    const f = tagFinden(text, heute);
    if (!f) return ohne;
    let rest = text.replace(f.fund, ' ');
    const b = block(rest), u = !b && rest.match(UHR);
    if (b) rest = rest.replace(b.fund, ' ');
    if (u) rest = rest.replace(u[0], ' ');
    const titel = sauber(rest.replace(DRINGEND, ' '));
    if (!titel) return ohne;
    // „bis Freitag“ ist eine Frist: liegt im Braindump und kommt drei Tage vorher auf Heute
    const frist = !u && !b && /^\s*(?:spätestens\s+)?bis\s/iu.test(f.fund);
    return Object.assign({ titel: frist ? sauber(titel.replace(/(?<!\p{L})spätestens(?!\p{L})/iu, ' ')) || titel : titel, termin: f.tag, uhrzeit: b ? b.von : u ? zwei(u[1] || u[3] || u[5]) + ':' + (u[2] || u[4] || '00') : null }, b ? { dauerMin: b.dauerMin } : {}, frist ? { frist: true } : {});
  }

  const lesen = (text, heute) => String(text || '').split(/\r?\n/)
    .map(z => z.trim().replace(/^(?:[-*•–]|\[ ?\]|\d{1,2}[.)](?!\s*(?:\d|januar|februar|märz|april|mai|juni|juli|august|september|oktober|november|dezember)))\s+/i, '').trim())
    .filter(Boolean).map(z => zeile(z, heute));

  // Wohin eine Zeile gehört: Reise oder Projekt, das passendste zuerst
  const orte = (state, x, heute) => mod('zuordnen').erlaubt(x, mod('zuordnen').passend(state, x.titel, heute));

  // dazu: Felder für alle, etwa der Bereich; ziele: je Zeile ein Ort oder null, ohne Angabe entscheidet orte
  function ablegen(state, text, dazu, jetzt, ziele) {
    const heute = mod('zeit').tagUndStunde(jetzt).tag;
    const liste = lesen(text, heute);
    let s = state;
    const bei = [];
    for (const [i, x] of liste.entries()) {
      const ziel = ziele ? ziele[i] : orte(s, x, heute)[0];
      if (ziel) { s = mod('zuordnen').ablegen(s, x, ziel, jetzt); bei.push(ziel.name); continue; }
      s = mod('daten').eintragSpeichern(s, Object.assign({ art: 'aufgabe', titel: x.titel, termin: x.termin }, x.uhrzeit ? { verabredung: true, pflicht: false, uhrzeit: x.uhrzeit, dauerMin: x.dauerMin || null } : x.frist ? { frist: true, vorlauf: mod('daten').FRIST_VORLAUF } : {}, dazu), jetzt).state;
    }
    return { state: s, anzahl: liste.length, heute: liste.filter(x => x.termin === heute).length, bei };
  }

  const api = { lesen, orte, ablegen };
  root.KU = root.KU || {};
  root.KU.kopf = api;
  if (inNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
