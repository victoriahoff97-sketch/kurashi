// Feste Turnusse: immer mittwochs, am 15., einmal im Monat am Wochenende, jedes Jahr am 17. Januar.
// eintrag.turnus = {art, …, seit}; dazu eintrag.spielraum (± Tage) und eintrag.vorlauf (Erinnerung Tage vorher).
//   wochentage: tage [0–6], jede (alle n Wochen) · monatstag: tag 1–31 · monatfrei: tage [0–6], einer davon genügt · jahr: tag 'MM-TT'
//   monatwtag: nr 1–4 oder -1 (letzter), wtag 0–6 · alle Monatsarten: monate [1–12], fehlt = jeden Monat
(function (root) {
  const inNode = typeof module !== 'undefined' && module.exports;
  const zeit = () => (inNode ? require('./zeit.js') : root.KU.zeit);
  const daten = () => (inNode ? require('./daten.js') : root.KU.daten);

  const KURZ = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
  const abMontag = tage => [...tage].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));
  const max = (a, b) => (a > b ? a : b);
  const zwei = n => String(n).padStart(2, '0');

  const passtMonat = (t, m) => !(t.monate && t.monate.length) || t.monate.includes(Number(m.slice(5, 7)));
  // Der nr-te Wochentag eines Monats, -1 = der letzte
  function nterWochentag(m, nr, wtag) {
    const z = zeit();
    if (nr < 0) { const l = letzterTag(m); return z.plusTage(l, -((z.wochentag(l) - wtag + 7) % 7)); }
    const erster = m + '-01';
    return z.plusTage(erster, ((wtag - z.wochentag(erster) + 7) % 7) + (nr - 1) * 7);
  }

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
    } else if (t.art === 'monatstag' || t.art === 'monatwtag') {
      const m = z.monat(tag);
      for (let n = -13; n <= 13; n++) {
        const x = monatPlus(m, n);
        if (passtMonat(t, x)) aus.push(t.art === 'monatstag' ? imMonat(x, t.tag) : nterWochentag(x, t.nr, t.wtag));
      }
    } else if (t.art === 'jahr') {
      const j = Number(tag.slice(0, 4));
      aus = [-1, 0, 1, 2].map(n => imMonat((j + n) + '-' + t.tag.slice(0, 2), Number(t.tag.slice(3, 5))));
    }
    return aus.filter(x => x >= ab);
  }

  // Sport an festen Wochentagen: Verpasstes steht noch einen Tag da, dann ist es vorbei
  const sport = () => (inNode ? require('./sport.js') : root.KU.sport);
  const NACHHOLEN = 1;

  const erledigungen = (state, e) => daten().erledigungen(state).filter(x => x.eintragId === e.id);

  function festeLage(e, er, tag) {
    const z = zeit();
    const t = e.turnus;
    const s = e.spielraum || 0;
    const still = e.darfAusfallen || e.verabredung; // ein Termin ist nach seinem Tag vorbei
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
      const vorbei = t.art === 'wochentage' && sport().istSport(e) && tag > z.plusTage(alle[i], Math.max(NACHHOLEN, s));
      if (!vorbei && !(still && tag > spaetestens)) return { faellig: true, phase: 'tag', soll: alle[i], ueberfaellig: tag > spaetestens, naechste };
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
      const m = [z.plusTage(x.tag, -s), x.tag, z.plusTage(x.tag, s)].map(z.monat).find(y => y >= ab && passtMonat(e.turnus, y) && !erfuellt.has(y));
      if (m) erfuellt.add(m);
    }
    const m = z.monat(tag);
    const passend = mm => z.tageImMonat(mm).filter(t => (e.turnus.tage || []).includes(z.wochentag(t)));
    const spaeter = passend(m).filter(t => t > tag);
    const offen = passtMonat(e.turnus, m) && m >= ab && !erfuellt.has(m);
    let folge = monatPlus(m, 1);
    for (let i = 0; i < 24 && (folge < ab || !passtMonat(e.turnus, folge) || erfuellt.has(folge)); i++) folge = monatPlus(folge, 1);
    const naechste = offen && spaeter.length ? spaeter[0] : passend(folge)[0] || null;
    const vor = z.monat(z.plusTage(tag, -s));
    if (vor !== m && vor >= ab && passtMonat(e.turnus, vor) && !erfuellt.has(vor)) return { faellig: true, phase: 'tag', soll: letzterTag(vor), ueberfaellig: false, frei: true, naechste };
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

  // Abstände in der Einheit, in der man sie denkt: 91 Tage = 3 Monate
  const monateInTagen = n => Math.floor((n * 365) / 12);
  const inTagen = (n, einheit) => (einheit === 'wochen' ? n * 7 : einheit === 'monate' ? monateInTagen(n) : einheit === 'jahre' ? n * 365 : n);
  function einheiten(tage) {
    if (tage % 365 === 0) return { n: tage / 365, einheit: 'jahre' };
    for (let n = 1; n <= 24; n++) if (monateInTagen(n) === tage) return { n, einheit: 'monate' };
    if (tage % 7 === 0) return { n: tage / 7, einheit: 'wochen' };
    return { n: tage, einheit: 'tage' };
  }
  function abstandText(tage) {
    const { n, einheit } = einheiten(tage);
    if (n === 1) return { tage: 'jeden Tag', wochen: 'jede Woche', monate: 'jeden Monat', jahre: 'einmal im Jahr' }[einheit];
    return 'alle ' + n + ' ' + { tage: 'Tage', wochen: 'Wochen', monate: 'Monate', jahre: 'Jahre' }[einheit];
  }

  const MONATE = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];
  const NR = { 1: 'ersten', 2: 'zweiten', 3: 'dritten', 4: 'vierten', '-1': 'letzten' };
  // [Text für jeden Monat, Anfang für „im Apr, Okt“]
  function monatText(t, jeden, einzeln) {
    const da = (t.monate || []).slice().sort((a, b) => a - b);
    if (!da.length || da.length === 12) return jeden;
    if (da.length > 6) return jeden + ' (außer ' + MONATE.filter((_, i) => !da.includes(i + 1)).join(', ') + ')';
    return einzeln + ' im ' + da.map(m => MONATE[m - 1]).join(', ');
  }

  function text(e) {
    const t = e.turnus;
    const s = e.spielraum ? ' ± ' + e.spielraum + (e.spielraum === 1 ? ' Tag' : ' Tage') : '';
    if (!t) return e.proWoche ? e.proWoche + '× pro Woche' : e.alleTage ? abstandText(e.alleTage) : '';
    if (t.art === 'wochentage') return ((t.jede || 1) > 1 ? 'alle ' + t.jede + ' Wochen ' : 'immer ') + abMontag(t.tage).map(i => KURZ[i]).join(', ') + s;
    if (t.art === 'monatfrei') {
      const tage = t.tage.length === 7 ? '' : ', ' + abMontag(t.tage).map(i => KURZ[i]).join('/');
      return monatText(t, '1× im Monat', '1×') + tage + s;
    }
    if (t.art === 'monatstag') return monatText(t, 'jeden Monat am ' + t.tag + '.', 'am ' + t.tag + '.') + s;
    if (t.art === 'monatwtag') return monatText(t, 'jeden ' + NR[t.nr] + ' ' + KURZ[t.wtag] + ' im Monat', 'am ' + NR[t.nr] + ' ' + KURZ[t.wtag]) + s;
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

  // Einträge, für die es inzwischen einen passenderen Abstand gibt: [{id, titel, alt, neu, felder, weg}]
  // abgelehnte: stattdessen die, bei denen „So lassen“ getippt wurde
  function vorschlaege(state, heute, abgelehnte = false) {
    const z = zeit();
    const fertig = new Set(daten().erledigungen(state).map(x => x.eintragId));
    const aus = [];
    const dazu = (e, alt, felder, weg = []) => aus.push({ id: e.id, titel: e.titel, alt, neu: text(Object.assign({}, e, felder)), felder, weg });
    const gleich = new Map();
    for (const e of state.eintraege) {
      if (!e.aktiv || e.zaehler || e.frei || !!e.abstandOk !== abgelehnte || e.turnus) continue;
      if (e.art === 'aufgabe' && e.termin && e.termin >= heute && !fertig.has(e.id)) {
        if (/^Weihnacht/i.test(e.titel)) dazu(e, 'nur ' + z.datumLang(e.termin) + ' ' + e.termin.slice(0, 4), { art: 'gewohnheit', pflicht: true, termin: null, turnus: { art: 'jahr', tag: e.termin.slice(5), seit: heute } });
        else if (!e.frosch) gleich.set(e.titel, [...(gleich.get(e.titel) || []), e]);
      } else if (e.art === 'gewohnheit' && !e.gruppe && e.alleTage >= 28 && e.alleTage <= 31) {
        dazu(e, 'alle ' + e.alleTage + ' Tage, verschiebt sich', { alleTage: null, turnus: { art: 'monatstag', tag: e.ab ? Number(e.ab.slice(8)) : 1, seit: heute } });
      } else if (e.art === 'gewohnheit' && e.alleTage >= 150 && /terrasse|balkon|garten|fenster/i.test(e.titel)) {
        dazu(e, abstandText(e.alleTage) + ', auch im Winter', { alleTage: null, turnus: { art: 'monatfrei', tage: [6, 0], monate: e.alleTage >= 330 ? [4] : [4, 10], seit: heute } });
      }
    }
    // Derselbe Termin mehrmals einzeln: immer der gleiche Wochentag im Monat?
    for (const liste of gleich.values()) {
      if (liste.length < 3) continue;
      liste.sort((a, b) => (a.termin < b.termin ? -1 : 1));
      const wtag = z.wochentag(liste[0].termin);
      const m = liste.map(e => z.monat(e.termin));
      const nr = [-1, 1, 2, 3, 4].find(n => liste.every((e, i) => nterWochentag(m[i], n, wtag) === e.termin));
      if (!nr || new Set(m).size !== m.length) continue;
      const monate = [...new Set(m.map(x => Number(x.slice(5))))].sort((a, b) => a - b);
      dazu(liste[0], liste.length + '× einzeln eingetragen', { art: 'gewohnheit', pflicht: false, verabredung: true, darfAusfallen: true, termin: null,
        turnus: { art: 'monatwtag', nr, wtag, monate: monate.length >= 6 && monate.length < 12 ? monate : null, seit: heute } }, liste.slice(1).map(e => e.id));
    }
    return aus;
  }

  function annehmen(state, liste, jetzt) {
    const s = daten().kopie(state);
    const nachId = new Map(s.eintraege.map(e => [e.id, e]));
    for (const v of liste) {
      Object.assign(nachId.get(v.id), v.felder, { abstandOk: false, geaendert: jetzt.getTime() });
      for (const id of v.weg) Object.assign(nachId.get(id), { aktiv: false, geaendert: jetzt.getTime() });
    }
    return s;
  }

  const vorschlagAnnehmen = (state, id, jetzt) => {
    const liste = vorschlaege(state, zeit().tagUndStunde(jetzt).tag).filter(x => x.id === id);
    return liste.length ? annehmen(state, liste, jetzt) : state;
  };

  // Aus Versehen „So lassen“ getippt: alle weggeklickten Vorschläge doch übernehmen
  const abgelehnteAnnehmen = (state, jetzt) => annehmen(state, vorschlaege(state, zeit().tagUndStunde(jetzt).tag, true), jetzt);

  // „So lassen“: nicht noch einmal fragen, auch nicht für die gleichnamigen Einzeltermine
  function vorschlagAblehnen(state, id, jetzt) {
    const v = vorschlaege(state, zeit().tagUndStunde(jetzt).tag).find(x => x.id === id);
    if (!v) return state;
    const s = daten().kopie(state);
    for (const e of s.eintraege) if (e.id === id || v.weg.includes(e.id)) Object.assign(e, { abstandOk: true, geaendert: jetzt.getTime() });
    return s;
  }

  const api = { einheiten, inTagen, vorschlaege, vorschlagAnnehmen, vorschlagAblehnen, abgelehnteAnnehmen, KURZ, lage, kommende, text, einmaligeGeburtstage, jaehrlichMachen };
  root.KU = root.KU || {};
  root.KU.turnus = api;
  if (inNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
