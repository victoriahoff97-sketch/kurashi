// Jahresziele: Stand (Zahl oder Schritte) und ob ein Ziel eingeschlafen ist (28 Tage ohne Erledigung).
(function (root) {
  const inNode = typeof module !== 'undefined' && module.exports;
  const zeit = () => (inNode ? require('./zeit.js') : root.KU.zeit);
  const daten = () => (inNode ? require('./daten.js') : root.KU.daten);

  const SCHLAF_TAGE = 28;
  const zumZiel = (state, zielId) => {
    const ids = new Set(state.eintraege.filter(e => e.zielId === zielId).map(e => e.id));
    return daten().erledigungen(state).filter(e => ids.has(e.eintragId));
  };

  // Herunter auf einen Wert (Gewicht): der erste eingetragene Stand ist der Ausgangspunkt, der Weg von dort bis zum Ziel füllt den Balken
  function standRunter(ziel) {
    const k = ziel.kontostand, z = ziel.mass.ziel, einheit = ziel.mass.einheit ? ' ' + ziel.mass.einheit : '';
    if (!k) return { wert: null, ziel: z, anteil: 0, text: 'noch kein Stand' };
    const zahl = n => String(Math.round(n * 10) / 10).replace('.', ','), start = Math.max(Number(ziel.startwert) || k.wert, z);
    const da = k.wert <= z;
    return { wert: k.wert, ziel: z, anteil: da ? 1 : start > z ? Math.max(0, Math.min(1, (start - k.wert) / (start - z))) : 0,
      text: zahl(k.wert) + einheit + (da ? '' : ', noch ' + zahl(k.wert - z)) };
  }

  function stand(state, ziel) {
    if (ziel.mass.art === 'runter') return standRunter(ziel);
    // Geschaffte Schritte bleiben geschafft; Mengen und Anzahlen beginnen mit dem Neustart bei null
    const er = zumZiel(state, ziel.id).filter(e => ziel.mass.art === 'schritte' || daten().zaehltFuerZiel(state, ziel, e.tag));
    const z = ziel.mass.ziel || 1;
    const wert = ziel.mass.art === 'kontostand' ? Number((ziel.kontostand || {}).wert) || 0
      : ziel.mass.art === 'schritte'
      ? new Set(er.map(e => e.eintragId)).size
      : ziel.mass.art === 'anzahl' ? er.length
      : Math.round(er.reduce((n, e) => n + (Number(e.menge) || 0), 0) * 10) / 10;
    const text = ziel.mass.art === 'schritte' || ziel.mass.art === 'anzahl' ? (wert + '/' + z + (ziel.mass.art === 'anzahl' && ziel.mass.einheit ? ' ' + ziel.mass.einheit : '')) : (wert + ' ' + (ziel.mass.einheit || '')).trim();
    return { wert, ziel: z, anteil: Math.min(1, wert / z), text };
  }

  function eingeschlafen(state, ziel, tag) {
    let basis = ziel.start;
    if ((state.einstellungen.neustart || '') > basis) basis = state.einstellungen.neustart;
    // Im Winterplan ruhen Ziele: solange fragt nichts nach, und die Zeit zählt danach neu
    const p = state.einstellungen.winterplan;
    if (p && tag >= p.von && tag <= p.bis) return false;
    if (p && p.bis > basis && p.bis < tag) basis = p.bis;
    if (ziel.kontostand && ziel.kontostand.tag > basis) basis = ziel.kontostand.tag;
    for (const e of zumZiel(state, ziel.id)) if (e.tag > basis) basis = e.tag;
    return zeit().abstand(basis, tag) >= SCHLAF_TAGE;
  }

  function naechsterSchritt(state, zielId) {
    const erledigt = new Set(daten().erledigungen(state).map(e => e.eintragId));
    return state.eintraege
      .filter(e => e.aktiv && e.art === 'schritt' && e.zielId === zielId && !erledigt.has(e.id))
      .sort((a, b) => (a.erstellt < b.erstellt ? -1 : a.erstellt > b.erstellt ? 1 : 0))[0] || null;
  }

  const MAX_SEGMENTE = 30;
  const nachErstellt = (a, b) => (a.erstellt < b.erstellt ? -1 : a.erstellt > b.erstellt ? 1 : 0);

  // Geteilter Balken: Schritte einzeln, oder Anzahl mit Zähler-Eintrag (Bücher); sonst null = normaler Balken
  function segmente(state, ziel) {
    const n = ziel.mass.ziel || 0;
    const er = daten().erledigungen(state);
    if (ziel.mass.art === 'schritte') {
      if (n > MAX_SEGMENTE) return null;
      const schritte = state.eintraege.filter(e => e.aktiv && e.zielId === ziel.id && (e.art === 'schritt' || e.art === 'aufgabe')).sort(nachErstellt);
      // Geschaffte zuerst (in der Reihenfolge, in der sie geschafft wurden), dann die offenen
      const wann = id => er.filter(x => x.eintragId === id).reduce((m, x) => (!m || x.tag < m ? x.tag : m), null);
      const liste = schritte.map((e, i) => ({ id: e.id, titel: e.titel, fertig: !!wann(e.id), w: wann(e.id), i }))
        .sort((a, b) => (a.fertig !== b.fertig ? (a.fertig ? -1 : 1) : a.fertig && a.w !== b.w ? (a.w < b.w ? -1 : 1) : a.i - b.i))
        .map(({ w, i, ...x }) => x);
      while (liste.length < n) liste.push({ id: null, titel: '', fertig: false });
      return liste;
    }
    if (ziel.mass.art === 'anzahl' && n <= MAX_SEGMENTE) {
      const zaehler = state.eintraege.find(e => e.aktiv && e.zaehler && e.zielId === ziel.id);
      if (!zaehler) return null;
      const wert = er.filter(x => x.eintragId === zaehler.id && daten().zaehltFuerZiel(state, ziel, x.tag)).length;
      return Array.from({ length: n }, (_, i) => ({ id: zaehler.id, titel: zaehler.titel + ' ' + (i + 1), fertig: i < wert }));
    }
    return null;
  }

  // Segment antippen: leer → erledigt, voll → zurück (bei Anzahl immer das jüngste)
  function umschalten(state, ziel, index, jetzt) {
    const seg = segmente(state, ziel);
    if (!seg || !seg[index] || !seg[index].id) return state;
    const D = daten();
    const s = seg[index];
    const er = D.erledigungen(state).filter(x => x.eintragId === s.id).sort((a, b) => (a.tag < b.tag ? 1 : -1));
    if (ziel.mass.art === 'anzahl') return s.fertig ? D.rueckgaengig(state, s.id, er[0].tag, jetzt) : D.erledigen(state, s.id, jetzt);
    return s.fertig ? er.reduce((st, x) => D.rueckgaengig(st, s.id, x.tag, jetzt), state) : D.erledigen(state, s.id, jetzt);
  }

  // Gehen die Schritte der Reihe nach (Level 22, Lektion 1 …) oder sucht man sich aus, was geschafft ist (Japan / Kurztrip)?
  function freieWahl(state, ziel) {
    const seg = segmente(state, ziel);
    if (ziel.mass.art !== 'schritte' || !seg) return false;
    const offen = seg.filter(x => x.id && !x.fertig);
    return offen.length > 1 && !offen.every(x => /\d/.test(x.titel));
  }

  // Einen bestimmten Schritt abhaken oder zurücknehmen
  function schrittUmschalten(state, ziel, eintragId, jetzt) {
    const seg = segmente(state, ziel) || [];
    const i = seg.findIndex(x => x.id === eintragId);
    return i < 0 ? state : umschalten(state, ziel, i, jetzt);
  }

  // Sparziel oder Gewicht: aktuellen Stand eintragen (ersetzt den alten)
  function kontostandSetzen(state, zielId, wert, jetzt) {
    const z = state.ziele.find(x => x.id === zielId), start = z.mass.art === 'runter' && !z.startwert ? { startwert: Number(wert) } : {};
    return daten().zielSpeichern(state, { ...start, id: zielId, kontostand: { wert: Math.round(Number(wert) * 100) / 100, tag: zeit().tagUndStunde(jetzt).tag } }, jetzt).state;
  }

  const api = { SCHLAF_TAGE, stand, eingeschlafen, naechsterSchritt, segmente, umschalten, freieWahl, schrittUmschalten, kontostandSetzen };
  root.KU = root.KU || {};
  root.KU.ziele = api;
  if (inNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
