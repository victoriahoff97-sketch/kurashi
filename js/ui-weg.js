// Weg zum Ziel (#/weg/<id>): vorbereiten, klein anfangen, normal weitermachen und der Satz für schlechte Tage.
// Dazu das Formular, das Angebot auf der Heute-Seite und die Zeilen auf der Jahresseite.
(function (root) {
  const KU = root.KU;
  const { h, oeffne, schliesse, melde } = KU.dom;
  const app = () => KU.app;
  const tun = fn => app().aendern(s => fn(s, app().jetzt()));
  const nameVon = stufe => KU.weg.STUFEN.find(x => x[0] === stufe)[1];
  const tageText = tage => (tage.length === 7 ? 'jeden Tag' : [1, 2, 3, 4, 5, 6, 0].filter(t => tage.includes(t)).map(t => KU.turnus.KURZ[t]).join(', '));
  const farbeVon = e => { const f = KU.tracker.farbe(app().state, e); return { '--f': 'var(--' + f + ')', '--f-soft': 'var(--' + f + '-soft)' }; };

  // --- Formular: alles ausgefüllt, ändern nur, was nicht passt ---
  function formular(art, id) {
    const s = app().state;
    const v = KU.weg.vorschlag(s, art);
    const da = id ? KU.weg.schritte(s, id) : v.schritte.map(x => ({ eintrag: typeof x === 'string' ? { titel: x } : x }));
    const text = (wert, label) => h('input', { type: 'text', value: wert, 'aria-label': label || null });
    const f = { platz: text(v.platz), mini: text(v.mini), wenn: text(v.wenn, 'Wenn'), dann: text(v.dann, 'mache'), tage: KU.uiEintrag.wahlChips(KU.uiEintrag.WOCHE, v.tage, true) };
    const liste = h('div', { class: 'weg-schritte' });
    let zeilen = [];
    const dazu = (x, fertig) => {
      const feld = text(x.titel || '', 'Schritt');
      const z = { x, feld };
      z.el = h('div', { class: 'sammel-neu' }, feld, fertig ? h('span', { class: 'leise schritt-fertig' }, '✓') : h('button', { type: 'button', class: 'knopf rund', 'aria-label': 'Schritt entfernen', onclick: () => { zeilen = zeilen.filter(y => y !== z); z.el.remove(); } }, '×'));
      zeilen.push(z);
      liste.append(z.el);
      return feld;
    };
    da.forEach(x => dazu(x.eintrag, x.fertig));
    const fehler = h('div', { class: 'fehler', 'aria-live': 'polite' });
    const ok = () => {
      const tage = f.tage.wert();
      if (!tage.length) { fehler.textContent = 'Wähle mindestens einen Tag.'; return; }
      const felder = { id: v.id, titel: v.titel, platz: f.platz.value, mini: f.mini.value, wenn: f.wenn.value, dann: f.dann.value, tage,
        schritte: zeilen.filter(z => z.feld.value.trim()).map(z => ({ id: z.x.id, titel: z.feld.value, atmen: z.x.atmen })) };
      schliesse();
      if (id) { tun((st, j) => KU.weg.anpassen(st, id, felder, j)); return melde('Gespeichert'); }
      tun((st, j) => KU.weg.anlegen(st, art, felder, j).state);
      melde(felder.schritte.length ? 'Los geht es mit einem kleinen Schritt.' : 'Los geht es, ganz klein.');
    };
    const feld = (name, el) => h('label', { class: 'feld' }, h('span', {}, name), el);
    oeffne([h('p', { class: 'leise' }, 'Ein Vorschlag. Pass an, was dir nicht gefällt.'),
      h('div', { class: 'feld' }, h('span', {}, '1. Vorbereiten: jeden Tag nur eins davon'), liste, h('button', { type: 'button', class: 'link', onclick: () => dazu({}).focus() }, '＋ Schritt')),
      feld('2. Klein anfangen: das reicht am Anfang', f.mini),
      h('div', { class: 'feld' }, h('span', {}, '3. Danach normal, an diesen Tagen'), f.tage.el),
      feld('Fester Platz am Tag', f.platz),
      h('div', { class: 'feld' }, h('span', {}, '4. Für schlechte Tage'), h('div', { class: 'wenn-dann-felder' }, h('span', {}, 'Wenn'), f.wenn, h('span', {}, 'mache'), f.dann)), fehler,
      h('div', { class: 'reihe-knoepfe' }, h('button', { class: 'knopf', onclick: schliesse }, 'Abbrechen'), h('button', { class: 'knopf haupt', onclick: ok }, id ? 'Speichern' : 'Weg starten'))], v.titel);
    // Nicht gleich die Tastatur aufklappen: es ist ja alles schon ausgefüllt
    setTimeout(() => { if (document.activeElement && document.activeElement.tagName === 'INPUT') document.activeElement.blur(); }, 40);
  }

  // --- Heute-Seite: einmal anbieten, eins nach dem anderen ---
  // Am Handy steht das Atmen schon in der Abendkarte, dort wird auch die Gewohnheit daraus
  function angebot(breit) {
    const art = KU.weg.anbieten(app().state, app().heute());
    if (!art || (!breit && art === 'runterkommen')) return null;
    const text = { training: ['Training aufbauen', 'In kleinen Schritten'], runterkommen: ['Abends runterkommen', 'Ein paar ruhige Atemzüge'] }[art];
    return h('div', { class: 'karte schmal-karte' }, h('button', { class: 'schmal-text', onclick: () => formular(art) }, h('strong', {}, text[0]), h('span', { class: 'leise' }, text[1] + ' ›')),
      h('button', { class: 'schmal-weg', 'aria-label': 'Nein danke', title: 'Nein danke', onclick: () => tun((s, j) => KU.weg.ablehnen(s, art, j)) }, '✕'));
  }

  // --- Jahresseite ---
  const ziel = e => '#/weg/' + encodeURIComponent(e.id);
  const wegLink = e => h('a', { class: 'link weg-link', href: ziel(e) }, 'Dein Weg: ' + nameVon(KU.weg.stufe(app().state, e.id, app().heute())) + ' ›');
  // Unter einem Jahresziel: der Weg der Gewohnheit, die darauf einzahlt
  function zumZiel(z) {
    const s = app().state;
    const e = KU.weg.laufende(s).find(x => x.zielId === z.id);
    if (e) return wegLink(e);
    const t = KU.weg.vorhanden(s, 'training');
    return t && !t.weg && t.zielId === z.id ? h('button', { class: 'link weg-link', onclick: () => formular('training') }, 'Weg anlegen ›') : null;
  }
  // Wege ohne eigenes Jahresziel stehen als Zeile in ihrem Bereich
  function zeilen(bereich) {
    const s = app().state;
    const ziele = new Set(KU.bewerbung.ohne(s.ziele).filter(z => z.aktiv).map(z => z.id));
    return KU.weg.laufende(s).filter(e => (e.bereich || '') === bereich && !ziele.has(e.zielId))
      .map(e => h('div', { class: 'ziel-zeile2' }, h('div', { class: 'ziel-oben' }, h('span', { class: 'ziel-titel' }, e.titel)), wegLink(e)));
  }
  // Ein abgelehnter Weg lässt sich hier später doch noch beginnen
  function nochOffen() {
    const s = app().state;
    return Object.keys(KU.weg.ARTEN).filter(art => !KU.weg.laufende(s).some(e => e.weg.art === art) && (art !== 'training' || !!KU.weg.vorhanden(s, art)) && (s.einstellungen.wegNein || []).includes(art))
      .map(art => h('button', { class: 'link', onclick: () => formular(art) }, '＋ ' + KU.weg.ARTEN[art].name + ' Schritt für Schritt'));
  }

  // --- Die Seite eines Weges ---
  function render(el) {
    const s = app().state;
    const heute = app().heute();
    const id = decodeURIComponent((location.hash.match(/^#\/weg\/([^/?]+)/) || [])[1] || '');
    const e = KU.weg.laufende(s).find(x => x.id === id) || KU.weg.laufende(s)[0];
    el.append(h('a', { class: 'link zurueck-link', href: '#/jahr' }, '‹ Jahr'));
    if (!e) { el.append(h('p', { class: 'leise' }, 'Hier ist gerade kein Weg angelegt.')); return; }
    const { stufe, seit } = KU.weg.lage(s, e.id, heute);
    const jetzt = KU.weg.STUFEN.findIndex(x => x[0] === stufe);
    const schritte = KU.weg.schritte(s, e.id);
    const tag = Math.max(1, KU.zeit.abstand(seit, heute) + 1);
    const inhalt = {
      vorbereiten: schritte.length ? schritte.map(x => h('button', { class: 'weg-schritt' + (x.fertig ? ' fertig' : ''), 'aria-pressed': String(!!x.fertig),
        onclick: () => tun((st, j) => (x.fertig ? KU.daten.rueckgaengig(st, x.eintrag.id, x.fertig, j) : KU.daten.erledigen(st, x.eintrag.id, j))) },
      h('span', { class: 'kreis-knopf klein', 'aria-hidden': 'true' }, x.fertig ? '✓' : ''), h('span', {}, x.eintrag.titel))) : h('p', { class: 'leise' }, 'Nichts vorzubereiten.'),
      klein: h('p', {}, e.mini || 'Ein kleines Stück', h('span', { class: 'leise' }, ' · gut zwei Wochen lang' + (stufe === 'klein' && tag > 0 && seit <= heute ? ', heute ist Tag ' + tag : ''))),
      normal: h('p', {}, tageText(e.weg.tage), e.weg.platz ? h('span', { class: 'leise' }, ' · ' + e.weg.platz) : null),
    };
    el.append(h('h1', { class: 'tag-titel' }, e.titel), h('div', { class: 'karte weg-seite', style: farbeVon(e) },
      KU.weg.STUFEN.map(([sid, name], i) => h('div', { class: 'weg-abschnitt' + (i === jetzt ? ' jetzt' : i < jetzt ? ' war' : '') },
        h('div', { class: 'weg-punkt', 'aria-hidden': 'true' }, i < jetzt ? '✓' : i + 1),
        h('div', { class: 'weg-inhalt' }, h('div', { class: 'weg-name' }, name, i === jetzt ? h('span', { class: 'weg-hier' }, 'hier bist du') : sid === 'vorbereiten' && schritte.every(x => x.fertig) ? null : h('button', { class: 'link', onclick: () => { tun((st, j) => KU.weg.springen(st, e.id, sid, j)); } }, i < jetzt ? 'zurück hierhin' : 'gleich hierhin')), inhalt[sid])))));
    const satz = KU.weg.wennDann(e);
    if (satz) el.append(h('div', { class: 'karte' }, h('h3', {}, 'Für schlechte Tage'), h('p', { class: 'weg-satz' }, satz)));
    el.append(h('div', { class: 'reihe-knoepfe' },
      h('button', { class: 'link', onclick: () => { tun((st, j) => KU.weg.beenden(st, e.id, j)); location.hash = '#/jahr'; melde('Weg beendet. ' + e.titel + ' bleibt als Gewohnheit.'); } }, 'Weg beenden'),
      h('button', { class: 'knopf', onclick: () => formular(e.weg.art, e.id) }, 'Anpassen')));
  }

  root.KU.uiWeg = { render, formular, angebot, zumZiel, zeilen, nochOffen };
})(typeof globalThis !== 'undefined' ? globalThis : this);
