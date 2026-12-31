// Der Tag: morgens, abends und dazwischen, was an keine Uhrzeit gebunden ist (Block „tag“). Heute und Widget zeigen zuerst, was gerade dran ist.
// Eigene Reihenfolge per Verschieben: einstellungen.tagesordnung = {am, tag, liste: [eintragId]}, gilt für alle Tage.
// In welchen Block ein Eintrag gehört, steht am Eintrag selbst (tageszeit, siehe anfang.js).
// Verabredungen stehen für sich: sie haben ihre Uhrzeit.
(function (root) {
  const inNode = typeof module !== 'undefined' && module.exports;
  const mod = n => (inNode ? require('./' + n + '.js') : root.KU[n]);

  const STANDARD = { tag: 11, abend: 20 };

  // Bis wann es morgens ist und ab wann abends (einstellungen.tagesBeginn: tag, abend); der Abend liegt immer danach.
  // Mit tag: Läuft zu der Uhrzeit etwas Festes (Dienst bis 15 Uhr), beginnt der Block erst danach.
  function beginn(state, heute) {
    const b = state.einstellungen.tagesBeginn || {};
    const zahl = (x, sonst) => (Number.isInteger(x) && x >= 5 && x <= 23 ? x : sonst);
    const stunden = x => Number(x.slice(0, 2)) + Number(x.slice(3)) / 60;
    const fest = heute ? mod('tagesart').fuer(state, heute).filter(x => x.von && x.bis) : [];
    const danach = h => fest.reduce((ab, x) => (stunden(x.von) <= ab && ab < stunden(x.bis) ? Math.ceil(stunden(x.bis)) : ab), h);
    const tag = Math.min(22, danach(zahl(b.tag, STANDARD.tag)));
    return { tag, abend: Math.min(23, Math.max(tag + 1, danach(zahl(b.abend, STANDARD.abend)))) };
  }

  function beginnSetzen(state, welcher, stunde, jetzt) {
    const s = mod('daten').kopie(state);
    s.einstellungen.tagesBeginn = Object.assign(beginn(state), { [welcher]: Math.round(Number(stunde)) });
    s.einstellungen.geaendert = jetzt.getTime();
    return s;
  }

  // Nach Mitternacht ist noch Abend, bis um 4 Uhr der neue Tag beginnt
  function jetztDran(state, stunde, tag) {
    const b = beginn(state, tag);
    return stunde < mod('zeit').TAGESBEGINN || stunde >= b.abend ? 'abend' : stunde >= b.tag ? 'tag' : 'morgen';
  }

  const ordnung = state => state.einstellungen.tagesordnung || { am: 0, tag: null, liste: [] };

  // Die Verabredungen ausgenommen: [{id, name, liste}] in Tagesfolge
  function bloecke(state, tag, eintraege) {
    const o = ordnung(state);
    // „Zuerst“ vom Vorabend steht oben, bis an dem Tag selbst sortiert wird
    const zuerst = o.tag === tag ? null : mod('ruhe').zuerst(state, tag);
    const platz = new Map(o.liste.map((id, i) => [id, i]));
    const pause = o.tag === tag ? new Set() : mod('wieder').oben(state, tag); // nach einer Pause oben
    const rang = e => (e.id === zuerst ? -2 : pause.has(e.id) ? -1 : platz.has(e.id) ? platz.get(e.id) : Infinity);
    const block = e => (!e.tageszeit && e.id === mod('ruhe').zuerst(state, tag) ? 'morgen' : mod('anfang').tageszeit(e));
    const liste = eintraege.filter(e => !e.verabredung).map((e, i) => [e, i])
      .sort(([a, i], [b, k]) => { const x = rang(a), y = rang(b); return x === y ? i - k : x - y; }).map(x => x[0]);
    return mod('anfang').ZEITEN.map(([id, name]) => ({ id, name, liste: liste.filter(e => block(e) === id) }));
  }

  // Will ich (Gewohnheiten, Schritte zu Zielen, Vorbereitungen) oder muss sein (Aufgaben, Haushalt)?
  const muss = (state, e) => !e.wegVon && mod('reihe').istAufgabe(state, e);

  // Einen Eintrag in den Block `zeit` legen. folge: alle offenen Einträge des Tages, wie sie danach stehen sollen.
  // Was heute nicht zu sehen ist, behält seinen Platz in der Reihenfolge.
  function verschieben(state, tag, id, zeit, folge, jetzt) {
    const s = mod('daten').kopie(state);
    const da = new Set(s.eintraege.filter(e => e.aktiv).map(e => e.id));
    const neu = folge.filter((x, i) => da.has(x) && folge.indexOf(x) === i);
    const liste = ordnung(s).liste.filter(x => da.has(x));
    for (const x of neu) if (!liste.includes(x)) liste.push(x);
    const plaetze = liste.map((x, i) => (neu.includes(x) ? i : -1)).filter(i => i >= 0);
    plaetze.forEach((i, k) => { liste[i] = neu[k]; });
    s.einstellungen.tagesordnung = { am: jetzt.getTime(), tag, liste };
    s.einstellungen.geaendert = jetzt.getTime();
    const vorher = bloecke(state, tag, state.eintraege.filter(e => e.id === id)).find(b => b.liste.length);
    const e = s.eintraege.find(x => x.id === id && x.aktiv);
    if (e && vorher && vorher.id !== zeit) { e.tageszeit = zeit; e.geaendert = jetzt.getTime(); }
    return s;
  }

  const api = { beginn, beginnSetzen, jetztDran, bloecke, muss, verschieben };
  root.KU = root.KU || {};
  root.KU.tagesplan = api;
  if (inNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
