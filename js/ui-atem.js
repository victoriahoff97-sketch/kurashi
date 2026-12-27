// Begleitete Atemübung: im Teich geht eine Seerose beim Einatmen auf und schließt sich beim Ausatmen. Das Handy vibriert
// leicht bei jedem Wechsel, damit die Augen zu bleiben können. Am Ende hakt sie sich selbst ab.
(function (root) {
  const KU = root.KU;
  const { h } = KU.dom;
  const VORLAUF = 4000;
  const TAKT = 50;
  const TIPP = { ein: 70, aus: [35, 90, 35], halt: 25, ende: 350 };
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
    if (el) { el.remove(); el = null; KU.uiTeich.atmen(null); }
    if (navigator.vibrate) navigator.vibrate(0);
    wach(false);
  }

  // Zuletzt gewählte Art, nur auf diesem Gerät
  const ART = 'kurashi-atemart';
  const artLesen = () => { try { const a = KU.ablage.ort().getItem(ART); return KU.atem.ARTEN[a] ? a : 'ruhig'; } catch (e) { return 'ruhig'; } };
  const artMerken = a => { try { KU.ablage.ort().setItem(ART, a); } catch (e) { /* dann beim nächsten Mal neu wählen */ } };

  const LAENGEN = [['kurz', '3 Atemzüge'], ['mittel', '3 Minuten'], ['lang', '5 Minuten']];
  const mal = n => (n > 1 ? 'Schon ' + n + '-mal diese Woche.' : '');

  function oeffnen(wunsch) {
    if (el) schliessen();
    KU.dom.schliesse();
    const app = KU.app;
    let laenge = wunsch || KU.atem.start(app.state, app.heute()), art = artLesen();
    let ms = -VORLAUF, zuletzt = performance.now(), schritt = null, fertig = false;

    const wort = h('div', { class: 'atem-wort', 'aria-live': 'polite' });
    const rest = h('div', { class: 'atem-rest' });
    const neu = () => { ms = -VORLAUF; schritt = null; zeigen(); };
    const wahlArt = Object.entries(KU.atem.ARTEN).map(([id, a]) => h('button', { class: 'atem-wahl', 'data-id': id, onclick: () => { art = id; artMerken(id); neu(); } }, a.name, h('small', {}, a.text)));
    const wahlLaenge = LAENGEN.map(([id, name]) => h('button', { class: 'atem-wahl', 'data-id': id, onclick: () => { laenge = id; neu(); } }, name));
    const wahl = h('div', { class: 'atem-arten' }, h('div', { class: 'atem-reihe' }, wahlArt), h('div', { class: 'atem-reihe' }, wahlLaenge));
    const ende = h('button', { class: 'atem-ende', onclick: () => {
      // Drei ganze Atemzüge zählen, auch wenn man vorher beendet
      if (!fertig && KU.atem.lage(Math.max(0, ms), laenge, art).zug > KU.atem.KURZ) app.aendern(s => KU.atem.geschafft(s, 'kurz', app.jetzt()));
      schliessen();
    } }, 'Beenden');
    const unten = h('div', { class: 'atem-unten' }, wahl, ende);
    el = h('div', { class: 'atem', role: 'dialog', 'aria-label': 'Atemübung' }, h('div', { class: 'atem-oben' }, wort, rest), unten);
    document.body.appendChild(el);
    // Der Teich fragt in jedem Bild nach, wie weit die Seerose offen ist, deshalb läuft sie ohne Stufen
    const offenGerade = () => {
      const l = KU.atem.lage(Math.max(0, ms + Math.min(performance.now() - zuletzt, 1500)), laenge, art);
      return fertig ? 1 : l.fertig ? 0 : (1 - Math.cos(Math.PI * l.groesse)) / 2;
    };
    KU.uiTeich.atmen(offenGerade);
    wach(true);

    function zeigen() {
      wahlArt.forEach(k => k.setAttribute('aria-pressed', String(k.dataset.id === art)));
      wahlLaenge.forEach(k => k.setAttribute('aria-pressed', String(k.dataset.id === laenge)));
      el.classList.toggle('laeuft', ms >= 0);
      if (ms < 0) { wort.textContent = 'Mach es dir bequem'; rest.textContent = navigator.vibrate && innerWidth < 900 ? 'Du kannst die Augen schließen, das Handy gibt dir den Takt.' : 'Die Seerose zeigt dir den Takt.'; return; }
      const l = KU.atem.lage(ms, laenge, art);
      if (l.fertig) {
        fertig = true;
        clearInterval(uhr);
        vibrieren('ende');
        wach(false);
        app.aendern(s => KU.atem.geschafft(s, laenge, app.jetzt()));
        wort.textContent = 'Geschafft';
        const e = KU.atem.eintrag(app.state);
        rest.textContent = e ? 'Ist abgehakt. ' + mal(KU.atem.dieseWoche(app.state, app.heute())) : 'Schön, dass du dir die Zeit genommen hast.';
        ende.textContent = 'Fertig';
        wahl.hidden = true;
        // Noch keine Gewohnheit: hier ist der richtige Moment, eine daraus zu machen
        if (!e) unten.prepend(h('button', { class: 'atem-ende haupt', onclick: () => { schliessen(); KU.uiWeg.formular('runterkommen'); } }, 'Zur Gewohnheit machen'));
        return;
      }
      const s = l.zug + '/' + l.nr;
      if (s !== schritt) { schritt = s; wort.textContent = l.wort; vibrieren(l.phase); }
      rest.textContent = laenge === 'kurz' ? l.zug + ' von ' + KU.atem.KURZ : 'noch ' + Math.floor(l.rest / 60) + ':' + String(l.rest % 60).padStart(2, '0');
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
      h('p', { class: 'leise' }, 'Beim Einatmen geht die Seerose auf, beim Ausatmen schließt sie sich.'),
      h('div', { class: 'reihe-knoepfe links' }, h('button', { class: 'knopf', onclick: () => oeffnen('kurz') }, '3 Atemzüge'), h('button', { class: 'knopf', onclick: () => oeffnen('lang') }, '5 Minuten')));
  }

  // Kachel auf der Heute-Seite
  const ROSE = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true"><path d="M12 20c-5 0-8-3-9-8 3 0 5 1 6 2-1-4 0-8 3-11 3 3 4 7 3 11 1-1 3-2 6-2-1 5-4 8-9 8z"/></svg>';
  function kachel(tag) {
    const s = KU.app.state, e = KU.atem.eintrag(s);
    const heute = e && KU.rhythmus.heuteErledigt(s, e.id, tag), n = KU.atem.dieseWoche(s, tag);
    const laenge = LAENGEN.find(x => x[0] === KU.atem.start(s, tag))[1];
    return h('button', { class: 'atem-kachel', onclick: () => oeffnen() }, h('span', { class: 'kachel-oben', html: ROSE }, 'Atmen'), h('strong', {}, heute ? 'Heute geschafft' : laenge),
      h('span', {}, mal(n) || 'Die Seerose zeigt dir den Takt.'));
  }

  // Dasselbe als Zeile in der Abendkarte am Handy
  function zeile(tag) {
    const s = KU.app.state, e = KU.atem.eintrag(s), heute = e && KU.rhythmus.heuteErledigt(s, e.id, tag);
    return h('button', { class: 'atem-zeile', onclick: () => oeffnen() }, h('span', { class: 'abend-ico', html: ROSE }),
      h('span', { class: 'abend-text' }, h('strong', {}, LAENGEN.find(x => x[0] === KU.atem.start(s, tag))[1] + ' atmen'), h('span', {}, heute ? 'Heute geschafft' : mal(KU.atem.dieseWoche(s, tag)) || 'Die Seerose zeigt dir den Takt.')),
      h('span', { class: 'abend-pfeil', 'aria-hidden': 'true' }, '›'));
  }

  root.KU.uiAtem = { zeile, oeffnen, schliessen, offen: () => !!el, karte, kachel };
})(typeof globalThis !== 'undefined' ? globalThis : this);
