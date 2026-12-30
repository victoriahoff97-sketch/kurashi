// Wochenseite (#/woche), vor allem fürs Tablet: sieben Tage mit Ort, festen Zeiten, Terminen und freien Zeiten.
// Tippen auf Freies trägt dort etwas ein, Termine lassen sich ziehen. Sonntags führt „Deine neue Woche“ hierher (#/woche?plan).
(function (root) {
  const KU = root.KU;
  const { h, oeffne, schliesse, melde } = KU.dom;
  const app = () => KU.app;
  const ui = () => KU.uiSeiten;
  const P = () => KU.wochenplan;
  const aendern = fn => app().aendern(st => fn(st, app().jetzt()));
  const HOCH = 38, ZIEH = 6; // Pixel je Stunde; ab so vielen Pixeln ist es Ziehen statt Tippen
  const ORTE = { zuhause: 'Homeoffice', buero: 'Büro', frei: 'Frei' };
  let montag = null, plant = false;

  const oben = m => (m / 60 - P().VON) * HOCH;
  const lage = (von, bis) => { const a = Math.max(von, P().VON * 60), b = Math.min(bis, P().BIS * 60); return { top: oben(a) + 'px', height: Math.max(0, oben(b) - oben(a)) + 'px' }; };
  const kurz = m => (m % 60 ? P().uhr(m).replace(/^0/, '') : String(m / 60));

  function ortFenster(t) {
    const setze = ort => { schliesse(); aendern((s, j) => KU.tagesart.ortSetzen(s, t.tag, ort, j)); };
    const el = h('div', {}), zeigen = () => {
      const s = app().state, voll = (s.tage[t.tag] || {}).voll || [], fest = KU.tagesart.fuer(s, t.tag);
      el.replaceChildren(ui().chips(Object.entries(ORTE), o => KU.tagesart.ort(s, t.tag) === o, setze),
        h('p', { class: 'leise' }, 'Was ist an dem Tag noch?'),
        h('div', { class: 'wahl-chips' }, KU.tagesart.alle(s).map(f => h('button', { type: 'button', class: 'wahl-chip', 'aria-pressed': String(fest.includes(f)), onclick: () => { aendern((x, j) => KU.tagesart.setzen(x, t.tag, f.id, !fest.includes(f), j)); zeigen(); } }, f.name + (f.von ? ' ' + f.von : ''))),
          KU.ruhe.VOLL_ARTEN.filter(([id]) => id !== 'buero').map(([id, name]) => h('button', { type: 'button', class: 'wahl-chip', 'aria-pressed': String(voll.includes(id)), onclick: () => { aendern((x, j) => KU.ruhe.vollSetzen(x, t.tag, voll.includes(id) ? voll.filter(v => v !== id) : [...voll, id], j)); zeigen(); } }, name))),
        h('div', { class: 'reihe-knoepfe' }, h('button', { class: 'link', onclick: () => KU.uiWoche.festeZeiten(() => ortFenster(t)) }, 'Feste Zeiten ändern'), h('button', { class: 'knopf haupt', onclick: schliesse }, 'Fertig')));
    };
    zeigen();
    oeffne(el, KU.zeit.wochentagName(t.tag) + ', ' + KU.zeit.datumLang(t.tag));
  }

  function neu(tag, uhrzeit) {
    const titel = h('input', { type: 'text', placeholder: 'z. B. Arzt, Kaffee mit …' }), t = h('input', { type: 'date', value: tag }), u = h('input', { type: 'time', value: uhrzeit || '' }), fehler = h('div', { class: 'fehler', 'aria-live': 'polite' });
    const ok = () => {
      if (!titel.value.trim() || !t.value) { fehler.textContent = 'Name und Tag fehlen noch.'; return; }
      schliesse();
      aendern((s, j) => KU.daten.eintragSpeichern(s, { art: 'aufgabe', titel: titel.value, verabredung: true, pflicht: false, termin: t.value, uhrzeit: u.value || null }, j).state);
    };
    titel.addEventListener('keydown', e => { if (e.key === 'Enter') ok(); });
    oeffne([ui().feld('Was?', titel), h('div', { class: 'feld-reihe' }, ui().feld('Tag', t), ui().feld('Uhrzeit', u)), fehler, ui().knoepfe('Eintragen', ok)], 'Neuer Termin');
  }

  // Ziehen auf einen anderen Tag oder eine andere Uhrzeit, in Viertelstunden; oben im Kopf der Spalte = ohne Uhrzeit
  function ziehbar(el, x) {
    el.addEventListener('pointerdown', start => {
      if (start.button) return;
      let zieht = false, ziel = null;
      el.setPointerCapture(start.pointerId); // sofort, sonst entwischt ein schneller Zug
      const r = el.getBoundingClientRect(), griff = start.clientY - r.top;
      const bewegt = e => {
        if (!zieht && Math.hypot(e.clientX - start.clientX, e.clientY - start.clientY) < ZIEH) return;
        if (!zieht) { zieht = true; el.classList.add('zieht'); }
        el.style.transform = 'translate(' + (e.clientX - start.clientX) + 'px,' + (e.clientY - start.clientY) + 'px)';
        const sp = [...document.querySelectorAll('.wp-tag')].find(s => { const b = s.getBoundingClientRect(); return e.clientX >= b.left && e.clientX < b.right; });
        document.querySelectorAll('.wp-tag.ziel').forEach(s => s !== sp && s.classList.remove('ziel'));
        ziel = null;
        if (!sp) return;
        sp.classList.add('ziel');
        const g = sp.querySelector('.wp-raster').getBoundingClientRect(), y = e.clientY - griff - g.top;
        const m = Math.round((y / HOCH * 60 + P().VON * 60) / 15) * 15;
        ziel = { tag: sp.dataset.tag, uhrzeit: !x.eintrag.verabredung || e.clientY < g.top ? null : P().uhr(Math.min(P().BIS * 60 - 15, Math.max(P().VON * 60, m))) };
        el.dataset.uhr = ziel.uhrzeit || '';
      };
      const ende = e => {
        el.removeEventListener('pointermove', bewegt); el.removeEventListener('pointerup', ende); el.removeEventListener('pointercancel', ende);
        if (!zieht) return;
        el.addEventListener('click', c => { c.stopPropagation(); c.preventDefault(); }, { capture: true, once: true });
        const alt = { tag: x.eintrag.termin, uhrzeit: x.eintrag.uhrzeit || null };
        if (e.type === 'pointerup' && ziel && (ziel.tag !== alt.tag || ziel.uhrzeit !== alt.uhrzeit)) {
          aendern((s, j) => P().verschieben(s, x.eintrag.id, ziel.tag, ziel.uhrzeit, j));
          melde(x.eintrag.titel + ': ' + KU.zeit.wochentagName(ziel.tag) + (ziel.uhrzeit ? ', ' + ziel.uhrzeit : ''), ['Rückgängig', () => aendern((s, j) => P().verschieben(s, x.eintrag.id, alt.tag, alt.uhrzeit, j))]);
        } else app().zeichnen();
      };
      el.addEventListener('pointermove', bewegt); el.addEventListener('pointerup', ende); el.addEventListener('pointercancel', ende);
    });
    return el;
  }

  function eintrag(x, stil, klasse) {
    const e = x.eintrag, el = h('button', { class: 'wp-eintrag ' + klasse + (x.fertig ? ' fertig' : '') + (e.verabredung ? '' : ' todo'), style: Object.assign({ '--f': 'var(--' + KU.tracker.farbe(app().state, e) + ')' }, stil), title: e.titel, onclick: () => KU.uiEintrag.formular(app().state.eintraege.find(y => y.id === e.id)) },
      x.von !== null ? h('small', {}, e.uhrzeit) : null, h('span', {}, e.titel));
    return x.beweglich ? ziehbar(el, x) : el;
  }

  function spalte(t) {
    const s = app().state, heute = app().heute(), arten = new Map(KU.ruhe.VOLL_ARTEN);
    const raster = h('div', { class: 'wp-raster', style: { height: (P().BIS - P().VON) * HOCH + 'px' } },
      t.arbeit ? h('div', { class: 'wp-arbeit', style: lage(t.arbeit.von, t.arbeit.bis) }, 'Arbeit') : null,
      t.tag >= heute ? t.frei.map(f => h('button', { class: 'wp-frei', style: lage(f.von, f.bis), 'aria-label': 'Frei von ' + P().uhr(f.von) + ' bis ' + P().uhr(f.bis) + ', Termin eintragen', onclick: e => { const m = Math.floor((e.offsetY / HOCH * 60 + f.von) / 30) * 30; neu(t.tag, P().uhr(e.detail ? Math.min(Math.max(f.von, m), f.bis - 30) : f.von)); } }, h('span', {}, 'frei ' + kurz(f.von) + ' bis ' + kurz(f.bis)))) : null,
      t.feste.filter(f => f.von !== null).map(f => h('button', { class: 'wp-fest', style: lage(f.von, f.bis), onclick: () => ortFenster(t) }, h('small', {}, P().uhr(f.von) + ' bis ' + P().uhr(f.bis)), h('span', {}, f.name))),
      t.termine.map(x => eintrag(x, Object.assign(lage(x.von, x.bis), { left: 'calc(' + (x.spur / x.spuren) * 100 + '% + 3px)', width: 'calc(' + 100 / x.spuren + '% - 6px)' }), 'mit-uhr')));
    return h('div', { class: 'wp-tag' + (t.tag === heute ? ' heute' : '') + (t.tag < heute ? ' vorbei' : ''), 'data-tag': t.tag },
      h('div', { class: 'wp-kopf' }, h('button', { class: 'wp-datum', 'aria-label': 'Termin am ' + KU.zeit.wochentagName(t.tag) + ' eintragen', onclick: () => neu(t.tag, null) }, h('span', {}, KU.turnus.KURZ[KU.zeit.wochentag(t.tag)]), h('strong', {}, String(Number(t.tag.slice(8))))),
        h('button', { class: 'wp-ort ' + (t.ort || 'offen') + (t.sicher ? '' : ' vermutet'), onclick: () => ortFenster(t) }, ORTE[t.ort] || 'Wo?')),
      h('div', { class: 'wp-oben' }, t.unterwegs.map(r => h('a', { class: 'wp-reise', href: '#/reisen' }, r.titel)), t.voll.map(v => h('span', { class: 'wp-voll' }, arten.get(v) || v)), t.feste.filter(f => f.von === null).map(f => h('span', { class: 'wp-voll' }, f.name)), t.ohne.map(x => eintrag(x, {}, 'ohne-uhr'))),
      raster);
  }

  function zeitFenster() {
    const a = P().arbeitszeit(app().state), von = h('input', { type: 'time', value: a.von }), bis = h('input', { type: 'time', value: a.bis }), fehler = h('div', { class: 'fehler', 'aria-live': 'polite' });
    oeffne([h('p', { class: 'leise' }, 'An Werktagen gilt diese Zeit als belegt. Bei „Frei“ nicht.'), h('div', { class: 'feld-reihe' }, ui().feld('Von', von), ui().feld('Bis', bis)), fehler,
      ui().knoepfe('Speichern', () => { if (!von.value || bis.value <= von.value) { fehler.textContent = 'Das Ende muss nach dem Anfang liegen.'; return; } schliesse(); aendern((s, j) => P().arbeitszeitSetzen(s, von.value, bis.value, j)); })], 'Deine Arbeitszeit');
  }

  function zaehlt() {
    const l = P().punkte(app().state, montag), ideen = l.length < 3 ? P().vorschlaege(app().state, montag).slice(0, 3 - l.length) : [];
    return ui().karte('Was diese Woche zählt', l.map(p => h('div', { class: 'wp-punkt' + (p.fertig ? ' fertig' : '') }, h('button', { class: 'kreis-knopf klein' + (p.fertig ? ' an' : ''), 'aria-label': (p.fertig ? 'Doch offen: ' : 'Erledigt: ') + p.text, onclick: () => aendern((s, j) => P().punktHaken(s, montag, p.id, j)) }, p.fertig ? '✓' : ''),
      h('span', {}, p.text), h('button', { class: 'wp-weg', 'aria-label': 'Entfernen: ' + p.text, onclick: () => aendern((s, j) => P().punktWeg(s, montag, p.id, j)) }, '✕'))),
    ideen.length ? h('div', { class: 'wahl-chips' }, ideen.map(t => h('button', { type: 'button', class: 'wahl-chip vorschlag', 'aria-pressed': 'false', onclick: () => aendern((s, j) => P().punktDazu(s, montag, t, j)) }, '＋ ' + t))) : null,
    ui().dazuFeld('woche', 'Etwas Eigenes', t => aendern((s, j) => P().punktDazu(s, montag, t, j))));
  }

  function render(el) {
    const heute = app().heute(), z = KU.zeit;
    if (/[?&]plan/.test(location.hash)) { plant = true; montag = z.montag(z.plusTage(heute, 1)); history.replaceState(null, '', '#/woche'); }
    if (!montag) montag = z.montag(heute);
    const tage = P().woche(app().state, montag), sonntag = tage[6].tag, zu = n => { montag = n ? z.plusTage(montag, n) : z.montag(heute); app().zeichnen(); };
    const diese = montag === z.montag(heute), a = P().arbeitszeit(app().state);
    el.append(h('div', { class: 'wp-titel' }, h('div', {}, h('h1', { class: 'tag-titel' }, diese ? 'Diese Woche' : montag === z.plusTage(z.montag(heute), 7) ? 'Nächste Woche' : 'Woche'), h('p', { class: 'leise' }, (montag.slice(0, 7) === sonntag.slice(0, 7) ? Number(montag.slice(8)) + '.' : z.datumLang(montag)) + ' bis ' + z.datumLang(sonntag))),
      h('div', { class: 'wp-wege' }, h('button', { class: 'knopf rund', 'aria-label': 'Woche davor', onclick: () => zu(-7) }, '‹'), diese ? null : h('button', { class: 'knopf', onclick: () => zu(0) }, 'Diese Woche'), h('button', { class: 'knopf rund', 'aria-label': 'Woche danach', onclick: () => zu(7) }, '›'), h('button', { class: 'knopf haupt', onclick: () => neu(diese ? heute : montag, null) }, '＋ Termin'))));
    if (plant) el.append(h('div', { class: 'karte wp-plan' }, h('p', {}, 'Schau kurz durch: Wo arbeitest du an welchem Tag? Fehlt ein Termin? Und was zählt diese Woche?'), h('button', { class: 'knopf haupt', onclick: () => { plant = false; const m = montag; aendern((s, j) => KU.tagesart.gefragt(s, m, j)); melde('Deine Woche steht.'); } }, 'Meine Woche steht')));
    const stunden = Array.from({ length: P().BIS - P().VON }, (_, i) => h('span', { style: { top: i * HOCH + 'px' } }, String(P().VON + i)));
    el.append(h('div', { class: 'karte wp-blatt' }, h('div', { class: 'wp-woche', style: { '--stunde': HOCH + 'px' } }, h('div', { class: 'wp-stunden' }, h('div', { class: 'wp-kopf' }), h('div', { class: 'wp-oben' }), h('div', { class: 'wp-raster', style: { height: (P().BIS - P().VON) * HOCH + 'px' } }, stunden)), tage.map(spalte)),
      h('p', { class: 'leise klein wp-hilfe' }, 'Tippe auf Freies, um etwas einzutragen. Termine kannst du ziehen. ', h('button', { class: 'link', onclick: zeitFenster }, 'Arbeitszeit ' + a.von + ' bis ' + a.bis))), zaehlt());
  }

  root.KU.uiWochenplan = { render };
})(typeof globalThis !== 'undefined' ? globalThis : this);
