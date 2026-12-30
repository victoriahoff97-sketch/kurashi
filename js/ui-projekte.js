// Projekte (#/projekte): was gerade läuft als Karten mit Schritten, darunter was noch wartet und was geschafft ist.
(function (root) {
  const KU = root.KU;
  const { h, oeffne, schliesse, melde } = KU.dom;
  const app = () => KU.app;
  const ui = () => KU.uiSeiten;
  const P = () => KU.projekte;
  const aendern = fn => app().aendern(st => fn(st, app().jetzt()));
  const alleSchritte = new Set();
  const OFFEN = 5;

  function bereichFeld(wert) {
    return h('select', {}, [['', 'Ohne Bereich'], ...app().state.einstellungen.bereiche.map(b => [b.id, b.name])].map(([v, t]) => h('option', { value: v, selected: v === (wert || '') }, t)));
  }

  function fenster(p = {}) {
    const titel = h('input', { type: 'text', value: p.titel || '', placeholder: 'Was hast du vor?' }), tag = h('input', { type: 'date', value: p.tag || '' }), bereich = bereichFeld(p.bereich);
    const liste = p.id ? null : h('textarea', { rows: '4', placeholder: 'Maße nehmen\nAngebote einholen\nTermin ausmachen' }), notiz = p.id ? h('textarea', { rows: '3' }, p.notiz || '') : null;
    const fehler = h('div', { class: 'fehler', 'aria-live': 'polite' });
    const ok = () => {
      if (!titel.value.trim()) { fehler.textContent = 'Wie soll das Projekt heißen?'; return; }
      schliesse();
      const f = { titel: titel.value, tag: tag.value || null, bereich: bereich.value || null };
      if (p.id) return aendern((st, j) => P().aendern(st, p.id, Object.assign(f, { notiz: notiz.value.trim() }), j));
      let wartet = false;
      aendern((st, j) => { const r = P().anlegen(st, Object.assign(f, { eintragId: p.eintragId || null, schritte: liste.value.split(/\r?\n/).map(z => z.replace(/^\s*[-–•*]\s*/, '')) }), j); wartet = KU.stuecke.finde(r.state, r.id).stand === 'idee'; return r.state; });
      melde(wartet ? 'Drei Projekte laufen schon, dieses wartet noch.' : 'Projekt angelegt');
    };
    const wege = p.stand === 'laeuft' ? [h('button', { class: 'knopf', type: 'button', onclick: () => { schliesse(); aendern((st, j) => P().warten(st, p.id, j)); melde('Das Projekt wartet auf dich.'); } }, 'Vorerst ruhen lassen')] : [];
    oeffne([ui().feld('Projekt', titel), h('div', { class: 'feld-reihe' }, ui().feld('Bis wann (wenn es einen Tag gibt)', tag), ui().feld('Bereich', bereich)),
      liste ? ui().feld('Erste Schritte, einer je Zeile', liste) : ui().feld('Notizen', notiz), wege.length ? h('div', { class: 'buch-wege' }, wege) : null, fehler,
      ui().knoepfe('Speichern', ok, p.id ? h('button', { class: 'link', type: 'button', onclick: () => ui().sicher('„' + p.titel + '“ löschen? Offene Schritte liegen dann wieder bei deinen To-dos.', 'Löschen', () => aendern((st, j) => P().loeschen(st, p.id, j))) }, 'Löschen') : null)], p.id ? 'Projekt bearbeiten' : 'Neues Projekt');
  }

  function schrittFenster(p, e) {
    const titel = h('input', { type: 'text', value: e.titel }), tag = h('input', { type: 'date', value: e.termin || '' });
    const ok = () => { if (!titel.value.trim()) return titel.focus(); schliesse(); aendern((st, j) => KU.daten.eintragSpeichern(st, { id: e.id, titel: titel.value, termin: tag.value || null }, j).state); };
    oeffne([ui().feld('Schritt', titel), ui().feld('Fester Tag (wenn du magst)', tag),
      h('div', { class: 'buch-wege' }, h('button', { class: 'knopf', type: 'button', onclick: () => { schliesse(); aendern((st, j) => P().nachVorn(st, p.id, e.id, j)); } }, 'Als Nächstes'),
        h('button', { class: 'knopf', type: 'button', onclick: () => { schliesse(); aendern((st, j) => KU.reihe.holen(st, app().heute(), e.id, j)); melde('Steht jetzt bei Heute'); } }, '→ Heute')),
      ui().knoepfe('Speichern', ok, h('button', { class: 'link', type: 'button', onclick: () => { schliesse(); aendern((st, j) => KU.daten.eintragAus(st, e.id, j)); melde('Schritt entfernt'); } }, 'Entfernen'))], p.titel);
  }

  function holenFenster(p) {
    const liste = P().freie(app().state);
    oeffne([h('div', { class: 'wahl' }, liste.map(e => h('button', { class: 'wahl-knopf', onclick: () => { schliesse(); aendern((st, j) => P().holen(st, p.id, e.id, j)); } }, h('strong', {}, e.titel)))),
      h('div', { class: 'reihe-knoepfe' }, h('button', { class: 'knopf', onclick: schliesse }, 'Abbrechen'))], 'Welches To-do gehört dazu?');
  }

  function anfangen(p) {
    const s = P().anfangen(app().state, p.id, app().jetzt());
    if (s) return aendern((st, j) => P().anfangen(st, p.id, j));
    oeffne([h('p', { class: 'leise' }, 'Drei Projekte laufen schon. Welches darf so lange ruhen?'), h('div', { class: 'wahl' }, P().grosse(app().state).map(x => h('button', { class: 'wahl-knopf', onclick: () => { schliesse(); aendern((st, j) => P().anfangen(st, p.id, j, x.id)); } }, h('strong', {}, x.titel)))),
      h('div', { class: 'reihe-knoepfe' }, h('button', { class: 'knopf', onclick: schliesse }, 'Abbrechen'))], p.titel + ' anfangen');
  }

  const kurzTag = t => KU.zeit.datumLang(t) + (t.slice(0, 4) === app().heute().slice(0, 4) ? '' : ' ' + t.slice(0, 4));
  function bisText(p) {
    if (!p.tag) return null;
    const n = KU.zeit.abstand(app().heute(), p.tag);
    return 'bis ' + kurzTag(p.tag) + (n > 1 ? ' · noch ' + n + ' Tage' : n === 1 ? ' · morgen' : n === 0 ? ' · heute' : '');
  }

  const listeKnopf = p => { if (!p.liste) return null; const { da, von } = P().listeStand(p); return h('button', { class: 'pille klein', onclick: () => KU.uiListe.fenster(p.id) }, 'Liste · ' + da + ' von ' + von); };
  function karte(p) {
    const s = app().state, heute = app().heute(), alle = P().schritte(s, p.id), offen = alle.filter(x => !x.fertig), geschafft = alle.filter(x => x.fertig), n = P().naechster(s, p.id), eng = P().eng(s, p, heute);
    const b = s.einstellungen.bereiche.find(x => x.id === p.bereich), voll = alleSchritte.has(p.id);
    const zeile = x => h('div', { class: 'plan-zeile' + (x.fertig ? ' fertig' : '') },
      h('button', { class: 'kreis-knopf klein' + (x.fertig ? ' an' : ''), 'aria-label': (x.fertig ? 'Doch offen: ' : 'Geschafft: ') + x.eintrag.titel, onclick: () => aendern((st, j) => (x.fertig ? KU.daten.rueckgaengig(st, x.eintrag.id, x.fertig, j) : KU.daten.erledigen(st, x.eintrag.id, j))) }, x.fertig ? '✓' : ''),
      h('button', { class: 'plan-titel', onclick: () => schrittFenster(p, x.eintrag) }, x.eintrag.titel, x.fertig ? null : x.eintrag.termin ? h('small', {}, kurzTag(x.eintrag.termin)) : n && n.id === x.eintrag.id ? h('small', { class: 'naechster' }, 'als Nächstes') : null));
    const zeigen = voll ? [...offen, ...geschafft] : [...offen.slice(0, OFFEN), ...geschafft.slice(-1)], rest = alle.length - zeigen.length;
    return h('div', { class: 'karte projekt', style: { '--f': 'var(--' + (b ? b.farbe : 'matcha') + ')' } },
      h('h3', {}, p.titel, h('button', { class: 'link', 'aria-label': p.titel + ' bearbeiten', onclick: () => fenster(p) }, 'Bearbeiten')),
      bisText(p) ? h('p', { class: 'leise' }, bisText(p)) : null,
      alle.length ? h('div', { class: 'segmente' }, alle.map((x, i) => h('i', { class: 'seg' + (i < geschafft.length ? ' an' : '') }))) : null,
      eng ? h('p', { class: 'projekt-eng' }, eng.tage < 0 ? 'Der Tag ist vorbei. Passt ein neuer besser?' : (eng.offen === 1 ? 'Ein Schritt ist' : eng.offen + ' Schritte sind') + ' noch offen. Magst du heute einen gehen?') : null,
      p.notiz ? h('p', { class: 'projekt-notiz' }, p.notiz) : null, listeKnopf(p),
      zeigen.map(zeile),
      rest || voll && alle.length > OFFEN ? h('button', { class: 'link', onclick: () => { voll ? alleSchritte.delete(p.id) : alleSchritte.add(p.id); app().zeichnen(); } }, voll ? 'Weniger zeigen' : rest + ' weitere') : null,
      ui().dazuFeld(p.id, alle.length ? 'Nächster Schritt' : 'Womit fängst du an?', t => aendern((st, j) => P().schrittDazu(st, p.id, t, j))),
      h('div', { class: 'aktionen projekt-unten' }, alle.length && !offen.length ? h('button', { class: 'knopf haupt', onclick: () => fertig(p) }, 'Projekt abschließen') : h('button', { class: 'link', onclick: () => fertig(p) }, 'Abschließen'),
        P().freie(s).length ? h('button', { class: 'link', onclick: () => holenFenster(p) }, 'To-do dazuholen') : null));
  }
  function fertig(p) { aendern((st, j) => P().fertig(st, p.id, j)); melde(p.titel + ' ist geschafft.'); }

  const zeile = (p, knopf, klein) => h('div', { class: 'plan-zeile' }, h('button', { class: 'plan-titel', onclick: () => fenster(p) }, p.titel, klein ? h('small', {}, klein) : null), listeKnopf(p), h('button', { class: 'pille klein', onclick: () => anfangen(p) }, knopf));

  function render(el) {
    const s = app().state, g = P().geordnet(s), ideen = P().ausZielen(s);
    el.append(ui().kopf('Projekte', h('button', { class: 'knopf haupt', onclick: () => fenster() }, '＋ Neues Projekt')),
      h('p', { class: 'leise' }, 'Größeres in kleinen Schritten. Der jeweils nächste steht bei Heute.'));
    if (ideen.length) el.append(h('div', { class: 'karte' }, h('p', { class: 'leise' }, 'Aus deinen Jahreszielen, bereit zum Planen.'),
      h('div', { class: 'wahl-chips' }, ideen.map(x => h('button', { class: 'wahl-chip vorschlag', 'aria-pressed': 'false', onclick: () => fenster(x) }, '＋ ' + x.titel)))));
    const gross = g.laeuft.filter(p => !p.klein), klein = g.laeuft.filter(p => p.klein);
    if (gross.length) el.append(h('div', { class: 'projekt-karten' }, gross.map(karte)));
    else if (!ideen.length) el.append(h('div', { class: 'karte' }, h('p', { class: 'leise' }, 'Gerade läuft kein Projekt. Ein Name und ein erster kleiner Schritt genügen.')));
    if (klein.length) el.append(h('h2', { class: 'projekt-klein' }, 'To-dos in Schritten'), h('div', { class: 'projekt-karten' }, klein.map(karte)));
    const wartet = g.ideen.length ? ui().karte('Wartet noch', g.ideen.map(p => zeile(p, 'Anfangen', P().schritte(s, p.id).length ? null : 'noch ohne Schritte'))) : null;
    const war = g.fertig.length ? ui().karte('Geschafft', g.fertig.slice(0, 12).map(p => zeile(p, 'Wieder öffnen', p.fertig ? kurzTag(p.fertig) : null))) : null;
    if (wartet && war) el.append(ui().spalten([wartet], [war])); else if (wartet || war) el.append(wartet || war);
  }

  // Aus dem To-do-Fenster heraus: eine Zeile je Schritt
  function teilenFenster(e) {
    const liste = h('textarea', { rows: '5', placeholder: 'Unterlagen heraussuchen\nNummer aufschreiben\nAnrufen' }, e.ersterSchritt ? e.ersterSchritt + '\n' : '');
    oeffne([h('p', { class: 'leise' }, 'Ein Schritt je Zeile, der kleinste zuerst. Auf Heute steht immer nur der nächste.'), liste, ui().knoepfe('Aufteilen', () => {
      if (!liste.value.trim()) return liste.focus();
      schliesse();
      aendern((st, j) => P().teilen(st, e.id, liste.value.split(/\r?\n/).map(z => z.replace(/^\s*[-–•*]\s*/, '')), j));
      melde('Aufgeteilt. Der erste Schritt ist dran.');
    })], e.titel);
  }

  root.KU.uiProjekte = { render, teilenFenster };
})(typeof globalThis !== 'undefined' ? globalThis : this);
