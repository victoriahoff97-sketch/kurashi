// Begleitete Atemübung: ein Kreis wächst beim Einatmen und wird beim langen Ausatmen klein. Das Handy vibriert
// leicht bei jedem Wechsel, damit die Augen zu bleiben können. Am Ende hakt sie sich selbst ab.
(function (root) {
  const KU = root.KU;
  const { h } = KU.dom;
  const VORLAUF = 4000;
  const TAKT = 50;
  const TIPP = { ein: 70, aus: [35, 90, 35], ende: 350 };
  let el = null, uhr = null, sperre = null;

  const vibrieren = art => { if (navigator.vibrate) navigator.vibrate(TIPP[art]); };

  // Der Bildschirm bleibt an, sonst hielte das Handy nach einer halben Minute an
  function wach(an) {
    if (root.Huelle && typeof root.Huelle.wachBleiben === 'function') { try { root.Huelle.wachBleiben(an); } catch (e) { /* dann eben nicht */ } return; }
    if (an && navigator.wakeLock) navigator.wakeLock.request('screen').then(s => { if (el) sperre = s; else s.release(); }).catch(() => {});
    if (!an && sperre) { sperre.release().catch(() => {}); sperre = null; }
  }

  function schliessen() {
    clearInterval(uhr);
    if (el) { el.remove(); el = null; }
    if (navigator.vibrate) navigator.vibrate(0);
    wach(false);
  }

  function oeffnen(wunsch) {
    if (el) schliessen();
    KU.dom.schliesse();
    const app = KU.app;
    let laenge = wunsch || KU.atem.start(app.state, app.heute());
    let ms = -VORLAUF, zuletzt = performance.now(), phase = null, fertig = false;

    const kreis = h('div', { class: 'atem-kreis' });
    const wort = h('div', { class: 'atem-wort', 'aria-live': 'polite' }, 'Mach es dir bequem');
    const rest = h('div', { class: 'atem-rest' });
    const arten = [['kurz', '3 Atemzüge'], ['lang', '5 Minuten']];
    const wahl = arten.map(([id, name]) => h('button', { class: 'atem-wahl', onclick: () => { laenge = id; ms = -VORLAUF; phase = null; zeigen(); } }, name));
    const ende = h('button', { class: 'atem-ende', onclick: () => {
      // Drei ganze Atemzüge zählen, auch wenn man die fünf Minuten vorher beendet
      if (!fertig && KU.atem.lage(Math.max(0, ms), 'lang').zug > KU.atem.ZUEGE.kurz) app.aendern(s => KU.atem.geschafft(s, 'kurz', app.jetzt()));
      schliessen();
    } }, 'Beenden');
    el = h('div', { class: 'atem', role: 'dialog', 'aria-label': 'Atemübung' },
      h('div', { class: 'atem-oben' }, wahl), h('div', { class: 'atem-mitte' }, h('div', { class: 'atem-ring' }), kreis, wort), rest, ende);
    document.body.appendChild(el);
    wach(true);

    function zeigen() {
      wahl.forEach((k, i) => { k.setAttribute('aria-pressed', String(arten[i][0] === laenge)); });
      if (ms < 0) { wort.textContent = 'Mach es dir bequem'; kreis.style.transform = 'scale(.42)'; rest.textContent = 'Augen zu geht auch, das Handy tippt dich an.'; return; }
      const l = KU.atem.lage(ms, laenge);
      if (l.fertig) {
        fertig = true;
        clearInterval(uhr);
        vibrieren('ende');
        wach(false);
        app.aendern(s => KU.atem.geschafft(s, laenge, app.jetzt()));
        kreis.style.transform = 'scale(.42)';
        wort.textContent = 'Geschafft';
        rest.textContent = KU.atem.eintrag(app.state) ? 'Ist abgehakt.' : '';
        ende.textContent = 'Fertig';
        wahl.forEach(k => { k.hidden = true; });
        return;
      }
      if (l.phase !== phase) { phase = l.phase; wort.textContent = phase === 'ein' ? 'Einatmen' : 'Ausatmen'; vibrieren(phase); }
      const weich = (1 - Math.cos(Math.PI * l.groesse)) / 2;
      kreis.style.transform = 'scale(' + (0.42 + 0.58 * weich).toFixed(3) + ')';
      rest.textContent = laenge === 'kurz' ? l.zug + ' von ' + KU.atem.ZUEGE.kurz : 'noch ' + Math.floor(l.rest / 60) + ':' + String(l.rest % 60).padStart(2, '0');
    }
    zeigen();
    uhr = setInterval(() => {
      const n = performance.now();
      ms += Math.min(n - zuletzt, 1500); // war die App im Hintergrund, geht es dort weiter, wo man war
      zuletzt = n;
      zeigen();
    }, TAKT);
  }

  // Karte im Abendritual
  function karte(tag) {
    const e = KU.atem.eintrag(KU.app.state);
    const heute = e && KU.rhythmus.heuteErledigt(KU.app.state, e.id, tag);
    return h('div', { class: 'karte atem-karte' }, h('h3', {}, 'Runterkommen', heute ? h('span', { class: 'leise' }, '✓ geschafft') : null),
      h('p', { class: 'leise' }, 'Vier Sekunden ein, sechs aus. Der Kreis zeigt es dir.'),
      h('div', { class: 'reihe-knoepfe links' }, h('button', { class: 'knopf', onclick: () => oeffnen('kurz') }, '3 Atemzüge'), h('button', { class: 'knopf', onclick: () => oeffnen('lang') }, '5 Minuten')));
  }

  root.KU.uiAtem = { oeffnen, schliessen, offen: () => !!el, karte };
})(typeof globalThis !== 'undefined' ? globalThis : this);
