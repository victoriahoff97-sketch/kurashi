// Jahr: ein Kopf mit dem Jahresfortschritt, die Ziele als Karten in Bereichsfarben.
(function (root) {
  const KU = root.KU;
  const { h, oeffne, schliesse, melde } = KU.dom;
  const app = () => KU.app;
  const ZIELJAHR = '2027';

  // Ein Wasserlauf statt eines Balkens: der Koi schwimmt so weit, wie du bist
  const WELLE = Array.from({ length: 20 }, (_, i) => (i ? '' : 'M0 6') + 'q5 ' + (i % 2 ? 4 : -4) + ' 10 0').join('');
  function strom(anteil, klasse = '') {
    const a = Math.max(0, Math.min(1, anteil));
    return h('div', { class: 'strom ' + klasse, style: { '--a': a }, html: '<svg viewBox="0 0 200 12" preserveAspectRatio="none" aria-hidden="true"><path class="strom-weit" d="' + WELLE + '"/></svg><span class="strom-voll"><svg viewBox="0 0 200 12" preserveAspectRatio="none" aria-hidden="true"><path d="' + WELLE + '"/></svg></span><span class="strom-koi">' + KU.zeichen.koi + '</span>' });
  }

  // Jahresfortschritt: vor dem Start ein Countdown, danach „Tag x von 365“
  function kopf(heute) {
    const jahr = heute.slice(0, 4);
    if (jahr < ZIELJAHR) {
      const bis = KU.zeit.abstand(heute, ZIELJAHR + '-01-01');
      return h('div', { class: 'jahr-kopf' }, h('h1', { class: 'tag-titel' }, ZIELJAHR),
        h('p', { class: 'leise' }, 'Startet in ' + bis + (bis === 1 ? ' Tag' : ' Tagen') + '. Bis dahin darfst du in Ruhe ausprobieren.' + (app().state.einstellungen.neustart === null ? '' : ' Kilometer, Bücher und Trainings zählen erst ab dem 1. Januar.')));
    }
    const tag = KU.zeit.abstand(jahr + '-01-01', heute) + 1;
    const alle = KU.zeit.abstand(jahr + '-01-01', (Number(jahr) + 1) + '-01-01');
    return h('div', { class: 'jahr-kopf' }, h('h1', { class: 'tag-titel' }, jahr),
      strom(tag / alle, 'jahr-strom'),
      h('p', { class: 'leise' }, 'Tag ' + tag + ' von ' + alle));
  }

  // Ein leeres Segment antippen: der Reihe nach das nächste – oder, wenn es frei ist (Japan / Kurztrip), fragen welches
  function segmentTippen(z, seg, i) {
    const x = seg[i];
    if (x.fertig) { app().aendern(y => KU.ziele.umschalten(y, z, i, app().jetzt())); melde(x.titel + ' zurückgenommen'); return; }
    if (z.mass.art === 'anzahl' && !KU.daten.zaehltFuerZiel(app().state, z, app().heute())) return melde('Zählt erst ab dem 1. Januar.');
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

  // Je Ziel Name und Stand, darunter: für jeden Schritt eine Knospe, die aufgeht, sonst der Wasserlauf
  const ROSEN = 14;
  // Bücher und Buchclub zählen als kleine Bücher in einer Reihe; ab hier wird es dafür zu eng, dann schwimmt der Koi
  const BUECHER = 20, vonBuechern = z => z.mass.art === 'anzahl' && z.mass.ziel <= BUECHER && /b(uch|ücher)/i.test(z.titel);
  const zielOben = (s, z) => {
    const st = KU.ziele.stand(s, z);
    return h('div', { class: 'ziel-oben' }, h('span', { class: 'ziel-titel' }, z.titel), h('span', { class: 'ziel-stand' }, st.anteil >= 1 ? '✓ ' : '', st.text.replace(/(\d)\.(\d)(?=\D|$)/g, '$1,$2')));
  };
  // ohneKopf: Name und Stand stehen schon oben neben dem Bereich
  function zielZeile(s, z, ohneKopf) {
    const st = KU.ziele.stand(s, z);
    const buch = vonBuechern(z), zeichen = buch ? KU.zeichen.buch : KU.zeichen.seerose;
    const seg = KU.ziele.segmente(s, z) || (buch ? Array.from({ length: z.mass.ziel }, (_, i) => ({ id: null, titel: '', fertig: i < st.wert })) : null);
    const plus = (text, onclick) => h('button', { class: 'ziel-plus', 'aria-label': text, title: text, onclick }, '＋');
    let knopf = null;
    if (z.mass.art === 'kontostand') {
      knopf = plus('Stand eintragen', () => KU.dom.frageZahl('Wie viel ist gerade in der ' + z.titel.replace(/\s*[\d.,]+\s*€?\s*$/, '') + '? (€)', n => app().aendern(y => KU.ziele.kontostandSetzen(y, z.id, n, app().jetzt()))));
    } else if (z.mass.art === 'runter') {
      knopf = plus('Stand eintragen', () => KU.dom.frageZahl('Dein Stand heute' + (z.mass.einheit ? ' (' + z.mass.einheit + ')' : ''), n => app().aendern(y => KU.ziele.kontostandSetzen(y, z.id, n, app().jetzt()))));
    } else if (!seg) {
      const x = s.eintraege.find(e => e.aktiv && e.zaehler && e.zielId === z.id && e.art !== 'schritt');
      if (x) knopf = plus(x.titel, () => { app().aendern(y => KU.daten.erledigen(y, x.id, app().jetzt())); melde('＋1 ' + x.titel); });
    }
    const fertig = st.anteil >= 1;
    return h('div', { class: 'ziel-zeile2' + (fertig ? ' fertig' : '') },
      ohneKopf ? null : zielOben(s, z),
      h('div', { class: 'ziel-unten' }, seg
        ? h('div', { class: 'rosen' + (buch ? ' buecher' : seg.length > ROSEN ? ' viele' : ''), style: { '--je': buch ? seg.length : seg.length > ROSEN ? Math.ceil(seg.length / Math.ceil(seg.length / ROSEN)) : Math.max(8, seg.length) } }, seg.map((x, i) => h('button', { html: zeichen(x.fertig),
          class: 'rosen-knopf' + (x.id ? '' : ' still'), title: x.titel || '',
          'aria-label': (x.titel || 'Schritt') + (x.fertig ? ' – geschafft, antippen zum Zurücknehmen' : ''),
          disabled: !x.id, onclick: () => segmentTippen(z, seg, i) })))
        : strom(st.anteil), knopf),
      KU.uiWeg.zumZiel(z));
  }

  const breit = () => root.matchMedia('(min-width: 900px)').matches;
  function render(el) {
    const s = app().state;
    const heute = app().heute();
    el.append(kopf(heute), KU.uiSeiten.leiste(), KU.uiQuartal.block(breit()) || '');
    const ziele = KU.bewerbung.ohne(s.ziele).filter(z => z.aktiv);
    if (!ziele.length) el.append(h('p', { class: 'leise' }, 'Noch keine Jahresziele. Über das Zahnrad ⚙ legst du welche an.'));
    // Ein Block je Bereich, in der Reihenfolge der Einstellungen
    const bereiche = s.einstellungen.bereiche;
    // Ein einziges Ziel steht gleich neben dem Bereich, ebenso eine Kasse
    const oben = liste => liste.find(z => z.mass.einheit === '€') || (liste.length === 1 ? liste[0] : null);
    const block = (name, farbe, liste, id, wege = KU.uiWeg.zeilen(id || '')) => liste.length || wege.length ? h('div', { class: 'ziel-block', style: { '--f': 'var(--' + farbe + ')', '--f-soft': 'var(--' + farbe + '-soft)' } },
      h('div', { class: 'ziel-bereich' }, h('span', { class: 'bereich-zeichen', html: KU.zeichen.bereich(name, 27) }), h('span', {}, name), oben(liste) ? zielOben(s, oben(liste)) : null),
      [oben(liste), ...liste.filter(z => z !== oben(liste))].filter(Boolean).map(z => zielZeile(s, z, z === oben(liste))), wege) : null;
    const bloecke = [...bereiche.map(b => block(b.name, b.farbe, ziele.filter(z => z.bereich === b.id), b.id)),
      block('Ohne Bereich', 'cha', ziele.filter(z => !bereiche.some(b => b.id === z.bereich)))].filter(Boolean);
    // Tablet: zwei Spalten für sich, abwechselnd gefüllt. So rückt jeder Block direkt unter den darüber, ohne Loch neben einem hohen
    el.append(h('div', { class: 'ziel-bloecke' }, breit() ? [0, 1].map(n => h('div', { class: 'ziel-spalte' }, bloecke.filter((_, i) => i % 2 === n))) : bloecke));
  }

  root.KU.uiJahr = { render };
})(typeof globalThis !== 'undefined' ? globalThis : this);
