// Jahr: ein Kopf mit dem Jahresfortschritt, die Ziele als Karten in Bereichsfarben, darunter „Bisher“ je Bereich.
(function (root) {
  const KU = root.KU;
  const { h, oeffne, schliesse, melde } = KU.dom;
  const app = () => KU.app;
  const ZIELJAHR = '2027';

  // Jahresfortschritt: vor dem Start ein Countdown, danach „Tag x von 365“
  function kopf(heute) {
    const jahr = heute.slice(0, 4);
    if (jahr < ZIELJAHR) {
      const bis = KU.zeit.abstand(heute, ZIELJAHR + '-01-01');
      return h('div', { class: 'jahr-kopf' }, h('h1', { class: 'tag-titel' }, ZIELJAHR, h('span', { class: 'jahr-jp' }, ' 年')),
        h('p', { class: 'leise' }, 'Startet in ' + bis + (bis === 1 ? ' Tag' : ' Tagen') + '. Du kannst schon üben.'));
    }
    const tag = KU.zeit.abstand(jahr + '-01-01', heute) + 1;
    const alle = KU.zeit.abstand(jahr + '-01-01', (Number(jahr) + 1) + '-01-01');
    return h('div', { class: 'jahr-kopf' }, h('h1', { class: 'tag-titel' }, jahr, h('span', { class: 'jahr-jp' }, ' 年')),
      h('div', { class: 'jahr-lauf' }, h('div', { style: { width: Math.round(tag / alle * 100) + '%' } })),
      h('p', { class: 'leise' }, 'Tag ' + tag + ' von ' + alle));
  }

  // Ein leeres Segment antippen: der Reihe nach das nächste – oder, wenn es frei ist (Japan / Kurztrip), fragen welches
  function segmentTippen(z, seg, i) {
    const x = seg[i];
    if (x.fertig) { app().aendern(y => KU.ziele.umschalten(y, z, i, app().jetzt())); melde(x.titel + ' zurückgenommen'); return; }
    if (KU.ziele.freieWahl(app().state, z)) {
      const offen = seg.filter(o => o.id && !o.fertig);
      oeffne(h('div', { class: 'wahl' }, offen.map(o => h('button', { class: 'wahl-knopf', onclick: () => {
        schliesse(); app().aendern(y => KU.ziele.schrittUmschalten(y, z, o.id, app().jetzt())); melde('✓ ' + o.titel);
      } }, h('strong', {}, o.titel)))), 'Was hast du geschafft?');
      return;
    }
    const n = seg.findIndex(o => o.id && !o.fertig);
    if (n < 0) return;
    app().aendern(y => KU.ziele.umschalten(y, z, n, app().jetzt()));
    melde('✓ ' + seg[n].titel);
  }

  // Eine schlanke Zeile je Ziel: Name und Stand, darunter der Balken (Schritte zum Antippen)
  function zielZeile(s, z) {
    const st = KU.ziele.stand(s, z);
    const seg = KU.ziele.segmente(s, z);
    const plus = (text, onclick) => h('button', { class: 'ziel-plus', 'aria-label': text, title: text, onclick }, '＋');
    let knopf = null;
    if (z.mass.art === 'kontostand') {
      knopf = plus('Stand eintragen', () => KU.dom.frageZahl('Wie viel ist gerade in der ' + z.titel.replace(/\s*[\d.,]+\s*€?\s*$/, '') + '? (€)', n => app().aendern(y => KU.ziele.kontostandSetzen(y, z.id, n, app().jetzt()))));
    } else if (!seg) {
      const x = s.eintraege.find(e => e.aktiv && e.zaehler && e.zielId === z.id && e.art !== 'schritt');
      if (x) knopf = plus(x.titel, () => { app().aendern(y => KU.daten.erledigen(y, x.id, app().jetzt())); melde('＋1 ' + x.titel); });
    }
    const fertig = st.anteil >= 1;
    return h('div', { class: 'ziel-zeile2' + (fertig ? ' fertig' : '') },
      h('div', { class: 'ziel-oben' }, h('span', { class: 'ziel-titel' }, z.titel),
        h('span', { class: 'ziel-stand' }, fertig ? '✓ ' : '', st.text.replace(/(\d)\.(\d)(?=\D|$)/g, '$1,$2'))),
      h('div', { class: 'ziel-unten' }, seg
        ? h('div', { class: 'segmente' }, seg.map((x, i) => h('button', {
          class: 'seg' + (x.fertig ? ' an' : '') + (x.id ? '' : ' still'), title: x.titel || '',
          'aria-label': (x.titel || 'Schritt') + (x.fertig ? ' – geschafft, antippen zum Zurücknehmen' : ''),
          disabled: !x.id, onclick: () => segmentTippen(z, seg, i) })))
        : h('div', { class: 'balken' }, h('div', { style: { width: Math.round(st.anteil * 100) + '%' } })), knopf),
      KU.uiWeg.zumZiel(z));
  }

  function render(el) {
    const s = app().state;
    const heute = app().heute();
    el.append(kopf(heute));
    const ziele = KU.bewerbung.ohne(s.ziele).filter(z => z.aktiv);
    if (!ziele.length) el.append(h('p', { class: 'leise' }, 'Noch keine Jahresziele. Über das Zahnrad ⚙ legst du welche an.'));
    // Ein Block je Bereich, in der Reihenfolge der Einstellungen
    const bereiche = s.einstellungen.bereiche;
    const block = (name, farbe, liste, id, wege = KU.uiWeg.zeilen(id || '')) => liste.length || wege.length ? h('div', { class: 'ziel-block', style: { '--f': 'var(--' + farbe + ')', '--f-soft': 'var(--' + farbe + '-soft)' } },
      h('div', { class: 'ziel-bereich' }, name), liste.map(z => zielZeile(s, z)), wege, id ? KU.uiSport.link(id) : null) : null;
    el.append(h('div', { class: 'ziel-bloecke' }, bereiche.map(b => block(b.name, b.farbe, ziele.filter(z => z.bereich === b.id), b.id)),
      block('Ohne Bereich', 'cha', ziele.filter(z => !bereiche.some(b => b.id === z.bereich)))));

    const nochOffen = KU.uiWeg.nochOffen();
    if (nochOffen.length) el.append(h('div', { class: 'wege-offen' }, nochOffen));

    // Bisher: an wie vielen Tagen war in jedem Bereich etwas – antippen zeigt die Einzelheiten
    const jahr = heute.slice(0, 4);
    const bilanz = KU.tracker.bereichsBilanz(s, jahr).filter(b => b.alltag || b.tage);
    el.append(h('h2', { class: 'abschnitt nur-breit' }, 'Bisher ' + jahr),
      h('div', { class: 'bisher nur-breit' }, bilanz.map(b => h('button', { class: 'bisher-kachel', style: { '--f': 'var(--' + b.farbe + ')', '--f-soft': 'var(--' + b.farbe + '-soft)' },
        onclick: () => KU.uiMonat.rueckblick(b, jahr, b.tage) },
        h('span', { class: 'bisher-zahl' }, b.tage), h('span', { class: 'bisher-name' }, b.name), h('span', { class: 'bisher-einheit' }, b.tage === 1 ? 'Tag' : 'Tage')))),
      h('p', { class: 'leise klein nur-breit' }, 'Bereich antippen: wie oft, wie viel (z. B. km) und wann zuletzt.'));
  }

  root.KU.uiJahr = { render };
})(typeof globalThis !== 'undefined' ? globalThis : this);
