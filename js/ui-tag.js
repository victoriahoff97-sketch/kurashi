// Bausteine der Heute-Seite: das Batterie-Zeichen, die kleinen Haken, die Monatsziele als schmale Reihe
// und am Vorabend „Für morgen bereitlegen“.
(function (root) {
  const KU = root.KU;
  const { h, farbStil, oeffne, schliesse } = KU.dom;
  const app = () => KU.app;

  // --- Batterie ---
  const FUELLUNG = { voll: 14, halb: 7.5, leer: 2.5 };
  const bild = stufe => '<svg viewBox="0 0 26 14" width="30" height="16" aria-hidden="true"><rect x="1" y="1" width="20" height="12" rx="3.2" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M23.6 5v4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><rect x="4" y="4" width="' + FUELLUNG[stufe] + '" height="6" rx="1.4" fill="currentColor"/></svg>';
  const nameVon = stufe => KU.batterie.STUFEN.find(x => x[0] === stufe)[1];

  function batterieZeichen(tag) {
    const st = KU.batterie.stufe(app().state, tag), text = KU.wieder.istKrank(app().state, tag) ? 'Krank' : nameVon(st);
    return h('button', { class: 'batterie b-' + st, 'aria-label': 'Batterie: ' + text + ', ändern', title: 'Wie viel Kraft hast du heute?', onclick: () => batterieFenster(tag) },
      h('span', { class: 'batterie-bild', html: bild(st) }), h('span', { class: 'batterie-name' }, text));
  }

  // Tablet: ein eigenes Kästchen, die drei Stufen direkt zum Antippen
  function akku(tag) {
    if (KU.wieder.istKrank(app().state, tag)) return null; // dann steht oben die Karte dazu
    const jetzt = KU.batterie.stufe(app().state, tag);
    return h('div', { class: 'karte akku' }, h('h3', {}, 'Wie viel Kraft hast du heute?'), h('div', { class: 'akku-stufen', role: 'group', 'aria-label': 'Batterie' }, KU.batterie.STUFEN.map(([id, name, text]) =>
      h('button', { class: 'akku-stufe b-' + id, 'aria-pressed': String(id === jetzt), title: text, onclick: () => { if (id !== jetzt) app().aendern(s => KU.batterie.setzen(s, tag, id, app().jetzt())); } }, h('span', { class: 'batterie-bild', html: bild(id) }), h('span', {}, name)))), KU.uiWieder.krankKnopf());
  }

  function batterieFenster(tag) {
    if (KU.wieder.istKrank(app().state, tag)) return oeffne([KU.uiWieder.krankKarte(tag)], 'Ruh dich aus');
    const jetzt = KU.batterie.stufe(app().state, tag);
    oeffne([h('div', { class: 'wahl' }, KU.batterie.STUFEN.map(([id, name, text]) => h('button', { class: 'wahl-knopf batterie-wahl b-' + id + (id === jetzt ? ' an' : ''), 'aria-pressed': String(id === jetzt), onclick: () => {
      schliesse();
      if (id !== jetzt) app().aendern(s => KU.batterie.setzen(s, tag, id, app().jetzt()));
    } }, h('span', { class: 'batterie-bild', html: bild(id) }), h('span', {}, h('strong', {}, name), h('span', { class: 'leise' }, text))))),
      h('p', { class: 'leise' }, 'Gilt nur für heute. Was ruht, meldet sich wieder.'), KU.uiWieder.krankKnopf()], 'Wie viel Kraft hast du heute?');
  }

  // Ring, der sich füllt; anteil 0…1
  function ring(anteil) {
    const u = 2 * Math.PI * 9;
    return h('span', { class: 'ring', html: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle class="ring-grund" cx="12" cy="12" r="9"/>' + (anteil > 0 ? '<circle class="ring-voll" cx="12" cy="12" r="9" stroke-dasharray="' + (u * Math.min(1, anteil)).toFixed(1) + ' ' + u.toFixed(1) + '" transform="rotate(-90 12 12)"/>' : '') + '</svg>' });
  }

  // --- Kleine Haken ---
  // Vor einem Bürotag gehört die Tasche zum Abend; der Haken gilt für die ganze Packliste
  const tasche = tag => (KU.packen.grund(app().state, tag) ? [{ id: 'packen', name: 'Tasche packen', zeit: 'abend', farbe: 'ai', an: KU.packen.fertig(app().state, tag) }] : []);
  const kleineHaken = tag => [...KU.kleines.liste(app().state, tag, KU.zeit.tagUndStunde(app().jetzt()).stunde), ...tasche(tag)];
  // Der Haken bei Wasser ist das erste Glas; sind es schon mehr, nimmt nur der Zähler welche weg (ui-wasser.js)
  function tippen(x, tag) {
    if (x.id === 'wasser' && KU.wasser.glaeser(app().state, tag) > 1) return KU.dom.melde('Weniger Gläser stellst du beim Wasserglas ein.');
    app().aendern(s => (x.id === 'packen' ? KU.packen.alles(s, tag, !x.an, app().jetzt()) : KU.kleines.umschalten(s, tag, x.id, app().jetzt())));
  }
  function kleineReihe(tag, zeit) {
    const liste = kleineHaken(tag).filter(x => x.zeit === zeit);
    if (!liste.length) return null;
    return h('div', { class: 'kleine-reihe', role: 'group', 'aria-label': 'Kleine Haken' }, liste.map(x => h('button', { class: 'kleiner-haken' + (x.an ? ' an' : ''), 'aria-pressed': String(x.an), style: { '--f': 'var(--' + x.farbe + ')', '--f-soft': 'var(--' + x.farbe + '-soft)' },
      onclick: () => tippen(x, tag) }, h('span', { class: 'kreis-knopf klein', 'aria-hidden': 'true' }, x.an ? '✓' : ''), x.name)));
  }

  // Einstellungen: kleine Haken anlegen, umbenennen, umstellen, löschen
  function karteEinstellungen() {
    const name = (liste, id) => liste.find(x => x[0] === id)[1];
    return h('div', { class: 'karte' }, h('h3', {}, 'Kleine Haken'),
      h('p', { class: 'leise' }, 'Kleine Handgriffe ohne Ziel und ohne Zählen. Antippen öffnet sie.'),
      KU.kleines.alle(app().state).map(x => h('button', { class: 'fest-eintrag', onclick: () => hakenFormular(x) }, h('strong', {}, x.name),
        h('span', { class: 'leise' }, name(KU.anfang.ZEITEN, x.zeit) + (x.wann === 'immer' ? '' : ' · ' + name(KU.kleines.WANN, x.wann))))),
      h('button', { class: 'knopf', onclick: () => hakenFormular() }, '＋ Kleiner Haken'));
  }

  function hakenFormular(x) {
    const a = x || { name: '', zeit: 'morgen', wann: 'immer' };
    const name = h('input', { type: 'text', value: a.name });
    const zeit = KU.uiEintrag.wahlChips(KU.anfang.ZEITEN, a.zeit), wann = KU.uiEintrag.wahlChips(KU.kleines.WANN, a.wann);
    const fehler = h('div', { class: 'fehler', 'aria-live': 'polite' });
    const speichern = () => {
      if (!name.value.trim()) { fehler.textContent = 'Gib noch einen Namen ein.'; return; }
      KU.dom.schliesse();
      app().aendern(s => KU.kleines.speichern(s, { id: x && x.id, name: name.value, zeit: zeit.wert(), wann: wann.wert() }, app().jetzt()));
    };
    KU.dom.oeffne([h('label', { class: 'feld' }, h('span', {}, 'Wie heißt es?'), name),
      h('div', { class: 'feld' }, h('span', {}, 'Wann am Tag?'), zeit.el), h('div', { class: 'feld' }, h('span', {}, 'Wann im Jahr?'), wann.el), fehler,
      h('div', { class: 'reihe-knoepfe' }, x ? h('button', { class: 'link', onclick: () => { KU.dom.schliesse(); app().aendern(s => KU.kleines.loeschen(s, x.id, app().jetzt())); } }, 'Löschen') : null,
        h('button', { class: 'knopf', onclick: () => KU.dom.schliesse() }, 'Abbrechen'), h('button', { class: 'knopf haupt', onclick: speichern }, 'Speichern'))], x ? 'Kleinen Haken ändern' : 'Neuer kleiner Haken');
  }

  // Feierabend-Zettel: morgens liegt der letzte da, nachmittags eine Zeile zum Aufschreiben
  function zettelFenster(tag, start) {
    const F = KU.feierabend, feld = h('textarea', { rows: '4', placeholder: 'Was ist offen, und womit geht es weiter?' }, start === undefined ? F.text(app().state, tag) : start);
    KU.dom.oeffne([feld, h('p', { class: 'leise' }, 'Am nächsten Arbeitstag liegt er morgens hier. Bis dahin darfst du es vergessen.'),
      h('div', { class: 'reihe-knoepfe' }, h('button', { class: 'knopf rund', 'aria-label': 'Einsprechen', html: KU.dom.MIKRO, onclick: () => { const bisher = feld.value.trimEnd(); KU.uiEintrag.sprechen(t => zettelFenster(tag, [bisher, t.trim()].filter(Boolean).join('\n'))); } }),
        h('span', { class: 'dehnen' }), h('button', { class: 'knopf', onclick: () => KU.dom.schliesse() }, 'Abbrechen'),
        h('button', { class: 'knopf haupt', onclick: () => { KU.dom.schliesse(); app().aendern(s => F.schreiben(s, tag, feld.value, app().jetzt())); if (feld.value.trim()) KU.dom.melde('Notiert. Schönen Feierabend.'); } }, 'Ablegen'))], 'Feierabend-Zettel');
  }
  function zettel(tag) {
    const F = KU.feierabend, s = app().state, alt = F.vonGestern(s, tag);
    if (alt) return h('div', { class: 'karte zettel' }, h('div', { class: 'zettel-kopf' }, h('span', {}, 'Dein Zettel von ' + KU.zeit.wochentagName(alt.tag)),
      h('button', { class: 'link', onclick: () => app().aendern(st => F.gelesen(st, alt.id, tag, app().jetzt())) }, 'Gelesen')), h('p', {}, alt.text));
    if (!F.dran(s, tag, KU.zeit.tagUndStunde(app().jetzt()).stunde)) return null;
    const da = F.text(s, tag);
    return h('button', { class: 'karte schmal-karte', onclick: () => zettelFenster(tag) }, h('strong', {}, 'Feierabend-Zettel'), h('span', { class: 'leise' }, da ? '✓ liegt bereit' : 'Was ist noch offen?'));
  }

  // Einstellungen: dunkler oder heller Teich, je Gerät
  function karteAussehen() {
    return h('div', { class: 'karte' }, h('h3', {}, 'Aussehen'), h('p', { class: 'leise' }, 'Gilt nur für dieses Gerät.'),
      h('div', { class: 'wahl-chips' }, [['dunkel', 'Dunkler Teich'], ['hell', 'Heller Teich']].map(([id, name]) =>
        h('button', { class: 'wahl-chip', 'aria-pressed': String(app().aussehen() === id), onclick: () => app().aussehenSetzen(id) }, name))),
      KU.fassung.geht() ? h('button', { class: 'link', onclick: KU.fassung.selbst }, 'Nach neuer Fassung sehen') : null);
  }

  // Einstellungen: bis wann es morgens ist, ab wann abends
  function karteZeiten() {
    const b = KU.tagesplan.beginn(app().state);
    const feld = (id, name) => h('label', {}, name, h('input', { type: 'number', min: '5', max: '23', value: b[id], onchange: ev => app().aendern(s => KU.tagesplan.beginnSetzen(s, id, ev.target.value, app().jetzt())) }));
    return h('div', { class: 'karte' }, h('h3', {}, 'Tageszeiten'),
      h('p', { class: 'leise' }, 'Was an keine Uhrzeit gebunden ist, steht den ganzen Tag da.'),
      h('div', { class: 'groessen' }, feld('tag', 'Morgens bis'), feld('abend', 'Abends ab')));
  }

  // --- Widget auf den Startbildschirm (nur in der Android-App) ---
  // Android meldet nicht, wenn es nicht klappt. Deshalb steht die Hilfe gleich da, und das Fenster schaut selbst nach, ob das Widget liegt.
  function widgetFenster() {
    const inhalt = h('div', { class: 'widget-fenster', 'aria-live': 'polite' });
    const hilfe = () => [h('strong', {}, 'Kommt keine Frage oder kein Widget?'),
      h('p', {}, 'Öffne die Rechte von Kurashi und erlaube „Startbildschirm-Verknüpfungen“, falls es dort steht. Komm dann hierher zurück und versuch es noch einmal.'),
      h('div', { class: 'reihe-knoepfe' }, h('button', { class: 'knopf', onclick: () => KU.ablage.rechteOeffnen() }, 'Rechte öffnen'), h('button', { class: 'knopf haupt', onclick: fragen }, 'Noch einmal versuchen'))];
    function fragen() {
      const fragt = KU.ablage.widgetAnlegen();
      inhalt.replaceChildren(h('p', {}, fragt ? 'Dein Handy fragt gleich nach. Tippe dort auf „Hinzufügen“.' : 'Dein Startbildschirm lässt sich von der App aus nicht füllen.'),
        ...(fragt ? hilfe() : [h('p', {}, 'Dann geht es nur von Hand: Startbildschirm lange drücken, „Widgets“, dort nach Kurashi suchen.')]));
    }
    fragen();
    const fenster = oeffne([inhalt], 'Widget auf den Startbildschirm');
    const uhr = setInterval(() => {
      if (!fenster.isConnected) { clearInterval(uhr); return; }
      if (KU.ablage.widgetStand() !== 'liegt') return;
      clearInterval(uhr);
      inhalt.replaceChildren(h('p', {}, 'Geschafft, das Widget liegt auf deinem Startbildschirm.'), h('button', { class: 'knopf haupt', onclick: schliesse }, 'Fertig'));
      app().zeichnen();
    }, 1000);
  }

  // Auf der Heute-Seite nur, solange das Widget fehlt
  function widgetKnopf() {
    if (KU.ablage.widgetStand() !== 'fehlt') return null;
    return h('button', { class: 'pille', onclick: widgetFenster }, 'Widget auf den Startbildschirm');
  }

  // Einmal von selbst fragen, sobald das Gerät angemeldet ist; danach bleibt der Knopf
  const GEFRAGT = 'kurashi-widget-gefragt';
  let gefragt = false;
  function widgetFragen() {
    if (gefragt || KU.ablage.widgetStand() !== 'fehlt') return;
    try { if (KU.ablage.ort().getItem(GEFRAGT)) { gefragt = true; return; } } catch (e) { return; }
    gefragt = true;
    setTimeout(() => {
      if (document.hidden || document.querySelector('.fenster-hg')) { gefragt = false; return; }
      try { KU.ablage.ort().setItem(GEFRAGT, '1'); } catch (e) { /* dann fragt es beim nächsten Start noch einmal */ }
      oeffne([h('p', {}, 'Dann siehst du ohne Öffnen, was dran ist, hakst direkt ab und zählst dein Wasser.'),
        h('div', { class: 'reihe-knoepfe' }, h('button', { class: 'knopf haupt', onclick: () => { schliesse(); widgetFenster(); } }, 'Ja, gern'), h('button', { class: 'knopf', onclick: schliesse }, 'Nein danke'))],
      'Kurashi auf den Startbildschirm?');
    }, 900);
  }

  function widgetKarte() {
    const stand = KU.ablage.widgetStand();
    // Im Browser auf dem Handy: sagen, woher das Widget kommt
    if (!stand) return KU.ablage.istAndroid() || !/Android/.test(navigator.userAgent) ? null : h('div', { class: 'karte' }, h('h3', {}, 'Widget'),
      h('p', { class: 'leise' }, 'Das Widget gibt es nur in der Android-App. Dort meldest du dich mit demselben Konto an.'), h('a', { class: 'knopf', href: 'kurashi.apk' }, 'Android-App laden'));
    return h('div', { class: 'karte' }, h('h3', {}, 'Widget'), stand === 'liegt'
      ? h('p', { class: 'leise' }, 'Liegt auf deinem Startbildschirm.')
      : h('button', { class: 'knopf', onclick: widgetFenster }, 'Widget auf den Startbildschirm'));
  }

  // --- Monatsziele: nur der laufende Monat ---
  function monatsziele(tag) {
    const s = app().state;
    const monat = KU.zeit.monat(tag);
    const liste = KU.monatsziele.liste(s, monat);
    if (!liste.length) return null;
    return h('div', { class: 'karte mz-karte' }, h('h3', {}, 'Im ' + KU.zeit.monatName(monat)),
      h('div', { class: 'mz-reihe' }, liste.map(z => {
        const st = KU.monatsziele.stand(s, monat, z);
        const haken = z.art === 'haken';
        return h('button', { class: 'mz' + (st.fertig ? ' fertig' : ''), 'aria-pressed': haken ? String(st.fertig) : null, onclick: () => {
          if (haken) app().aendern(x => KU.monatsziele.abhaken(x, monat, z.id, tag, app().jetzt())); else if (z.art === 'zahl') KU.uiMonat.plusEins(monat, z); else location.hash = '#/monat';
        } },
          ring(st.anteil), h('span', { class: 'mz-text' }, h('span', { class: 'mz-titel' }, z.titel), h('span', { class: 'mz-stand' }, haken ? (st.fertig ? 'geschafft' : 'offen') : (st.wert + ' von ' + st.ziel).replace(/\./g, ',') + (z.art === 'zahl' ? ' · ＋1' : ''))));
      })));
  }

  // --- Für morgen bereitlegen ---
  function packKarte(tag) {
    const s = app().state;
    const wofuer = KU.packen.noetig(s, tag, KU.zeit.tagUndStunde(app().jetzt()).stunde);
    if (!wofuer) return null;
    const liste = KU.packen.liste(s);
    const fertig = KU.packen.gepackt(s, tag);
    const alles = liste.every(t => fertig.includes(t));
    return h('div', { class: 'karte pack-karte', style: { '--f': 'var(--ai)' } },
      h('h3', {}, 'Für morgen bereitlegen', h('button', { class: 'link', onclick: packListe }, 'ändern')),
      h('p', { class: 'leise' }, alles ? 'Alles bereit für morgen.' : 'Morgen: ' + wofuer),
      liste.map(t => {
        const an = fertig.includes(t);
        return h('button', { class: 'karte-zeile pack-zeile' + (an ? ' erledigt' : ''), 'aria-pressed': String(an), style: farbStil('ai'), onclick: () => app().aendern(st => KU.packen.umschalten(st, tag, t, app().jetzt())) },
          h('span', { class: 'kreis-knopf', 'aria-hidden': 'true' }, an ? '✓' : ''), h('span', { class: 'zeile-text' }, t));
      }));
  }

  function packListe() {
    const feld = h('textarea', { rows: '6', 'aria-label': 'Packliste' });
    feld.value = KU.packen.liste(app().state).join('\n');
    oeffne([h('p', { class: 'leise' }, 'Eine Sache pro Zeile. Die Liste kommt am Abend vor Tagen, an denen du aus dem Haus musst.'), feld,
      h('div', { class: 'reihe-knoepfe' }, h('button', { class: 'knopf', onclick: schliesse }, 'Abbrechen'),
        h('button', { class: 'knopf haupt', onclick: () => { const t = feld.value.split('\n'); schliesse(); app().aendern(s => KU.packen.setzen(s, t, app().jetzt())); } }, 'Speichern'))], 'Packliste');
  }

  root.KU.uiTag = { zettel, kleineHaken, ring, karteAussehen, karteZeiten, widgetKnopf, widgetFragen, widgetKarte, batterieZeichen, akku, batterieFenster, kleineReihe, karteEinstellungen, monatsziele, packKarte };
})(typeof globalThis !== 'undefined' ? globalThis : this);
