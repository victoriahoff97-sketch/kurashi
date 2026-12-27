// Für morgen bereitlegen: am Abend vor einem Termin außer Haus an Tasche und Notebook denken.
// eintrag.packen = true (Termin) · oder morgen ist ein voller Tag mit Büro, Schulung oder vor Ort
// einstellungen.packliste = [Text] · tage[tag].gepackt = [Text]
(function (root) {
  const inNode = typeof module !== 'undefined' && module.exports;
  const mod = n => (inNode ? require('./' + n + '.js') : root.KU[n]);

  const AB_STUNDE = 17;
  const VORGABE = ['Tasche an die Tür stellen', 'Notebook und Ladekabel einpacken'];

  // Wofür? Text oder null
  function noetig(state, tag, stunde) {
    if (stunde < AB_STUNDE) return null;
    const morgen = mod('zeit').plusTage(tag, 1);
    const t = mod('reihe').vorschau(state, tag, 1).find(x => x.tag === morgen && x.eintrag.verabredung && x.eintrag.packen);
    if (t) return t.eintrag.titel + (t.eintrag.uhrzeit ? ', ' + t.eintrag.uhrzeit.replace(/^0/, '') : '');
    const voll = (state.tage[morgen] && state.tage[morgen].voll) || [];
    const art = mod('ruhe').AUSSER_HAUS.find(a => voll.includes(a));
    return art ? mod('ruhe').VOLL_ARTEN.find(a => a[0] === art)[1] : null;
  }

  const liste = state => { const l = state.einstellungen.packliste; return l && l.length ? l : VORGABE; };
  function setzen(state, texte, jetzt) {
    const s = mod('daten').kopie(state);
    s.einstellungen.packliste = [...new Set(texte.map(x => x.trim()).filter(Boolean))];
    s.einstellungen.geaendert = jetzt.getTime();
    return s;
  }

  const gepackt = (state, tag) => (state.tage[tag] && state.tage[tag].gepackt) || [];
  function umschalten(state, tag, text, jetzt) {
    const s = mod('daten').kopie(state);
    const t = mod('ruhe').tagHolen(s, tag);
    const l = t.gepackt || [];
    t.gepackt = l.includes(text) ? l.filter(x => x !== text) : [...l, text];
    t.geaendert = jetzt.getTime();
    return s;
  }

  const api = { AB_STUNDE, noetig, liste, setzen, gepackt, umschalten };
  root.KU = root.KU || {};
  root.KU.packen = api;
  if (inNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
