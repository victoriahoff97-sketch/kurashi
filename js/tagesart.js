// Was für ein Tag es ist: Homeoffice oder Büro und eigene feste Zeiten (Dienst, Unterricht), die man selbst benennt.
// einstellungen.festeZeiten = {am, liste: [{id, name, von: 'HH:MM' | null, bis, tage: [Wochentag 0–6]}]}
// tage[tag].festes = {am, liste: [id]} nur, wenn es von den üblichen Wochentagen abweicht
// einstellungen.wocheGefragt = Montag der Woche, die sonntags schon angesehen ist
(function (root) {
  const inNode = typeof module !== 'undefined' && module.exports;
  const mod = n => (inNode ? require('./' + n + '.js') : root.KU[n]);

  const alle = state => (state.einstellungen.festeZeiten || {}).liste || [];
  const uhr = x => (/^\d{2}:\d{2}$/.test(x || '') ? x : null);

  function schreiben(state, liste, jetzt) {
    const s = mod('daten').kopie(state);
    s.einstellungen.festeZeiten = { am: jetzt.getTime(), liste };
    s.einstellungen.geaendert = jetzt.getTime();
    return s;
  }

  function speichern(state, felder, jetzt) {
    const name = String(felder.name || '').trim();
    if (!name) throw new Error('name');
    const von = uhr(felder.von), bis = uhr(felder.bis);
    const neu = { id: felder.id || mod('daten').neueId(), name, von, bis: von && bis > von ? bis : null, tage: felder.tage || [] };
    const da = alle(state).some(x => x.id === neu.id);
    return { state: schreiben(state, da ? alle(state).map(x => (x.id === neu.id ? neu : x)) : [...alle(state), neu], jetzt), id: neu.id };
  }
  const loeschen = (state, id, jetzt) => schreiben(state, alle(state).filter(x => x.id !== id), jetzt);

  function fuer(state, tag) {
    const eigen = ((state.tage[tag] || {}).festes || {}).liste;
    return alle(state).filter(x => (eigen ? eigen.includes(x.id) : x.tage.includes(mod('zeit').wochentag(tag))))
      .map((x, i) => [x, i]).sort(([a, i], [b, k]) => (a.von || '99').localeCompare(b.von || '99') || i - k).map(x => x[0]);
  }

  function setzen(state, tag, id, an, jetzt) {
    const s = mod('daten').kopie(state);
    const ids = fuer(state, tag).map(x => x.id).filter(x => x !== id);
    const t = mod('ruhe').tagHolen(s, tag);
    t.festes = { am: jetzt.getTime(), liste: an ? [...ids, id] : ids };
    t.geaendert = jetzt.getTime();
    return s;
  }

  // Was für den Tag gilt: Eingetragenes, sonst am Wochenende frei
  function ort(state, tag) {
    const t = state.tage[tag] || {};
    if (t.ort) return t.ort;
    if ((t.voll || []).includes('buero')) return 'buero';
    return [0, 6].includes(mod('zeit').wochentag(tag)) ? 'frei' : null;
  }

  // ort: 'zuhause' | 'buero' | 'frei' | null. Ein Bürotag ist wie bisher ein voller Tag.
  function ortSetzen(state, tag, ort, jetzt) {
    let s = mod('daten').tagNotieren(state, tag, { ort }, jetzt);
    const voll = s.tage[tag].voll || [];
    const neu = [...(ort === 'buero' ? ['buero'] : []), ...voll.filter(x => x !== 'buero')];
    if (neu.length !== voll.length) s = mod('ruhe').vollSetzen(s, tag, neu, jetzt);
    return s;
  }

  // Sonntags: der Montag der kommenden Woche, solange sie noch nicht angesehen ist; sonst null
  function fragen(state, tag) {
    if (mod('zeit').wochentag(tag) !== 0) return null;
    const montag = mod('zeit').plusTage(tag, 1);
    return state.einstellungen.wocheGefragt === montag ? null : montag;
  }
  function gefragt(state, montag, jetzt) {
    const s = mod('daten').kopie(state);
    s.einstellungen.wocheGefragt = montag;
    s.einstellungen.geaendert = jetzt.getTime();
    return s;
  }

  const api = { alle, speichern, loeschen, fuer, setzen, ort, ortSetzen, fragen, gefragt };
  root.KU = root.KU || {};
  root.KU.tagesart = api;
  if (inNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
