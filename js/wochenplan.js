// Wochenseite: was in einer Woche steht und wo noch Platz ist. Termine sind normale Einträge, feste Zeiten kommen aus tagesart.js.
// einstellungen.arbeitszeit = {von, bis, buero: {von, bis}}: an Werktagen, die nicht frei sind, zählt sie als belegt. Ohne buero gilt von/bis auch dort.
// Was diese Woche zählt: {art: 'woche', id: 'woche-' + Montag, punkte: [{id, text, fertig}]}
(function (root) {
  const inNode = typeof module !== 'undefined' && module.exports;
  const mod = n => (inNode ? require('./' + n + '.js') : root.KU[n]);

  const VON = 7, BIS = 22; // Stunden im Bild
  const FREI_AB = 8 * 60, FREI_BIS = 22 * 60, MINDESTENS = 90, DAUER = 60;
  const min = uhr => (/^\d{1,2}:\d{2}$/.test(uhr || '') ? Number(uhr.split(':')[0]) * 60 + Number(uhr.split(':')[1]) : null);
  const uhr = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');

  // Zeitblock: eintrag.dauerMin. Ohne Angabe zählt ein „bis 20:45“ im Namen, sonst eine Stunde
  const dauerAus = (von, bis) => (min(von) !== null && min(bis) > min(von) ? min(bis) - min(von) : null);
  const dauer = e => e.dauerMin || dauerAus(e.uhrzeit, (/\bbis (\d{1,2}:\d{2})/.exec(e.titel || '') || [])[1]);
  const ende = e => (min(e.uhrzeit) !== null && dauer(e) ? uhr(Math.min(24 * 60 - 1, min(e.uhrzeit) + dauer(e))) : '');
  const zeitText = e => (e.uhrzeit ? e.uhrzeit + (ende(e) ? ' bis ' + ende(e) : '') : '');

  function arbeitszeit(state, ort) {
    const a = state.einstellungen.arbeitszeit || {}, x = ort === 'buero' && a.buero ? a.buero : a;
    return { von: x.von || '08:00', bis: x.bis || '17:00' };
  }
  const stimmt = (von, bis) => min(von) !== null && min(bis) !== null && min(bis) > min(von);
  function arbeitszeitSetzen(state, von, bis, jetzt, buero) {
    if (!stimmt(von, bis) || (buero && !stimmt(buero.von, buero.bis))) return state;
    const s = mod('daten').kopie(state);
    s.einstellungen.arbeitszeit = Object.assign({ von, bis }, buero ? { buero: { von: buero.von, bis: buero.bis } } : {});
    s.einstellungen.geaendert = jetzt.getTime();
    return s;
  }

  const aufReise = (state, tag) => mod('stuecke').liste(state, 'reise').filter(r => r.von && r.von <= tag && (r.bis || r.von) >= tag);
  const ortAm = (state, tag) => mod('tagesart').ort(state, tag) || mod('ruhe').ortVorschlag(state, tag) || null;
  const arbeitet = (state, tag, ort) => ![0, 6].includes(mod('zeit').wochentag(tag)) && ort !== 'frei' && !aufReise(state, tag).length;
  // Für Heute: {ort, von, bis}, oder null, wenn frei ist oder noch keine eigene Zeit eingetragen wurde
  function arbeitAm(state, tag) {
    const ort = ortAm(state, tag);
    return state.einstellungen.arbeitszeit && arbeitet(state, tag, ort) ? Object.assign({ ort }, arbeitszeit(state, ort)) : null;
  }

  // Lücken zwischen Belegtem: [{von, bis}] in Minuten
  function luecken(belegt) {
    const aus = [];
    let ab = FREI_AB;
    for (const b of [...belegt].sort((x, y) => x.von - y.von)) {
      if (b.von - ab >= MINDESTENS) aus.push({ von: ab, bis: Math.min(b.von, FREI_BIS) });
      ab = Math.max(ab, b.bis);
    }
    if (FREI_BIS - ab >= MINDESTENS) aus.push({ von: ab, bis: FREI_BIS });
    return aus;
  }

  // Alles mit einem Tag in dieser Woche, ohne Gewohnheiten und Haushalt
  function eintraege(state, montag) {
    const z = mod('zeit'), sonntag = z.plusTage(montag, 6), vortag = z.plusTage(montag, -1), wartet = mod('projekte').versteckt(state), aus = [];
    for (const e of state.eintraege) {
      if (!e.aktiv || e.gruppe || e.frei || wartet(e)) continue;
      if (e.turnus) {
        if (e.verabredung || e.turnus.art === 'jahr') for (const tag of mod('turnus').kommende(state, e, vortag, sonntag)) aus.push({ tag, eintrag: e, fertig: false, beweglich: false });
      } else if (e.termin && e.termin >= montag && e.termin <= sonntag && (e.art === 'aufgabe' || e.verabredung)) aus.push({ tag: e.termin, eintrag: e, fertig: !!mod('rhythmus').letzte(state, e.id), beweglich: true });
    }
    return aus;
  }

  function woche(state, tag) {
    const z = mod('zeit'), montag = z.montag(tag), alle = eintraege(state, montag);
    return z.wochenTage(tag).map(t => {
      const eigen = mod('tagesart').ort(state, t), ort = ortAm(state, t), arbeit = arbeitszeit(state, ort), da = arbeitet(state, t, ort);
      const unterwegs = aufReise(state, t).map(r => ({ id: r.id, titel: r.titel }));
      const feste = mod('tagesart').fuer(state, t).map(f => { const von = min(f.von); return { id: f.id, name: f.name, von, bis: von === null ? null : min(f.bis) || von + DAUER }; });
      const heute = alle.filter(x => x.tag === t).map(x => { const von = min(x.eintrag.verabredung ? x.eintrag.uhrzeit : null); return Object.assign({}, x, { von, bis: von === null ? null : von + (dauer(x.eintrag) || DAUER) }); });
      const termine = heute.filter(x => x.von !== null).sort((a, b) => a.von - b.von);
      const belegt = [...feste.filter(f => f.von !== null), ...termine, ...(da ? [{ von: min(arbeit.von), bis: min(arbeit.bis) }] : [])];
      return { tag: t, ort, sicher: !!eigen, voll: ((state.tage[t] || {}).voll || []).filter(x => x !== 'buero'), unterwegs, feste, termine: spuren(termine), ohne: heute.filter(x => x.von === null).sort((a, b) => (b.eintrag.verabredung ? 1 : 0) - (a.eintrag.verabredung ? 1 : 0)),
        arbeit: da ? { von: min(arbeit.von), bis: min(arbeit.bis) } : null, frei: unterwegs.length ? [] : luecken(belegt) };
    });
  }

  // Was sich überschneidet, steht nebeneinander: spur und spuren je Termin
  function spuren(termine) {
    let block = [], ende = -1;
    const fertig = [], schliessen = () => { const n = block.reduce((m, x) => Math.max(m, x.spur + 1), 1); fertig.push(...block.map(x => Object.assign(x, { spuren: n }))); block = []; };
    for (const t of termine) {
      if (t.von >= ende) schliessen();
      const belegt = new Set(block.filter(x => x.bis > t.von).map(x => x.spur));
      let spur = 0;
      while (belegt.has(spur)) spur++;
      block.push(Object.assign({}, t, { spur }));
      ende = Math.max(ende, t.bis);
    }
    schliessen();
    return fertig;
  }

  // Auf einen anderen Tag oder eine andere Uhrzeit ziehen; ohne Uhrzeit = null
  function verschieben(state, id, tag, uhrzeit, jetzt) {
    const e = state.eintraege.find(x => x.id === id);
    if (!e || e.turnus) return state;
    return mod('daten').eintragSpeichern(state, Object.assign({ id, termin: tag }, e.verabredung ? { uhrzeit } : {}), jetzt).state;
  }

  const id = montag => 'woche-' + montag;
  const punkte = (state, montag) => (mod('stuecke').finde(state, id(montag)) || {}).punkte || [];
  const punkteSetzen = (state, montag, l, jetzt) => mod('stuecke').speichern(state, { art: 'woche', id: id(montag), punkte: l }, jetzt).state;
  function punktDazu(state, montag, text, jetzt) {
    const t = String(text || '').trim();
    return t ? punkteSetzen(state, montag, [...punkte(state, montag), { id: mod('daten').neueId(), text: t, fertig: false }], jetzt) : state;
  }
  const punktHaken = (state, montag, p, jetzt) => punkteSetzen(state, montag, punkte(state, montag).map(x => (x.id === p ? Object.assign({}, x, { fertig: !x.fertig }) : x)), jetzt);
  const punktWeg = (state, montag, p, jetzt) => punkteSetzen(state, montag, punkte(state, montag).filter(x => x.id !== p), jetzt);

  // Höchstens drei Vorschläge: nächste Schritte der laufenden Projekte und wer mal wieder dran ist
  function vorschlaege(state, montag) {
    const z = mod('zeit'), sonntag = z.plusTage(montag, 6), da = new Set(punkte(state, montag).map(p => p.text));
    const schritte = mod('projekte').geordnet(state).laeuft.map(p => mod('projekte').naechster(state, p.id)).filter(Boolean).map(e => e.titel);
    const leute = state.eintraege.filter(e => e.aktiv && (e.art === 'mensch' || /^mit .+ verabreden/i.test(e.titel)) && mod('rhythmus').faellig(state, e, sonntag)).map(e => e.titel);
    const aus = [];
    for (let i = 0; aus.length < 3 && (schritte[i] || leute[i]); i++) for (const t of [schritte[i], leute[i]]) if (t && !da.has(t) && !aus.includes(t) && aus.length < 3) aus.push(t);
    return aus;
  }

  const api = { VON, BIS, min, uhr, dauerAus, ende, zeitText, arbeitszeit, arbeitszeitSetzen, arbeitAm, luecken, woche, verschieben, punkte, punktDazu, punktHaken, punktWeg, vorschlaege };
  root.KU = root.KU || {};
  root.KU.wochenplan = api;
  if (inNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
