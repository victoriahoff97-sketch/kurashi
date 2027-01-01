// Treffen: Ein Termin, der so heißt wie jemand aus deiner Liste („Michi“, „Kaffee mit Michi“, „Heike und Petra“), gehört zu dieser Person.
// Ihr Abstand zählt dann ab diesem Tag. Gespeichert wird dafür nichts: verschoben oder abgesagt, rechnet es von selbst neu.
// Abgehakt zählt er außerdem bei „Freunde getroffen“; erledigt.durch merkt sich den Termin, damit Zurücknehmen nur das trifft.
(function (root) {
  const inNode = typeof module !== 'undefined' && module.exports;
  const mod = n => (inNode ? require('./' + n + '.js') : root.KU[n]);

  const UND = /\s*(?:&|\+|,|\sund\s)\s*/iu;
  // Die Namen in „Mit Michi verabreden“, „Heike & Petra treffen“ oder einfach „Rainer“
  function namen(titel) {
    const t = String(titel || '').split(/[:(]/)[0].trim();
    const m = /^mit\s+(.+?)\s+(?:verabreden|treffen)/iu.exec(t) || /^(.+?)\s+(?:zum\s+.+\s)?(?:treffen|einladen|besuchen|schreiben|anrufen)$/iu.exec(t);
    return (m ? m[1] : t).split(UND).map(x => x.trim()).filter(Boolean);
  }

  // Ein Name zählt am Anfang, nach „mit“, „bei“, „zu“ oder in einer Aufzählung
  const KEIN_TREFFEN = /geburtstag|geschenk|anrufen|schreiben/iu;
  const kommtVor = (name, titel) => new RegExp('(?:^|(?<!\\p{L})(?:mit|bei|zu|und)\\s+|[&+,]\\s*)' + name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?!\\p{L})', 'iu').test(titel);
  const passt = (person, titel) => { const n = namen(person.titel); return n.length > 0 && n.every(x => kommtVor(x, titel)); };

  const istTermin = e => !!(e.verabredung && !e.turnus && !KEIN_TREFFEN.test(e.titel || ''));
  // Wer zu einem Termin gehört; er darf auch erst im Entstehen sein
  const leute = (state, e) => (istTermin(e) ? state.eintraege.filter(p => p.aktiv && p.art === 'mensch' && passt(p, e.titel.trim())) : []);

  // Der letzte Tag mit einem Treffen, auch wenn er noch kommt; „heute nicht“ weggeklickt heißt: fand nicht statt
  function letztes(state, person) {
    let l = null;
    for (const e of state.eintraege) {
      if (!e.aktiv || !e.termin || !istTermin(e) || (l && e.termin <= l) || ((state.tage[e.termin] || {}).nicht || []).includes(e.id)) continue;
      if (passt(person, e.titel)) l = e.termin;
    }
    return l;
  }
  // Ab hier zählt der Abstand: der letzte Haken oder das letzte Treffen
  function zuletzt(state, e) {
    const haken = mod('rhythmus').letzte(state, e.id), t = e.art === 'mensch' ? letztes(state, e) : null;
    return !haken || (t && t > haken) ? t : haken;
  }

  const bereich = (state, e) => { const p = leute(state, e).find(x => x.bereich); return p ? p.bereich : null; };

  const freunde = state => state.eintraege.find(e => e.aktiv && e.art === 'gewohnheit' && /freunden? (?:gemacht|getroffen)/i.test(e.titel + ' ' + (e.kurz || '')));
  const finde = (s, id, tag) => s.erledigt.find(x => x.eintragId === id && x.tag === tag && !x.geloescht);
  function abgehakt(state, id, tag, jetzt) {
    const e = state.eintraege.find(x => x.id === id), f = e && leute(state, e).length && freunde(state);
    if (!f || finde(state, f.id, tag)) return state;
    const s = mod('daten').erledigen(state, f.id, jetzt, { tag });
    finde(s, f.id, tag).durch = id;
    return s;
  }
  function zurueck(state, id, tag, jetzt) {
    const x = state.erledigt.find(y => y.durch === id && y.tag === tag && !y.geloescht);
    return x ? mod('daten').rueckgaengig(state, x.eintragId, tag, jetzt) : state;
  }

  // „Heike & Petra treffen“ und „Rainer“ heißen auch „Mit … verabreden“. Anderes, etwa „zum Essen einladen“, bleibt
  function einheitlich(titel) {
    const t = titel.trim(), m = /^(?!mit\s)(.+?)\s+treffen$/iu.exec(t), nur = m ? m[1] : t;
    return nur.split(UND).every(n => /^\p{Lu}[\p{L}-]*$/u.test(n)) ? 'Mit ' + nur.split(UND).join(', ').replace(/, ([^,]*)$/, ' und $1') + ' verabreden' : titel;
  }

  const api = { namen, leute, letztes, zuletzt, bereich, abgehakt, zurueck, einheitlich };
  root.KU = root.KU || {};
  root.KU.treffen = api;
  if (inNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
