// Einträge: Liste nach Art, Formular je Art, Ziele, Bereiche, Reihengröße; Schnell festhalten per Text oder Sprache.
(function (root) {
  const KU = root.KU;
  const { h, oeffne, schliesse, melde, farbStil } = KU.dom;
  const FARBEN = ['matcha', 'fuji', 'yamabuki', 'momo', 'sora', 'ai', 'shu', 'daidai', 'sakura', 'murasaki', 'budo', 'cha'];
  const ARTNAME = { gewohnheit: 'Gewohnheit', schritt: 'Ziel-Schritt', aufgabe: 'Aufgabe', mensch: 'Mensch' };
  const TAGE = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];

  const app = () => KU.app;
  const feld = (beschriftung, el) => h('label', { class: 'feld' }, h('span', {}, beschriftung), el);
  const auswahl = (optionen, wert) => h('select', {}, optionen.map(([v, t]) => h('option', { value: v, selected: String(v) === String(wert ?? '') }, t)));
  const haekchen = (wert) => h('input', { type: 'checkbox', checked: !!wert });
  const zahl = (wert, ph) => h('input', { type: 'number', inputmode: 'numeric', min: '1', value: wert ?? '', placeholder: ph || '' });
  const text = (wert, ph) => h('input', { type: 'text', value: wert || '', placeholder: ph || '' });

  // --- Formular für einen Eintrag ---
  function formular(eintrag) {
    const s = app().state;
    const e = Object.assign({ art: 'aufgabe' }, eintrag);
    const bereichOpt = [['', 'ohne Bereich'], ...s.einstellungen.bereiche.map(b => [b.id, b.name])];
    const zielOpt = [['', 'kein Ziel'], ...s.ziele.filter(z => z.aktiv).map(z => [z.id, z.titel])];
    const f = {
      titel: text(e.titel, e.art === 'mensch' ? 'z. B. Lisa schreiben' : 'Was ist zu tun?'),
      bereich: auswahl(bereichOpt, e.bereich),
      rhythmusArt: auswahl([['woche', 'mal pro Woche'], ['tage', 'alle … Tage']], e.alleTage && !e.proWoche ? 'tage' : 'woche'),
      rhythmusZahl: zahl(e.proWoche || e.alleTage || (e.art === 'mensch' ? 21 : 3)),
      termin: h('input', { type: 'date', value: e.termin || '' }),
      frosch: haekchen(e.frosch), ersterSchritt: text(e.ersterSchritt, 'z. B. Nummer raussuchen'),
      mini: text(e.mini, 'z. B. 1 Seite lesen'), menge: text(e.menge, 'z. B. km'),
      ziel: auswahl(zielOpt, e.zielId), link: text(e.link, 'https://…'), imTracker: haekchen(e.imTracker), kurz: text(e.kurz, 'z. B. WaniKani'),
      darfAusfallen: haekchen(e.darfAusfallen), immer: haekchen(e.immer),
      gruppe: auswahl([['', 'eigene Karte in der Reihe'], ...s.eintraege.filter(x => x.aktiv && x.art === 'gewohnheit' && !x.gruppe && x.id !== e.id).map(x => [x.id, 'Unterpunkt von „' + x.titel + '“'])], e.gruppe),
    };
    if (e.art === 'mensch') f.rhythmusArt = auswahl([['tage', 'alle … Tage']], 'tage');
    const fehler = h('div', { class: 'fehler' });
    const zeilen = [feld('Titel', f.titel), feld('Bereich', f.bereich)];
    if (e.art === 'gewohnheit' || e.art === 'mensch') zeilen.push(h('div', { class: 'feld-reihe' }, feld('Wie oft', f.rhythmusZahl), feld('\u00a0', f.rhythmusArt)));
    if (e.art === 'aufgabe') {
      zeilen.push(feld('Termin (optional)', f.termin));
      zeilen.push(h('label', { class: 'schalter' }, f.darfAusfallen, ' Darf ausfallen – nach dem Tag still weg'));
      zeilen.push(h('label', { class: 'schalter' }, f.frosch, ' Frosch – fällt mir schwer'));
      zeilen.push(feld('Kleinster erster Schritt', f.ersterSchritt));
    }
    if (e.art === 'gewohnheit') {
      zeilen.push(feld('Mini-Variante für schwere Tage', f.mini));
      zeilen.push(feld('Menge abfragen (Einheit, optional)', f.menge));
      zeilen.push(h('label', { class: 'schalter' }, f.immer, ' Immer dabei – jeden Tag ganz oben'));
      zeilen.push(feld('Wo erscheint es?', f.gruppe));
    }
    if (e.art !== 'mensch') zeilen.push(feld('Gehört zu Ziel', f.ziel));
    if (e.art !== 'schritt') zeilen.push(feld('Link (optional, z. B. andere App)', f.link));
    if (e.art === 'gewohnheit' || e.art === 'mensch') zeilen.push(h('label', { class: 'schalter' }, f.imTracker, ' Eigene Punkt-Reihe auf der Monatsseite (Strähne)'), feld('Kurzname für die Monatsseite (optional)', f.kurz));

    const speichern = () => {
      const felder = {
        id: e.id, art: e.art, titel: f.titel.value, bereich: f.bereich.value || null,
        zielId: e.art === 'mensch' ? null : f.ziel.value || null, link: f.link.value.trim() || null,
      };
      if (e.art === 'gewohnheit' || e.art === 'mensch') {
        const n = Math.round(Number(f.rhythmusZahl.value));
        if (!(n >= 1)) { fehler.textContent = 'Wie oft? Bitte eine Zahl ab 1.'; return; }
        const woche = f.rhythmusArt.value === 'woche';
        if (woche && n > 7) { fehler.textContent = 'Pro Woche geht höchstens 7.'; return; }
        Object.assign(felder, { proWoche: woche ? n : null, alleTage: woche ? null : n, imTracker: f.imTracker.checked, kurz: f.kurz.value.trim() || null });
        if (f.imTracker.checked && !e.imTracker && KU.tracker.reihen(app().state).length >= KU.tracker.MAX_REIHEN) {
          fehler.textContent = 'Auf der Monatsseite sind schon 8 Reihen. Nimm erst eine andere heraus.'; return;
        }
      }
      if (e.art === 'gewohnheit') Object.assign(felder, { mini: f.mini.value.trim(), menge: f.menge.value.trim(), immer: f.immer.checked, gruppe: f.gruppe.value || null });
      if (e.art === 'aufgabe') Object.assign(felder, { termin: f.termin.value || null, frosch: f.frosch.checked, ersterSchritt: f.ersterSchritt.value.trim(), darfAusfallen: f.darfAusfallen.checked });
      if (!String(felder.titel).trim()) { fehler.textContent = 'Bitte einen Titel eingeben.'; return; }
      app().aendern(st => KU.daten.eintragSpeichern(st, felder, app().jetzt()).state);
      schliesse();
      melde(e.id ? 'Gespeichert' : 'Ist drin – kommt in die Reihe, wenn es dran ist');
    };
    oeffne([...zeilen, fehler, h('div', { class: 'reihe-knoepfe' },
      e.id ? h('button', { class: 'link', onclick: () => { app().aendern(st => KU.daten.eintragAus(st, e.id, app().jetzt())); schliesse(); melde('Entfernt'); } }, 'Entfernen') : null,
      h('button', { class: 'knopf', onclick: schliesse }, 'Abbrechen'),
      h('button', { class: 'knopf haupt', onclick: speichern }, 'Speichern'))], (e.id ? '' : 'Neu: ') + ARTNAME[e.art]);
  }

  // --- Ziel-Formular ---
  function zielFormular(ziel) {
    const s = app().state;
    const z = Object.assign({ mass: { art: 'zahl', ziel: '', einheit: '' }, zieldatum: '2027-12-31' }, ziel);
    const f = {
      titel: text(z.titel, 'z. B. 500 km laufen'),
      bereich: auswahl([['', 'ohne Bereich'], ...s.einstellungen.bereiche.map(b => [b.id, b.name])], z.bereich),
      art: auswahl([['zahl', 'Menge (z. B. km, €)'], ['anzahl', 'Wie oft (z. B. 40 Paarabende)'], ['schritte', 'Schritte (z. B. Lektionen)']], z.mass.art),
      ziel: zahl(z.mass.ziel, 'z. B. 500'), einheit: text(z.mass.einheit, 'z. B. km'),
      datum: h('input', { type: 'date', value: z.zieldatum }),
    };
    const fehler = h('div', { class: 'fehler' });
    const speichern = () => {
      const n = Number(f.ziel.value);
      if (!f.titel.value.trim()) { fehler.textContent = 'Bitte einen Titel eingeben.'; return; }
      if (!(n > 0)) { fehler.textContent = 'Bitte eine Zielzahl eingeben.'; return; }
      app().aendern(st => KU.daten.zielSpeichern(st, { id: z.id, titel: f.titel.value.trim(), bereich: f.bereich.value || null,
        mass: { art: f.art.value, ziel: n, einheit: f.einheit.value.trim() }, zieldatum: f.datum.value || '2027-12-31' }, app().jetzt()).state);
      schliesse();
    };
    oeffne([feld('Titel', f.titel), feld('Bereich', f.bereich), feld('Art', f.art),
      h('div', { class: 'feld-reihe' }, feld('Ziel', f.ziel), feld('Einheit', f.einheit)), feld('Bis', f.datum), fehler,
      h('div', { class: 'reihe-knoepfe' },
        z.id ? h('button', { class: 'link', onclick: () => { app().aendern(st => KU.daten.zielSpeichern(st, { id: z.id, aktiv: false }, app().jetzt()).state); schliesse(); } }, 'Entfernen') : null,
        h('button', { class: 'knopf', onclick: schliesse }, 'Abbrechen'),
        h('button', { class: 'knopf haupt', onclick: speichern }, 'Speichern'))], z.id ? 'Ziel' : 'Neues Jahresziel');
  }

  // --- Bereiche ---
  function bereichFormular(b) {
    const name = text(b && b.name, 'z. B. Gesundheit');
    const taeglich = h('input', { type: 'checkbox', checked: !b || b.alltag !== false });
    let farbe = (b && b.farbe) || FARBEN[app().state.einstellungen.bereiche.length % FARBEN.length];
    const palette = h('div', { class: 'palette' }, FARBEN.map(c => {
      const k = h('button', { class: 'farbe' + (c === farbe ? ' gewaehlt' : ''), style: { background: 'var(--' + c + ')' }, 'aria-label': c,
        onclick: () => { farbe = c; palette.querySelectorAll('.farbe').forEach(x => x.classList.toggle('gewaehlt', x === k)); } });
      return k;
    }));
    const ok = () => {
      if (!name.value.trim()) return;
      app().aendern(s => {
        s = KU.daten.kopie(s);
        const liste = s.einstellungen.bereiche;
        if (b) Object.assign(liste.find(x => x.id === b.id), { name: name.value.trim(), farbe, alltag: taeglich.checked });
        else liste.push({ id: KU.daten.neueId(), name: name.value.trim(), farbe, alltag: taeglich.checked });
        s.einstellungen.geaendert = app().jetzt().getTime();
        return s;
      });
      schliesse();
    };
    oeffne([feld('Name', name), palette,
      h('label', { class: 'schalter' }, taeglich, ' Jeden Tag ein Kreis (Alltag)'),
      h('p', { class: 'leise' }, 'Ohne Haken ist es ein Projektbereich wie Haus oder Reisen: zählt für Ziele, aber ohne täglichen Kreis.'),
      h('div', { class: 'reihe-knoepfe' },
      h('button', { class: 'knopf', onclick: schliesse }, 'Abbrechen'), h('button', { class: 'knopf haupt', onclick: ok }, 'Speichern'))], b ? 'Bereich' : 'Neuer Bereich');
  }

  // --- Schnell festhalten ---
  function schnell(textWert) {
    const t = String(textWert || '').trim();
    if (!t) return;
    app().aendern(s => KU.daten.eintragSpeichern(s, { art: 'aufgabe', titel: t }, app().jetzt()).state);
    melde('Ist drin – kommt ab morgen in die Reihe');
  }

  function schnellOeffnen() {
    const f = h('input', { type: 'text', placeholder: 'z. B. Lisa antworten' });
    const ok = () => { if (f.value.trim()) { schliesse(); schnell(f.value); } };
    f.addEventListener('keydown', e => { if (e.key === 'Enter') ok(); });
    oeffne([f, h('div', { class: 'reihe-knoepfe' },
      h('button', { class: 'knopf', onclick: schliesse }, 'Abbrechen'), h('button', { class: 'knopf haupt', onclick: ok }, 'Festhalten'))], 'Schnell festhalten');
  }

  // Sprache: in der Android-Hülle über Huelle.sprechen (ruft KU_sprache(text)), sonst Web Speech, sonst Tippen.
  function sprechen() {
    const huelle = root.Huelle;
    if (huelle && typeof huelle.sprechen === 'function') {
      root.KU_sprache = t => { root.KU_sprache = () => {}; if (typeof t === 'string' && t.trim()) schnell(t); };
      try { huelle.sprechen(); } catch (e) { schnellOeffnen(); }
      return;
    }
    const Erkennung = root.SpeechRecognition || root.webkitSpeechRecognition;
    if (!Erkennung) { schnellOeffnen(); return; }
    let ergebnis = '';
    const r = new Erkennung();
    r.lang = 'de-DE';
    r.onresult = ev => { ergebnis = ev.results[0][0].transcript; };
    r.onend = () => { schliesse(); if (ergebnis.trim()) schnell(ergebnis); };
    r.onerror = () => { schliesse(); schnellOeffnen(); };
    oeffne([h('p', {}, 'Ich höre zu …'), h('div', { class: 'reihe-knoepfe' }, h('button', { class: 'knopf', onclick: () => { r.abort(); schliesse(); } }, 'Abbrechen'))], 'Einsprechen');
    try { r.start(); } catch (e) { schliesse(); schnellOeffnen(); }
  }

  // ＋ in einem Bereich: erst fragen, was es wird – dann das Formular mit dem Bereich schon gewählt
  const aufgeklappt = new Set();
  function neuIn(bereich) {
    const wahl = (art, text, erklaerung) => h('button', { class: 'wahl-knopf', onclick: () => { schliesse(); art === 'ziel' ? zielFormular({ bereich: bereich || null }) : formular({ art, bereich: bereich || null }); } },
      h('strong', {}, text), h('span', { class: 'leise' }, erklaerung));
    oeffne([h('div', { class: 'wahl' },
      wahl('gewohnheit', 'Gewohnheit', 'regelmäßig, z. B. 3× pro Woche'),
      wahl('aufgabe', 'Aufgabe', 'einmal erledigen, gern mit Termin'),
      wahl('mensch', 'Mensch', 'melden alle … Tage'),
      wahl('ziel', 'Jahresziel', 'z. B. 450 km oder 4 Projekte'))], 'Was möchtest du anlegen?');
  }

  // --- Liste ---
  function zeile(e) {
    const st = app().state;
    const r = e.proWoche ? e.proWoche + '× pro Woche' : e.alleTage ? 'alle ' + e.alleTage + ' Tage' : e.termin ? 'bis ' + e.termin.slice(8, 10) + '.' + e.termin.slice(5, 7) + '.' : '';
    const erledigt = (e.art === 'aufgabe' || e.art === 'schritt') && KU.rhythmus.letzte(st, e.id);
    return h('button', { class: 'liste-zeile' + (erledigt ? ' erledigt' : ''), onclick: () => formular(e) },
      h('span', { class: 'farbpunkt', style: { background: 'var(--' + KU.tracker.farbe(st, e) + ')' } }),
      h('span', { class: 'liste-titel' }, e.titel, e.frosch ? h('span', { class: 'leise' }, ' · Frosch') : null),
      h('span', { class: 'leise' }, erledigt ? 'erledigt' : r));
  }

  function render(el) {
    const s = app().state;
    const aktiv = s.eintraege.filter(e => e.aktiv && !e.frei);
    el.append(h('h1', { class: 'tag-titel' }, 'Einstellungen'));
    // Nach Bereichen: alles, was zu einem Lebensbereich gehört, an einem Ort, mit eigenem ＋
    const ARTNAME = { gewohnheit: 'Gewohnheiten', mensch: 'Menschen', aufgabe: 'Aufgaben', schritt: 'Ziel-Schritte' };
    const erledigtUnten = (a, b) => Number(!!KU.rhythmus.letzte(s, a.id) && a.art !== 'gewohnheit') - Number(!!KU.rhythmus.letzte(s, b.id) && b.art !== 'gewohnheit');
    const bereichVon = e => KU.tracker.bereichVon(s, e) || '';
    const karteFuer = (b) => {
      const id = b ? b.id : '';
      const hier = aktiv.filter(e => bereichVon(e) === id);
      const ziele = s.ziele.filter(z => z.aktiv && (z.bereich || '') === id);
      if (!b && !hier.length && !ziele.length) return null;
      const teile = [];
      for (const art of ['gewohnheit', 'mensch', 'aufgabe']) {
        const liste = hier.filter(e => e.art === art && !e.gruppe && !(e.zaehler && e.zielId)).sort(erledigtUnten);
        if (!liste.length) continue;
        teile.push(h('div', { class: 'art-kopf' }, ARTNAME[art]));
        for (const e of liste) {
          teile.push(zeile(e));
          const kinder = hier.filter(x => x.gruppe === e.id);
          const auf = kinder.length <= 5 || aufgeklappt.has(e.id);
          if (kinder.length > 5) teile.push(h('button', { class: 'link klein schritte-link', onclick: () => { auf ? aufgeklappt.delete(e.id) : aufgeklappt.add(e.id); app().zeichnen(); } }, (auf ? '▴ ' : '▾ ') + kinder.length + ' Unterpunkte'));
          if (auf) for (const k of kinder) teile.push(h('div', { class: 'unter-eintrag' }, zeile(k)));
        }
      }
      if (ziele.length) {
        teile.push(h('div', { class: 'art-kopf' }, 'Jahresziele'));
        for (const z of ziele) {
          const schritte = s.eintraege.filter(e => e.aktiv && e.zielId === z.id && (e.art === 'schritt' || e.zaehler));
          const offen = aufgeklappt.has(z.id);
          teile.push(h('button', { class: 'liste-zeile', onclick: () => zielFormular(z) },
            h('span', { class: 'farbpunkt ziel' }), h('span', { class: 'liste-titel' }, z.titel), h('span', { class: 'leise' }, KU.ziele.stand(s, z).text)));
          if (schritte.length) {
            teile.push(h('button', { class: 'link klein schritte-link', onclick: () => { offen ? aufgeklappt.delete(z.id) : aufgeklappt.add(z.id); app().zeichnen(); } }, (offen ? '▴ ' : '▾ ') + schritte.length + ' Schritte'));
            if (offen) for (const e of schritte) teile.push(h('div', { class: 'unter-eintrag' }, zeile(e)));
          }
        }
      }
      return h('div', { class: 'karte bereich-karte', style: { '--f': 'var(--' + (b ? b.farbe : 'cha') + ')' } },
        h('h3', {}, b ? h('button', { class: 'bereich-name', onclick: () => bereichFormular(b), title: 'Bereich bearbeiten' }, b.name, b.alltag === false ? h('span', { class: 'leise' }, ' · Projekt') : null) : 'Ohne Bereich',
          h('button', { class: 'knopf klein', 'aria-label': 'Hinzufügen zu ' + (b ? b.name : 'ohne Bereich'), onclick: () => neuIn(id) }, '＋')),
        teile.length ? teile : h('p', { class: 'leise' }, 'Noch nichts. Mit ＋ legst du etwas an.'));
    };
    for (const b of s.einstellungen.bereiche) el.append(karteFuer(b));
    const ohne = karteFuer(null);
    if (ohne) el.append(ohne);
    el.append(h('button', { class: 'knopf', onclick: () => bereichFormular() }, '＋ Neuer Bereich'));
    const groesse = h('div', { class: 'groessen' }, [1, 2, 3, 4, 5, 6, 0].map(i => h('label', {}, TAGE[i],
      h('input', { type: 'number', min: '1', max: '15', value: s.einstellungen.reihengroesse[i], onchange: ev => {
        const n = Math.max(1, Math.min(15, Math.round(Number(ev.target.value)) || 7));
        app().aendern(st => { st = KU.daten.kopie(st); st.einstellungen.reihengroesse[i] = n; st.einstellungen.geaendert = app().jetzt().getTime(); return st; });
      } }))));
    el.append(h('div', { class: 'karte' }, h('h3', {}, 'Karten pro Tag'), groesse,
      h('p', { class: 'leise' }, 'Gilt ab dem nächsten Tag (die heutige Reihe steht schon).')));
    const extra = h('div', { class: 'karte' }, h('h3', {}, 'Konto und Daten'),
      h('a', { class: 'knopf', href: '#/anmelden' }, KU.wolke && KU.wolke.angemeldet && KU.wolke.angemeldet() ? 'Konto' : 'Anmelden'));
    if (KU.uiStartdaten) extra.append(' ', KU.uiStartdaten.knopf());
    el.append(extra);
    if (/[?&]neu/.test(location.hash)) { history.replaceState(null, '', '#/eintraege'); schnellOeffnen(); }
  }

  root.KU.uiEintrag = { render, formular, zielFormular, schnell, schnellOeffnen, sprechen };
})(typeof globalThis !== 'undefined' ? globalThis : this);
