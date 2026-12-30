// Projekte: etwas Größeres in kleinen Schritten. {art: 'projekt', titel, tag, bereich, notiz, stand: 'laeuft' | 'idee' | 'fertig', fertig: Tag, eintragId}
// Die Schritte sind normale To-dos mit projekt: Id und projektPlatz. Auf Heute steht je Projekt nur der nächste,
// Schritte mit eigenem Datum kommen an ihrem Tag. Höchstens drei Projekte laufen zugleich, der Rest wartet.
(function (root) {
  const inNode = typeof module !== 'undefined' && module.exports;
  const mod = n => (inNode ? require('./' + n + '.js') : root.KU[n]);
  const HOECHSTENS = 3;

  const alle = state => mod('stuecke').liste(state, 'projekt');
  const finde = (state, id) => mod('stuecke').finde(state, id);
  const setze = (state, id, felder, jetzt) => mod('stuecke').speichern(state, Object.assign({ id }, felder), jetzt).state;
  const eintrag = (state, felder, jetzt) => mod('daten').eintragSpeichern(state, felder, jetzt).state;
  const tagVon = jetzt => mod('zeit').tagUndStunde(jetzt).tag;

  // klein: ein aufgeteiltes To-do. Es zählt nicht zu den dreien und ist mit dem letzten Schritt von selbst fertig
  function geordnet(state) {
    const nach = f => (a, b) => (f(a) < f(b) ? -1 : f(a) > f(b) ? 1 : 0), l = alle(state).map(p => {
      if (!p.klein || p.stand !== 'laeuft') return p;
      const x = schritte(state, p.id);
      return x.length && x.every(y => y.fertig) ? Object.assign({}, p, { stand: 'fertig', fertig: x.reduce((m, y) => (y.fertig > m ? y.fertig : m), '') }) : p;
    });
    return {
      laeuft: l.filter(p => p.stand === 'laeuft').sort(nach(p => (p.tag || '9999') + p.titel)),
      ideen: l.filter(p => p.stand === 'idee').sort(nach(p => p.titel.toLowerCase())),
      fertig: l.filter(p => p.stand === 'fertig').sort(nach(p => p.fertig || '')).reverse(),
    };
  }

  const grosse = state => geordnet(state).laeuft.filter(p => !p.klein);

  const schritte = (state, id) => state.eintraege.filter(e => e.aktiv && e.projekt === id).sort((a, b) => (a.projektPlatz || 0) - (b.projektPlatz || 0))
    .map(e => ({ eintrag: e, fertig: mod('rhythmus').letzte(state, e.id) }));
  // Der erste offene ohne eigenes Datum; die mit Datum melden sich selbst
  const naechster = (state, id) => (schritte(state, id).find(x => !x.fertig && !x.eintrag.termin) || {}).eintrag || null;

  function schrittDazu(state, id, titel, jetzt) {
    const t = String(titel || '').trim();
    if (!t) return state;
    const platz = schritte(state, id).reduce((n, x) => Math.max(n, x.eintrag.projektPlatz || 0), 0) + 1;
    return eintrag(state, { art: 'aufgabe', pflicht: true, titel: t, bereich: finde(state, id).bereich || null, projekt: id, projektPlatz: platz }, jetzt);
  }
  function nachVorn(state, id, schrittId, jetzt) {
    const kleinster = schritte(state, id).reduce((n, x) => Math.min(n, x.eintrag.projektPlatz || 0), 0);
    return eintrag(state, { id: schrittId, projektPlatz: kleinster - 1 }, jetzt);
  }

  const vorsatz = titel => titel + ': ';
  // Ein vorhandenes To-do wird zum Schritt; „Projekt: “ vorn fällt weg, der Name steht ja darüber
  function holen(state, id, eintragId, jetzt) {
    const p = finde(state, id), e = state.eintraege.find(x => x.id === eintragId);
    const platz = schritte(state, id).reduce((n, x) => Math.max(n, x.eintrag.projektPlatz || 0), 0) + 1;
    const kurz = e.titel.toLowerCase().startsWith(vorsatz(p.titel).toLowerCase()) ? e.titel.slice(vorsatz(p.titel).length).trim() : e.titel;
    return eintrag(state, { id: eintragId, projekt: id, projektPlatz: platz, titel: kurz || e.titel }, jetzt);
  }
  // Offene einmalige To-dos, die noch zu nichts gehören
  const freie = state => state.eintraege.filter(e => e.aktiv && e.art === 'aufgabe' && !e.projekt && !e.zielId && !e.wegVon && !e.verabredung && !e.zaehler && !e.frei && !e.turnus && !e.gruppe && !mod('rhythmus').letzte(state, e.id));

  function anlegen(state, { titel, tag = null, bereich = null, eintragId = null, schritte: neue = [] }, jetzt) {
    const stand = grosse(state).length < HOECHSTENS ? 'laeuft' : 'idee';
    const r = mod('stuecke').speichern(state, { art: 'projekt', titel, tag, bereich, stand, eintragId }, jetzt);
    let s = r.state;
    const name = finde(s, r.id).titel;
    for (const e of freie(s)) if (e.titel.toLowerCase().startsWith(vorsatz(name).toLowerCase())) s = holen(s, r.id, e.id, jetzt);
    for (const t of neue) s = schrittDazu(s, r.id, t, jetzt);
    return { state: s, id: r.id };
  }

  // Ein To-do, vor dem man sich drückt, in kleine Schritte teilen. Eine Frist wandert mit
  const teilbar = e => !!(e && e.id && e.art === 'aufgabe' && !e.verabredung && !e.projekt && !e.wegVon && !e.zielId && !e.zaehler && !e.turnus && !e.gruppe);
  function teilen(state, eintragId, titel, jetzt) {
    const e = state.eintraege.find(x => x.id === eintragId), liste = titel.map(t => String(t).trim()).filter(Boolean);
    if (!teilbar(e) || !liste.length) return state;
    const r = mod('stuecke').speichern(state, { art: 'projekt', klein: true, titel: e.titel, tag: e.termin || null, bereich: e.bereich || null, stand: 'laeuft', eintragId: null }, jetzt);
    return mod('daten').eintragAus(liste.reduce((s, t) => schrittDazu(s, r.id, t, jetzt), r.state), eintragId, jetzt);
  }

  function aendern(state, id, felder, jetzt) {
    let s = setze(state, id, felder, jetzt);
    if ('bereich' in felder) for (const x of schritte(s, id)) if (!x.fertig && x.eintrag.bereich !== felder.bereich) s = eintrag(s, { id: x.eintrag.id, bereich: felder.bereich }, jetzt);
    return s;
  }

  // null, wenn schon drei laufen: dann entscheidet der User, was wartet
  function anfangen(state, id, jetzt, stattdessen) {
    let s = stattdessen ? setze(state, stattdessen, { stand: 'idee' }, jetzt) : state;
    const p = finde(s, id);
    if (!p.klein && grosse(s).filter(x => x.id !== id).length >= HOECHSTENS) return null;
    if (p.stand === 'fertig') s = mod('stuecke').zielHaken(s, p.eintragId, false, jetzt);
    return setze(s, id, { stand: 'laeuft', fertig: null }, jetzt);
  }
  const warten = (state, id, jetzt) => setze(state, id, { stand: 'idee' }, jetzt);
  const fertig = (state, id, jetzt) => mod('stuecke').zielHaken(setze(state, id, { stand: 'fertig', fertig: tagVon(jetzt) }, jetzt), finde(state, id).eintragId, true, jetzt);

  // Offene Schritte gehen nicht verloren, sie liegen danach wieder bei den To-dos
  function loeschen(state, id, jetzt) {
    const p = finde(state, id);
    let s = state;
    for (const x of schritte(s, id)) if (!x.fertig) s = eintrag(s, { id: x.eintrag.id, projekt: null, titel: vorsatz(p.titel) + x.eintrag.titel }, jetzt);
    return mod('stuecke').loeschen(s, id, jetzt);
  }

  // Wird es bis zum festen Tag eng? {offen, tage} oder null
  function eng(state, p, heute) {
    if (!p.tag || p.stand !== 'laeuft') return null;
    const offen = schritte(state, p.id).filter(x => !x.fertig).length, tage = mod('zeit').abstand(heute, p.tag);
    return offen && tage < offen * 2 ? { offen, tage } : null;
  }

  const istSchritt = state => { const ids = new Set(alle(state).map(p => p.id)); return e => !!e.projekt && ids.has(e.projekt); };
  // Schritte, die gerade nicht dran sind: spätere und die von wartenden oder fertigen Projekten
  function versteckt(state) {
    const laeuft = new Map(geordnet(state).laeuft.map(p => [p.id, (naechster(state, p.id) || {}).id])), schritt = istSchritt(state);
    return e => schritt(e) && !(laeuft.has(e.projekt) && (e.termin || laeuft.get(e.projekt) === e.id));
  }
  // Wo es eng wird zuerst, dann das Projekt, an dem am längsten nichts geschah
  function reihenfolge(state, heute) {
    const wert = new Map(geordnet(state).laeuft.map(p => [p.id, (eng(state, p, heute) ? '0' : '1') + schritte(state, p.id).reduce((m, x) => (x.fertig && x.fertig > m ? x.fertig : m), '')]));
    return (a, b) => { const x = wert.get(a.projekt) || '', y = wert.get(b.projekt) || ''; return x < y ? -1 : x > y ? 1 : 0; };
  }
  const name = (state, e) => { const p = e.projekt && finde(state, e.projekt); return p ? p.titel : null; };

  const ausZielen = state => mod('stuecke').ausZielen(state, 'projekt', /projekt/i, /\s+(gemacht|fertig|eingebaut|erledigt)$/);

  // Liste am Projekt: [{id, gruppe, text, tipp, da}]
  const listeStand = p => ({ da: p.liste.filter(x => x.da).length, von: p.liste.length });
  const listeSetzen = (state, id, fn, jetzt) => setze(state, id, { liste: fn(finde(state, id).liste || []) }, jetzt);
  const listeHaken = (state, id, was, jetzt) => listeSetzen(state, id, l => l.map(x => (x.id === was ? Object.assign({}, x, { da: !x.da }) : x)), jetzt);
  const listeWeg = (state, id, was, jetzt) => listeSetzen(state, id, l => l.filter(x => x.id !== was), jetzt);
  const listeDazu = (state, id, text, jetzt) => (String(text).trim() ? listeSetzen(state, id, l => [...l, { id: mod('daten').neueId(), gruppe: 'Eigenes', text: String(text).trim(), da: false }], jetzt) : state);

  const api = { listeStand, listeHaken, listeWeg, listeDazu, HOECHSTENS, geordnet, grosse, teilbar, teilen, schritte, naechster, schrittDazu, nachVorn, holen, freie, anlegen, aendern, anfangen, warten, fertig, loeschen, eng, istSchritt, versteckt, reihenfolge, name, ausZielen };
  root.KU = root.KU || {};
  root.KU.projekte = api;
  if (inNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
