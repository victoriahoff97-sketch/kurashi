// Feste Turnusse: immer mittwochs, am 15., einmal im Monat am Wochenende, jedes Jahr am 17. Januar.
// eintrag.turnus = {art, …, seit}; dazu eintrag.spielraum (± Tage) und eintrag.vorlauf (Erinnerung Tage vorher).
//   wochentage: tage [0–6], jede (alle n Wochen) · monatstag: tag 1–31 · monatfrei: tage [0–6], einer davon genügt · jahr: tag 'MM-TT'
(function (root) {
  const inNode = typeof module !== 'undefined' && module.exports;
  const zeit = () => (inNode ? require('./zeit.js') : root.KU.zeit);
  const daten = () => (inNode ? require('./daten.js') : root.KU.daten);

  const KURZ = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
  const abMontag = tage => [...tage].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));
  const max = (a, b) => (a > b ? a : b);
  const zwei = n => String(n).padStart(2, '0');

  const seit = e => max((e.turnus && e.turnus.seit) || e.erstellt || '', e.ab || '');
  const monatPlus = (m, n) => {
    const i = Number(m.slice(0, 4)) * 12 + Number(m.slice(5, 7)) - 1 + n;
    return Math.floor(i / 12) + '-' + zwei((i % 12) + 1);
  };
  const letzterTag = m => zeit().plusTage(monatPlus(m, 1) + '-01', -1);
  // Den 31. oder 29.2. gibt es nicht immer: dann der letzte Tag des Monats
  const imMonat = (m, tag) => { const l = letzterTag(m); const t = m + '-' + zwei(tag); return t > l ? l : t; };

  // Feste Tage rund um tag, aufsteigend
  function tageUm(e, tag) {
    const z = zeit();
    const t = e.turnus;
    const ab = seit(e);
    let aus = [];
    if (t.art === 'wochentage') {
      const jede = Math.max(1, t.jede || 1);
      const start = z.montag(ab || tag);
      const mo = z.montag(tag);
      for (let w = -2 * jede; w <= 2 * jede; w++) {
        const m = z.plusTage(mo, w * 7);
        if (((z.abstand(start, m) / 7) % jede) !== 0) continue;
        for (const w2 of abMontag(t.tage || [])) aus.push(z.plusTage(m, (w2 + 6) % 7));
      }
    } else if (t.art === 'monatstag') {
      aus = [-1, 0, 1, 2].map(n => imMonat(monatPlus(z.monat(tag), n), t.tag));
    } else if (t.art === 'jahr') {
      const j = Number(tag.slice(0, 4));
      aus = [-1, 0, 1, 2].map(n => imMonat((j + n) + '-' + t.tag.slice(0, 2), Number(t.tag.slice(3, 5))));
    }
    return aus.filter(x => x >= ab);
  }

  const erledigungen = (state, e) => daten().erledigungen(state).filter(x => x.eintragId === e.id);

  function festeLage(e, er, tag) {
    const z = zeit();
    const s = e.spielraum || 0;
    const v = e.vorlauf || 0;
    const alle = tageUm(e, tag);
    const beginn = i => (i > 0 ? max(z.plusTage(alle[i], -s), z.plusTage(alle[i - 1], 1)) : z.plusTage(alle[i], -s));
    // Ab hier gehört ein Haken schon zum nächsten Mal
    const ende = i => (alle[i + 1] ? max(z.plusTage(alle[i + 1], -Math.max(s, v)), z.plusTage(alle[i], 1)) : '9999');
    const fertig = i => er.some(x => (x.fuer ? x.fuer === alle[i] : x.tag >= beginn(i) && x.tag < ende(i)));
    let i = -1;
    while (alle[i + 1] && alle[i + 1] <= tag) i++;
    let n = i + 1;
    while (alle[n] && fertig(n)) n++;
    const naechste = alle[n] || null;
    if (i >= 0 && !fertig(i) && tag < ende(i)) {
      const spaetestens = z.plusTage(alle[i], s);
      if (!(e.darfAusfallen && tag > spaetestens)) return { faellig: true, phase: 'tag', soll: alle[i], ueberfaellig: tag > spaetestens, naechste };
    }
    const k = i + 1;
    if (v && alle[k] && !fertig(k)) {
      const von = z.plusTage(alle[k], -v);
      if (tag >= von && tag < beginn(k) && !er.some(x => !x.fuer && x.tag >= von && x.tag < beginn(k))) {
        return { faellig: true, phase: 'vorher', soll: alle[k], ueberfaellig: false, naechste };
      }
    }
    return { faellig: false, phase: null, soll: naechste, ueberfaellig: false, naechste };
  }

  // Einmal im Monat, an einem der gewählten Wochentage vorgeschlagen; jeder Haken im Monat (± Spielraum) zählt
  function freieLage(e, er, tag) {
    const z = zeit();
    const s = e.spielraum || 0;
    const ab = z.monat(seit(e));
    const erfuellt = new Set();
    for (const x of [...er].sort((a, b) => (a.tag < b.tag ? -1 : 1))) {
      if (x.fuer) { erfuellt.add(z.monat(x.fuer)); continue; }
      const m = [z.plusTage(x.tag, -s), x.tag, z.plusTage(x.tag, s)].map(z.monat).find(y => y >= ab && !erfuellt.has(y));
      if (m) erfuellt.add(m);
    }
    const m = z.monat(tag);
    const passend = mm => z.tageImMonat(mm).filter(t => (e.turnus.tage || []).includes(z.wochentag(t)));
    const spaeter = passend(m).filter(t => t > tag);
    const offen = !erfuellt.has(m);
    const naechste = offen && spaeter.length ? spaeter[0] : passend(monatPlus(m, 1))[0] || null;
    const vor = z.monat(z.plusTage(tag, -s));
    if (vor !== m && vor >= ab && !erfuellt.has(vor)) return { faellig: true, phase: 'tag', soll: letzterTag(vor), ueberfaellig: false, frei: true, naechste };
    const heutePasst = (e.turnus.tage || []).includes(z.wochentag(tag));
    return { faellig: offen && (heutePasst || !spaeter.length), phase: 'tag', soll: letzterTag(m), ueberfaellig: false, frei: true, naechste };
  }

  function lage(state, e, tag) {
    const er = erledigungen(state, e);
    return e.turnus.art === 'monatfrei' ? freieLage(e, er, tag) : festeLage(e, er, tag);
  }

  // Alle offenen Male nach heute bis einschließlich bis
  function kommende(state, e, heute, bis) {
    const l = lage(state, e, heute);
    if (l.frei) return l.naechste && l.naechste <= bis ? [l.naechste] : [];
    const aus = [];
    const vorgezogen = new Set(erledigungen(state, e).map(x => x.fuer).filter(Boolean));
    for (let t = l.naechste; t && t <= bis;) {
      if (!vorgezogen.has(t)) aus.push(t);
      t = tageUm(e, t).find(x => x > t);
    }
    return aus;
  }

  function text(e) {
    const t = e.turnus;
    const s = e.spielraum ? ' ± ' + e.spielraum + (e.spielraum === 1 ? ' Tag' : ' Tage') : '';
    if (!t) return e.proWoche ? e.proWoche + '× pro Woche' : e.alleTage === 1 ? 'jeden Tag' : e.alleTage ? 'alle ' + e.alleTage + ' Tage' : '';
    if (t.art === 'wochentage') return ((t.jede || 1) > 1 ? 'alle ' + t.jede + ' Wochen ' : 'immer ') + abMontag(t.tage).map(i => KURZ[i]).join(', ') + s;
    if (t.art === 'monatfrei') return '1× im Monat, ' + abMontag(t.tage).map(i => KURZ[i]).join('/') + s;
    if (t.art === 'monatstag') return 'jeden Monat am ' + t.tag + '.' + s;
    return 'jedes Jahr am ' + zeit().datumLang('2028-' + t.tag) + s;
  }

  // Geburtstage, die noch als einmaliger Termin angelegt sind
  const einmaligeGeburtstage = state => state.eintraege.filter(e => e.aktiv && e.art === 'aufgabe' && e.termin && !e.turnus && /^Geburtstag /.test(e.titel));

  function jaehrlichMachen(state, jetzt) {
    const s = daten().kopie(state);
    const wann = { geaendert: jetzt.getTime() };
    const heute = zeit().tagUndStunde(jetzt).tag;
    for (const e of einmaligeGeburtstage(s)) {
      const name = e.titel.replace(/^Geburtstag /, '');
      const geschenk = s.eintraege.find(x => x.aktiv && x.art === 'aufgabe' && x.titel.startsWith('Geschenk für ' + name + '?'));
      if (geschenk) Object.assign(geschenk, { aktiv: false }, wann);
      Object.assign(e, { art: 'gewohnheit', pflicht: true, turnus: { art: 'jahr', tag: e.termin.slice(5), seit: heute }, termin: null,
        vorlauf: 28, vorher: 'Geschenk für ' + name + '?', darfAusfallen: true }, wann);
    }
    return s;
  }

  const api = { KURZ, lage, kommende, text, einmaligeGeburtstage, jaehrlichMachen };
  root.KU = root.KU || {};
  root.KU.turnus = api;
  if (inNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
