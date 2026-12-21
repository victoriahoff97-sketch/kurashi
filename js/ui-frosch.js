// Frosch-Ablauf: „Wie lange fühlt es sich an?“ → Los (Stoppuhr) → Erledigt → gefühlt gegen echt.
// Die Startzeit liegt in sessionStorage, damit ein Neuladen die Stoppuhr nicht verliert.
(function (root) {
  const KU = root.KU;
  const { h, oeffne, schliesse } = KU.dom;
  const MERK = 'kurashi-frosch';
  let takt = null;

  const merken = w => { try { w ? sessionStorage.setItem(MERK, JSON.stringify(w)) : sessionStorage.removeItem(MERK); } catch (e) { /* egal */ } };
  const gemerkt = () => { try { return JSON.parse(sessionStorage.getItem(MERK) || 'null'); } catch (e) { return null; } };
  const mmss = ms => { const s = Math.max(0, Math.floor(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

  function oeffnen(eintragId) {
    const e = KU.app.state.eintraege.find(x => x.id === eintragId);
    if (!e) return;
    const lauf = gemerkt();
    if (lauf && lauf.id === eintragId) return laeuft(e, lauf);
    const stat = KU.frosch.statistik(KU.app.state);
    const feld = h('input', { type: 'number', inputmode: 'numeric', min: '1', placeholder: 'Minuten' });
    const fehler = h('div', { class: 'fehler' });
    const los = () => {
      const g = Math.round(Number(feld.value));
      if (!(g >= 1)) { fehler.textContent = 'Wie viele Minuten fühlt es sich an?'; return; }
      const w = { id: eintragId, gefuehlt: g, start: Date.now() };
      merken(w);
      laeuft(e, w);
    };
    feld.addEventListener('keydown', ev => { if (ev.key === 'Enter') los(); });
    oeffne([
      h('p', { class: 'frosch-schritt' }, e.ersterSchritt || e.titel),
      e.ersterSchritt ? h('p', { class: 'leise' }, 'Danach: ' + e.titel) : null,
      h('label', { class: 'leise' }, 'Wie lange fühlt es sich an?'), feld, fehler,
      stat.anzahl ? h('p', { class: 'leise' }, 'Deine Frösche dauern echt im Schnitt ' + stat.schnittEcht + ' Min.') : null,
      h('div', { class: 'reihe-knoepfe' },
        h('button', { class: 'knopf', onclick: schliesse }, 'Später'),
        h('button', { class: 'knopf haupt', onclick: los }, 'Los')),
    ], 'Frosch');
  }

  function laeuft(e, w) {
    const uhr = h('div', { class: 'stoppuhr' }, mmss(Date.now() - w.start));
    clearInterval(takt);
    takt = setInterval(() => { if (document.body.contains(uhr)) uhr.textContent = mmss(Date.now() - w.start); else clearInterval(takt); }, 1000);
    const fertig = () => {
      clearInterval(takt);
      const echt = Math.max(1, Math.round((Date.now() - w.start) / 60000));
      merken(null);
      KU.app.aendern(s => KU.daten.erledigen(s, e.id, KU.app.jetzt(), { gefuehltMin: w.gefuehlt, echtMin: echt }));
      oeffne([
        h('div', { class: 'frosch-ergebnis' },
          h('div', {}, 'gefühlt ', h('b', {}, w.gefuehlt), ' Min'),
          h('div', { class: 'echt' }, 'echt ', h('b', {}, echt), ' Min')),
        h('p', { class: 'leise' }, 'Frosch Nr. ' + KU.frosch.statistik(KU.app.state).anzahl + ' in diesem Jahr.'),
        h('div', { class: 'reihe-knoepfe' }, h('button', { class: 'knopf haupt', onclick: schliesse }, 'Schön')),
      ], 'Frosch geschafft');
    };
    oeffne([
      h('p', { class: 'frosch-schritt' }, e.ersterSchritt || e.titel), uhr,
      h('p', { class: 'leise' }, 'Gefühlt: ' + w.gefuehlt + ' Min'),
      h('button', { class: 'knopf haupt gross', onclick: fertig }, 'Erledigt'),
      h('div', { class: 'reihe-knoepfe' }, h('button', { class: 'link', onclick: () => { clearInterval(takt); merken(null); schliesse(); } }, 'Abbrechen')),
    ], 'Frosch läuft');
  }

  root.KU.uiFrosch = { oeffnen };
})(typeof globalThis !== 'undefined' ? globalThis : this);
