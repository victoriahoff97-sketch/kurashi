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

  function zielKarte(s, z) {
    const st = KU.ziele.stand(s, z);
    const b = s.einstellungen.bereiche.find(x => x.id === z.bereich);
    const farbe = b ? b.farbe : 'cha';
    const seg = KU.ziele.segmente(s, z);
    const teile = [];
    if (seg) {
      teile.push(h('div', { class: 'segmente' }, seg.map((x, i) => h('button', {
        class: 'seg' + (x.fertig ? ' an' : '') + (x.id ? '' : ' still'), title: x.titel || '',
        'aria-label': (x.titel || 'Schritt') + (x.fertig ? ' – geschafft, antippen zum Zurücknehmen' : ''),
        disabled: !x.id, onclick: () => segmentTippen(z, seg, i),
      }))));
    } else {
      teile.push(h('div', { class: 'balken' }, h('div', { style: { width: Math.round(st.anteil * 100) + '%' } })));
    }
    if (z.mass.art === 'kontostand') {
      const k = z.kontostand;
      teile.push(h('div', { class: 'ziel-aktion' },
        h('button', { class: 'pille klein', onclick: () => KU.dom.frageZahl('Wie viel ist gerade in der ' + z.titel.replace(/\s*[\d.,]+\s*€?\s*$/, '') + '? (€)', n => app().aendern(y => KU.ziele.kontostandSetzen(y, z.id, n, app().jetzt()))) }, '＋ Stand eintragen'),
        k ? h('span', { class: 'leise klein' }, 'zuletzt am ' + k.tag.slice(8, 10) + '.' + k.tag.slice(5, 7) + '.') : null));
    }
    const zaehler = s.eintraege.filter(x => x.aktiv && x.zaehler && x.zielId === z.id && x.art !== 'schritt');
    if (zaehler.length && !seg) teile.push(h('div', { class: 'ziel-aktion' }, zaehler.map(x => h('button', { class: 'pille klein', onclick: () => { app().aendern(y => KU.daten.erledigen(y, x.id, app().jetzt())); melde('＋1 ' + x.titel); } }, '＋ ' + x.titel))));
    return h('div', { class: 'ziel-karte' + (st.anteil >= 1 ? ' fertig' : ''), style: { '--f': 'var(--' + farbe + ')', '--f-soft': 'var(--' + farbe + '-soft)' } },
      h('div', { class: 'ziel-oben' },
        h('div', {}, b ? h('div', { class: 'ziel-bereich' }, b.name) : null, h('div', { class: 'ziel-titel' }, z.titel)),
        h('div', { class: 'ziel-stand' }, st.anteil >= 1 ? '✓ ' : '', st.text.replace(/(\d)\.(\d)(?=\D|$)/g, '$1,$2'))),
      ...teile);
  }

  function render(el) {
    const s = app().state;
    const heute = app().heute();
    el.append(kopf(heute));
    const ziele = s.ziele.filter(z => z.aktiv);
    if (!ziele.length) el.append(h('p', { class: 'leise' }, 'Noch keine Jahresziele. Über das Zahnrad ⚙ legst du welche an.'));
    // nach Bereichen, in der Reihenfolge der Einstellungen
    const reihe = id => { const i = s.einstellungen.bereiche.findIndex(b => b.id === id); return i < 0 ? 99 : i; };
    el.append(h('div', { class: 'ziel-karten' }, [...ziele].sort((a, b) => reihe(a.bereich) - reihe(b.bereich)).map(z => zielKarte(s, z))));

    // Bisher: an wie vielen Tagen war in jedem Bereich etwas – antippen zeigt die Einzelheiten
    const jahr = heute.slice(0, 4);
    const bilanz = KU.tracker.bereichsBilanz(s, jahr).filter(b => b.alltag || b.tage);
    el.append(h('h2', { class: 'abschnitt' }, 'Bisher ' + jahr),
      h('div', { class: 'bisher' }, bilanz.map(b => h('button', { class: 'bisher-kachel', style: { '--f': 'var(--' + b.farbe + ')', '--f-soft': 'var(--' + b.farbe + '-soft)' },
        onclick: () => KU.uiMonat.rueckblick(b, jahr, b.tage) },
        h('span', { class: 'bisher-zahl' }, b.tage), h('span', { class: 'bisher-name' }, b.name), h('span', { class: 'bisher-einheit' }, b.tage === 1 ? 'Tag' : 'Tage')))),
      h('p', { class: 'leise klein' }, 'Bereich antippen: wie oft, wie viel (z. B. km) und wann zuletzt.'));
  }

  root.KU.uiJahr = { render };
})(typeof globalThis !== 'undefined' ? globalThis : this);
