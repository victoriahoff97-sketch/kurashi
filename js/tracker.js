// Punkt-Tracker der Monatsseite, Wochenpunkte und die Zahlen fürs Abendritual.
// Kreis-Zustände: voll, mini (Kreis mit Punkt), leer, zukunft.
(function (root) {
  const inNode = typeof module !== 'undefined' && module.exports;
  const zeit = () => (inNode ? require('./zeit.js') : root.KU.zeit);
  const daten = () => (inNode ? require('./daten.js') : root.KU.daten);

  const MAX_REIHEN = 8;
  const OHNE_BEREICH = 'cha';

  const treffen = () => (inNode ? require('./treffen.js') : root.KU.treffen);

  function farbe(state, eintrag) {
    const id = eintrag.bereich || treffen().bereich(state, eintrag), b = state.einstellungen.bereiche.find(x => x.id === id);
    return b ? b.farbe : OHNE_BEREICH;
  }

  const reihen = state => state.eintraege.filter(e => e.aktiv && e.imTracker)
    .sort((a, b) => (a.erstellt < b.erstellt ? -1 : a.erstellt > b.erstellt ? 1 : 0)).slice(0, MAX_REIHEN);

  // Kreis mit Punkt nur für selbst gewählte Mini-Varianten; bei wenig Batterie zählt Kleines ganz
  const klein = er => !!er.mini && !er.ganz;

  function index(state) {
    const m = new Map();
    for (const e of daten().gezaehlt(state)) m.set(e.eintragId + '|' + e.tag, e);
    return m;
  }

  function monat(state, m, heute) {
    const idx = index(state);
    const tage = zeit().tageImMonat(m);
    return reihen(state).map(e => ({
      id: e.id, titel: e.kurz || e.titel, farbe: farbe(state, e),
      tage: tage.map(t => {
        if (t > heute) return 'zukunft';
        const er = idx.get(e.id + '|' + t);
        return er ? (klein(er) ? 'mini' : 'voll') : 'leer';
      }),
    }));
  }

  // Alltagsbereiche: ein Kreis pro Bereich, voll sobald irgendetwas daraus passiert ist
  const alltag = state => state.einstellungen.bereiche.filter(b => b.alltag !== false);
  function bereichVon(state, e) {
    if (e.bereich) return e.bereich;
    const p = e.gruppe && state.eintraege.find(x => x.id === e.gruppe);
    return p ? p.bereich : treffen().bereich(state, e);
  }
  function proTagUndBereich(state) {
    const nachId = new Map(state.eintraege.map(e => [e.id, e]));
    const m = new Map();
    for (const er of daten().gezaehlt(state)) {
      const e = nachId.get(er.eintragId);
      if (!e) continue;
      const b = bereichVon(state, e);
      if (!b) continue;
      const k = b + '|' + er.tag;
      if (!m.has(k)) m.set(k, []);
      m.get(k).push({ e, mini: klein(er), notiz: er.notiz });
    }
    return m;
  }
  const zustand = liste => (!liste || !liste.length ? 'leer' : liste.some(x => !x.mini) ? 'voll' : 'mini');

  function bereichsKreise(state, tag) {
    const m = proTagUndBereich(state);
    return alltag(state).map(b => {
      const liste = m.get(b.id + '|' + tag) || [];
      // Sammelkarte nicht nennen, wenn ein Unterpunkt da ist
      const was = liste.filter(x => x.notiz || !liste.some(y => y.e.gruppe === x.e.id)).map(x => x.notiz || x.e.kurz || x.e.titel.split(':')[0]);
      return { id: b.id, name: b.name, farbe: b.farbe, zustand: zustand(liste), was: [...new Set(was)] };
    });
  }

  const nachErstellt = (a, b) => (a.erstellt < b.erstellt ? -1 : a.erstellt > b.erstellt ? 1 : 0);

  // Eigene Punkt-Reihe nur für Gewohnheiten, deren Strähne zählt (imTracker)
  const unterzeilen = (state, bereichId, mon) => state.eintraege
    .filter(e => e.aktiv && e.imTracker && !e.gruppe && !(e.ab && e.ab.slice(0, 7) > mon) && bereichVon(state, e) === bereichId).sort(nachErstellt);

  // Auswertung eines Bereichs: alles daraus mit Anzahl im Monat und letztem Mal (Sammelkarte → ihre Unterpunkte)
  // mon: 'YYYY-MM' (ein Monat) oder 'YYYY' (das ganze Jahr)
  function bereichRueckblick(state, bereichId, mon) {
    const tage = { has: t => t.slice(0, mon.length) === mon && daten().zaehltAm(state, t) };
    const er = daten().erledigungen(state);
    const aktiv = state.eintraege.filter(e => e.aktiv && !e.zaehler);
    const hatKinder = new Set(aktiv.filter(e => e.gruppe).map(e => e.gruppe));
    // An der Sammelkarte selbst zählt nur, was nicht in ihrer Liste steht
    const kind = new Map(aktiv.filter(e => e.gruppe).map(e => [e.id, e.gruppe])), mitKind = new Set(er.filter(x => kind.has(x.eintragId)).map(x => kind.get(x.eintragId) + '|' + x.tag));
    const anderes = (e, x) => x.eintragId === e.id && (!!x.notiz || !mitKind.has(e.id + '|' + x.tag));
    return aktiv.filter(e => bereichVon(state, e) === bereichId && (!hatKinder.has(e.id) || er.some(x => tage.has(x.tag) && anderes(e, x))) && (!e.frei || er.some(x => x.eintragId === e.id && tage.has(x.tag))))
      .map((e, i) => {
        const sammel = hatKinder.has(e.id), meine = er.filter(x => (sammel ? anderes(e, x) : x.eintragId === e.id));
        const zuletzt = meine.reduce((m, x) => (!m || x.tag > m ? x.tag : m), null);
        const drin = meine.filter(x => tage.has(x.tag));
        const summe = e.menge ? Math.round(drin.reduce((n, x) => n + (Number(x.menge) || 0), 0) * 10) / 10 : null;
        return { id: e.id, titel: (e.kurz || e.titel.split(':')[0]) + (sammel ? ': anderes' : ''), art: e.art, anzahl: drin.length, summe, einheit: e.menge || null, zuletzt, i };
      })
      .sort((a, b) => (b.anzahl - a.anzahl) || ((b.zuletzt || '') < (a.zuletzt || '') ? -1 : (b.zuletzt || '') > (a.zuletzt || '') ? 1 : 0) || (a.i - b.i))
      .map(({ i, ...x }) => x);
  }

  function bereichsMonat(state, mon, heute) {
    const m = proTagUndBereich(state);
    const idx = index(state);
    const tage = zeit().tageImMonat(mon);
    const nachErstellt = (a, b) => (a.erstellt < b.erstellt ? -1 : a.erstellt > b.erstellt ? 1 : 0);
    return alltag(state).map(b => ({
      id: b.id, name: b.name, farbe: b.farbe,
      tage: tage.map(t => (t > heute ? 'zukunft' : zustand(m.get(b.id + '|' + t)))),
      gewohnheiten: unterzeilen(state, b.id, mon).map(e => {
        const z = tage.map(t => { if (t > heute) return 'zukunft'; const er = idx.get(e.id + '|' + t); return er ? (klein(er) ? 'mini' : 'voll') : 'leer'; });
        return { id: e.id, titel: e.kurz || e.titel.split(':')[0], tage: z, anzahl: z.filter(x => x === 'voll' || x === 'mini').length };
      }),
    }));
  }

  function abend(state, tag) {
    const heute = daten().erledigungen(state).filter(e => e.tag === tag);
    const nachId = new Map(state.eintraege.map(e => [e.id, e]));
    const erledigt = heute.map(er => nachId.get(er.eintragId)).filter(Boolean);
    const erledigtIds = new Set(erledigt.map(e => e.id));
    const fr = heute.find(er => er.echtMin != null && nachId.get(er.eintragId));
    const zeilen = reihen(state);
    const menschen = state.eintraege.filter(e => e.aktiv && e.art === 'mensch' && !zeilen.includes(e));
    return {
      erledigt: erledigt.filter(e => !e.gruppe).map(e => ({ id: e.id, titel: e.kurz || e.titel, farbe: farbe(state, e) })),
      frosch: fr ? { titel: nachId.get(fr.eintragId).titel, gefuehltMin: fr.gefuehltMin, echtMin: fr.echtMin } : null,
      kreise: zeilen.filter(e => erledigtIds.has(e.id)).length,
      nachtragen: [...zeilen, ...menschen].filter(e => !erledigtIds.has(e.id) && !(e.ab && e.ab > tag)).slice(0, 4),
      morgenGroesse: state.einstellungen.reihengroesse[zeit().wochentag(zeit().plusTage(tag, 1))] ?? 7,
    };
  }

  // Wie viele Tage war in jedem Bereich etwas – für einen Zeitraum ('YYYY' oder 'YYYY-MM')
  function bereichsBilanz(state, zeitraum) {
    const m = proTagUndBereich(state);
    const zahl = new Map();
    for (const k of m.keys()) { const [b, tag] = k.split('|'); if (tag.slice(0, zeitraum.length) === zeitraum) zahl.set(b, (zahl.get(b) || 0) + 1); }
    return state.einstellungen.bereiche.map(b => ({ id: b.id, name: b.name, farbe: b.farbe, alltag: b.alltag !== false, tage: zahl.get(b.id) || 0 }));
  }

  const api = { bereichsBilanz, MAX_REIHEN, farbe, reihen, monat, abend, bereichsKreise, bereichsMonat, bereichVon, bereichRueckblick };
  root.KU = root.KU || {};
  root.KU.tracker = api;
  if (inNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
