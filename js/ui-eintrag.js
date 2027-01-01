// Einträge: Liste nach Art, Formular je Art, Ziele, Bereiche, Reihengröße; Schnell festhalten per Text oder Sprache.
(function (root) {
  const KU = root.KU;
  const { h, oeffne, schliesse, melde, farbStil } = KU.dom;
  const FARBEN = ['matcha', 'fuji', 'yamabuki', 'momo', 'sora', 'ai', 'shu', 'daidai', 'sakura', 'murasaki', 'budo', 'cha'];
  const ARTNAME = { gewohnheit: 'Gewohnheit', schritt: 'Ziel-Schritt', aufgabe: 'To-do', mensch: 'Mensch' };
  const TAGE = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];

  const app = () => KU.app;
  const feld = (beschriftung, el) => h('label', { class: 'feld' }, h('span', {}, beschriftung), el);
  const auswahl = (optionen, wert) => h('select', {}, optionen.map(([v, t]) => h('option', { value: v, selected: String(v) === String(wert ?? '') }, t)));
  const haekchen = (wert) => h('input', { type: 'checkbox', checked: !!wert });
  const zahl = (wert, ph) => h('input', { type: 'number', inputmode: 'decimal', step: 'any', min: '1', value: wert ?? '', placeholder: ph || '' });
  const text = (wert, ph) => h('input', { type: 'text', value: wert || '', placeholder: ph || '' });

  // --- Formular für einen Eintrag ---
  // Wahl per Knopf statt Aufklappliste; gibt {el, wert()} zurück
  function wahlChips(optionen, wert, mehrere, beiWechsel) {
    const an = new Set(mehrere ? wert || [] : [wert]);
    const el = h('div', { class: 'wahl-chips', role: 'group' });
    const knoepfe = optionen.map(([v, t]) => h('button', { type: 'button', class: 'wahl-chip', 'aria-pressed': String(an.has(v)), onclick: () => {
      if (mehrere) { an.has(v) ? an.delete(v) : an.add(v); } else { an.clear(); an.add(v); }
      knoepfe.forEach((k, i) => k.setAttribute('aria-pressed', String(an.has(optionen[i][0]))));
      if (beiWechsel) beiWechsel();
    } }, t));
    el.append(...knoepfe);
    return { el, wert: () => (mehrere ? [...an] : [...an][0]) };
  }

  const WOCHE = [[1, 'Mo'], [2, 'Di'], [3, 'Mi'], [4, 'Do'], [5, 'Fr'], [6, 'Sa'], [0, 'So']];
  const wannLang = tag => KU.zeit.wochentagName(tag) + ', ' + KU.zeit.datumLang(tag) + (tag.slice(0, 4) !== app().heute().slice(0, 4) ? ' ' + tag.slice(0, 4) : '');

  // Ein Termin mit jemandem aus der Liste: sagt gleich, wann die Person danach wieder vorgeschlagen wird
  function treffenText(titel, termin) {
    const l = titel.trim() && termin ? KU.treffen.leute(app().state, { titel, verabredung: true }) : [];
    return l.map(p => 'Zählt als Treffen mit ' + KU.treffen.namen(p.titel).join(' und ') + '.' + (p.alleTage ? ' Danach wieder dran ab ' + wannLang(KU.zeit.plusTage(termin, p.alleTage)) + '.' : '')).join(' ');
  }
  // Von und bis nebeneinander. wert() → {uhrzeit, dauerMin}, oder null, wenn das Ende nicht nach dem Anfang liegt
  function zeitraum(e = {}) {
    const von = h('input', { type: 'time', value: e.uhrzeit || '' }), bis = h('input', { type: 'time', value: KU.wochenplan.ende(e) });
    return { von, bis, el: h('div', { class: 'feld-reihe' }, feld('Von', von), feld('Bis (optional)', bis)),
      wert: () => { const d = KU.wochenplan.dauerAus(von.value, bis.value); return bis.value && !d ? null : { uhrzeit: von.value || null, dauerMin: d }; } };
  }
  const ZEIT_FEHLER = 'Das Ende muss nach dem Anfang liegen.';

  function formular(eintrag) {
    const s = app().state;
    const heute = app().heute();
    const e = Object.assign({ art: 'aufgabe' }, eintrag);
    const t = e.turnus || {};
    const kannRolle = e.art === 'aufgabe' || e.art === 'gewohnheit';
    const bereichOpt = [['', 'ohne Bereich'], ...s.einstellungen.bereiche.map(b => [b.id, b.name])];
    const zielOpt = [['', 'kein Ziel'], ...s.ziele.filter(z => z.aktiv && (!KU.bewerbung.istWeg(z) || z.id === e.zielId)).map(z => [z.id, z.titel])];
    const wannStart = e.turnus ? t.art : e.proWoche ? 'woche' : e.alleTage ? 'tage' : e.art === 'mensch' ? 'tage' : e.art === 'gewohnheit' ? 'woche' : e.termin ? (e.frist ? 'bis' : 'datum') : 'irgendwann';
    const EINMAL = [['irgendwann', 'irgendwann (einmal)'], ['bis', 'spätestens bis … (einmal)'], ['datum', 'an einem festen Tag (einmal)']];
    const IMMER = [['woche', 'mehrmals pro Woche, egal wann'], ['wochentage', 'an festen Wochentagen'], ['tage', 'alle … Tage, Wochen oder Monate'], ['monatfrei', 'einmal im Monat, Tag flexibel'], ['monatstag', 'jeden Monat am …'], ['monatwtag', 'jeden ersten, letzten … Wochentag im Monat'], ['jahr', 'jedes Jahr am …']];
    const wannOpt = e.art === 'aufgabe' || e.art === 'gewohnheit' ? [...EINMAL, ...IMMER] : IMMER.slice(1);
    const neu = () => zeigen();
    const beiEingabe = el => { el.addEventListener('input', neu); el.addEventListener('change', neu); return el; };
    const tageOpt = (liste, wert) => (liste.some(([v]) => v === wert) ? liste : [...liste, [wert, wert + ' Tage']]);

    const abstand = KU.turnus.einheiten(e.alleTage || (e.art === 'mensch' ? 21 : 7));
    const zuletztAlt = (e.id && KU.rhythmus.letzte(s, e.id)) || '';
    const f = {
      titel: beiEingabe(text(e.titel, e.art === 'mensch' ? 'z. B. Mit Lisa verabreden' : 'Was ist zu tun?')),
      rolle: wahlChips([['gewohnheit', 'Gewohnheit'], ['aufgabe', 'To-do'], ['termin', 'Termin']], e.verabredung ? 'termin' : KU.reihe.istAufgabe(s, e) ? 'aufgabe' : 'gewohnheit', false, () => {
        const r = f.rolle.wert(), ohneTag = ['irgendwann', 'bis'].includes(f.wann.value);
        if (r === 'termin' && ohneTag) f.wann.value = 'datum';
        // Neu angelegt passt sich „Wann?“ an: eine Gewohnheit wiederholt sich, ein To-do ist einmal
        if (!e.id && r === 'gewohnheit' && ohneTag) f.wann.value = 'woche';
        if (!e.id && r === 'aufgabe' && f.wann.value === 'woche') f.wann.value = 'irgendwann';
        neu();
      }),
      zeit: zeitraum(e),
      bereich: auswahl(bereichOpt, e.bereich),
      wann: beiEingabe(auswahl(wannOpt, wannStart)),
      datum: beiEingabe(h('input', { type: 'date', value: e.termin || '' })),
      proWoche: beiEingabe(zahl(e.proWoche || 3)),
      abstand: beiEingabe(zahl(abstand.n)),
      zuletzt: beiEingabe(h('input', { type: 'date', value: zuletztAlt, max: heute })),
      einheit: beiEingabe(auswahl([['tage', 'Tage'], ['wochen', 'Wochen'], ['monate', 'Monate'], ['jahre', 'Jahre']], abstand.einheit)),
      tage: wahlChips(WOCHE, t.art === 'wochentage' ? t.tage : [], true, neu),
      jede: beiEingabe(auswahl([[1, 'jede Woche'], [2, 'alle 2 Wochen'], [3, 'alle 3 Wochen'], [4, 'alle 4 Wochen'], [6, 'alle 6 Wochen'], [8, 'alle 8 Wochen']], t.jede || 1)),
      nr: beiEingabe(auswahl([[1, 'ersten'], [2, 'zweiten'], [3, 'dritten'], [4, 'vierten'], [-1, 'letzten']], t.nr || 1)),
      wtag: beiEingabe(auswahl([1, 2, 3, 4, 5, 6, 0].map(i => [i, KU.zeit.wochentagName(KU.zeit.plusTage('2027-01-03', i))]), t.wtag ?? 1)),
      monate: wahlChips(Array.from({ length: 12 }, (_, i) => [i + 1, KU.zeit.monatName('2027-' + String(i + 1).padStart(2, '0')).slice(0, 3)]), t.monate || [], true, neu),
      freieTage: wahlChips(WOCHE, t.art === 'monatfrei' ? t.tage : [5, 6, 0], true, neu),
      monatstag: beiEingabe(zahl(t.art === 'monatstag' ? t.tag : 1)),
      jahrTag: beiEingabe(auswahl(Array.from({ length: 31 }, (_, i) => [i + 1, (i + 1) + '.']), t.art === 'jahr' && t.tag ? Number(t.tag.slice(3)) : Number(heute.slice(8)))),
      jahrMonat: beiEingabe(auswahl(Array.from({ length: 12 }, (_, i) => [i + 1, KU.zeit.monatName('2027-' + String(i + 1).padStart(2, '0'))]), t.art === 'jahr' && t.tag ? Number(t.tag.slice(0, 2)) : Number(heute.slice(5, 7)))),
      spielraum: beiEingabe(auswahl(tageOpt([[0, 'genau dann'], [1, '± 1 Tag'], [2, '± 2 Tage'], [3, '± 3 Tage'], [7, '± 1 Woche']], e.spielraum || 0), e.spielraum || 0)),
      vorlauf: beiEingabe(auswahl(tageOpt([[0, 'nicht vorher erinnern'], [1, '1 Tag vorher'], [3, '3 Tage vorher'], [7, '1 Woche vorher'], [14, '2 Wochen vorher'], [28, '4 Wochen vorher'], [56, '8 Wochen vorher']], e.vorlauf || 0), e.vorlauf || 0)),
      vorher: text(e.vorher, 'z. B. Geschenk besorgen'),
      ab: beiEingabe(h('input', { type: 'date', value: e.ab || '' })),
      frosch: haekchen(e.frosch), ersterSchritt: text(e.ersterSchritt, 'z. B. ' + KU.anfang.ersterSchritt({ art: e.art, titel: e.titel || 'anrufen' })),
      mini: text(e.mini, 'z. B. 1 Seite lesen'), menge: text(e.menge, 'z. B. km'),
      ziel: auswahl(zielOpt, e.zielId), link: text(e.link, 'https://…'), imTracker: haekchen(e.imTracker), sport: haekchen(KU.sport.istSport(Object.assign({ aktiv: true }, e))), kurz: text(e.kurz, 'z. B. WaniKani'),
      darfAusfallen: haekchen(e.darfAusfallen), immer: haekchen(e.immer), packen: haekchen(e.packen),
      tageszeit: wahlChips(KU.anfang.ZEITEN, KU.anfang.tageszeit(Object.assign({ titel: '' }, e))),
      gruppe: auswahl([['', 'eigene Karte in der Reihe'], ...s.eintraege.filter(x => x.aktiv && x.art === 'gewohnheit' && !x.gruppe && !x.turnus && x.id !== e.id).map(x => [x.id, 'Unterpunkt von „' + x.titel + '“'])], e.gruppe),
    };

    const einmal = () => e.art === 'schritt' || ['irgendwann', 'bis', 'datum'].includes(f.wann.value);
    const abstandTage = () => KU.turnus.inTagen(Math.round(Number(f.abstand.value)), f.einheit.value);
    // Neu gesetztes „Zuletzt gemacht“ löst einen alten Starttermin ab, außer der wurde gerade selbst geändert
    const abWert = () => (f.wann.value === 'tage' && f.zuletzt.value && f.zuletzt.value !== zuletztAlt && f.ab.value === (e.ab || '') ? null : f.ab.value || null);
    const turnusLesen = () => {
      const w = f.wann.value;
      if (w === 'wochentage') return { art: w, tage: f.tage.wert(), jede: Number(f.jede.value) };
      const m = f.monate.wert().sort((a, b) => a - b);
      const monate = m.length && m.length < 12 ? m : null;
      if (w === 'monatfrei') return { art: w, tage: f.freieTage.wert(), monate };
      if (w === 'monatstag') return { art: w, tag: Math.max(1, Math.min(31, Math.round(Number(f.monatstag.value)) || 1)), monate };
      if (w === 'monatwtag') return { art: w, nr: Number(f.nr.value), wtag: Number(f.wtag.value), monate };
      if (w === 'jahr') return { art: w, tag: String(f.jahrMonat.value).padStart(2, '0') + '-' + String(f.jahrTag.value).padStart(2, '0') };
      return null;
    };

    // Welche Zeilen zu welchem „Wann“ gehören
    const zeile = (el, nur) => ({ el, nur });
    const immerWieder = () => !einmal();
    const w = (...arten) => () => e.art !== 'schritt' && arten.includes(f.wann.value);
    const termin = () => kannRolle && f.rolle.wert() === 'termin';
    const ohneTageszeit = () => einmal() && (e.art === 'schritt' || f.rolle.wert() === 'aufgabe'); // ein einmaliges To-do erledigt man, wann es passt
    const erklaerung = h('p', { class: 'leise klein rolle-text' });
    const naechstes = h('p', { class: 'naechstes' });
    const datumFeld = feld('Datum', f.datum);
    const haupt = [
      zeile(feld('Titel', f.titel)),
      zeile(h('div', { class: 'feld' }, h('span', {}, 'Was ist es?'), f.rolle.el, erklaerung), () => kannRolle),
      zeile(h('div', { class: 'feld' }, h('span', {}, 'Wann am Tag?'), f.tageszeit.el), () => !termin() && !ohneTageszeit()),
      zeile(feld('Bereich', f.bereich)),
      zeile(feld('Wann?', f.wann), () => e.art !== 'schritt'),
      zeile(datumFeld, w('datum', 'bis')),
      zeile(feld('Wie oft pro Woche', f.proWoche), w('woche')),
      zeile(h('div', { class: 'feld-reihe' }, feld('Alle', f.abstand), feld('Abstand', f.einheit)), w('tage')),
      zeile(h('div', { class: 'zuletzt-zeile' }, feld('Zuletzt gemacht (ab da wird gezählt)', f.zuletzt),
        h('button', { type: 'button', class: 'pille klein', onclick: () => { f.zuletzt.value = heute; neu(); } }, 'heute')), w('tage')),
      zeile(h('div', { class: 'feld' }, h('span', {}, 'An welchen Tagen'), f.tage.el), w('wochentage')),
      zeile(feld('Rhythmus', f.jede), w('wochentage')),
      zeile(h('div', { class: 'feld' }, h('span', {}, 'Vorschlagen am (einer davon genügt)'), f.freieTage.el), w('monatfrei')),
      zeile(feld('Am wievielten', f.monatstag), w('monatstag')),
      zeile(h('div', { class: 'feld-reihe' }, feld('Jeden', f.nr), feld('Wochentag', f.wtag)), w('monatwtag')),
      zeile(h('div', { class: 'feld' }, h('span', {}, 'Nur in diesen Monaten (nichts gewählt = immer)'), f.monate.el), w('monatfrei', 'monatstag', 'monatwtag')),
      zeile(h('div', { class: 'feld-reihe' }, feld('Tag', f.jahrTag), feld('Monat', f.jahrMonat)), w('jahr')),
      zeile(f.zeit.el, termin),
      zeile(h('label', { class: 'schalter' }, f.packen, ' Am Abend vorher ans Packen erinnern'), termin),
      zeile(feld('Spielraum', f.spielraum), () => !termin() && w('wochentage', 'monatstag', 'monatwtag', 'monatfrei')()),
      zeile(feld('Erinnerung', f.vorlauf), w('datum', 'jahr', 'monatstag', 'monatwtag')),
      zeile(feld('Woran dann erinnern? (optional)', f.vorher), () => w('datum', 'jahr', 'monatstag', 'monatwtag')() && Number(f.vorlauf.value) > 0),
      zeile(h('label', { class: 'schalter' }, f.darfAusfallen, ' Danach still weg, auch wenn nicht abgehakt'), () => !termin() && w('datum', 'jahr', 'wochentage', 'monatstag', 'monatwtag')()),
      zeile(naechstes),
    ];
    const mehr = [
      zeile(feld('Mini-Variante für schwere Tage', f.mini), () => !termin() && immerWieder() && e.art !== 'mensch'),
      zeile(feld('Menge abfragen (Einheit)', f.menge), () => immerWieder() && e.art !== 'mensch'),
      zeile(h('label', { class: 'schalter' }, f.sport, ' Sport – danach kurz fragen, wie es war'), () => !termin() && immerWieder() && e.art !== 'mensch'),
      zeile(feld('Erst ab', f.ab), immerWieder),
      zeile(h('label', { class: 'schalter' }, f.immer, ' Immer dabei – jeden Tag ganz oben'), w('woche', 'tage')),
      zeile(feld('Wo erscheint es?', f.gruppe), () => !termin() && immerWieder() && e.art !== 'mensch'),
      zeile(h('label', { class: 'schalter' }, f.frosch, ' Frosch – fällt mir schwer'), () => !termin() && kannRolle && einmal()),
      zeile(feld('Kleinster erster Schritt (unter 30 Sekunden)', f.ersterSchritt), () => !termin()),
      zeile(feld('Gehört zu Ziel', f.ziel), () => e.art !== 'mensch'),
      zeile(feld('Link (z. B. andere App)', f.link), () => e.art !== 'schritt'),
      zeile(h('label', { class: 'schalter' }, f.imTracker, ' Eigene Punkt-Reihe auf der Monatsseite (Strähne)'), immerWieder),
      zeile(feld('Kurzname für die Monatsseite', f.kurz), immerWieder),
    ];
    function zeigen() {
      for (const z of [...haupt, ...mehr]) z.el.hidden = !!z.nur && !z.nur();
      const rolle = f.rolle.wert();
      erklaerung.textContent = rolle === 'aufgabe' ? 'Was erledigt sein will: Katzenklo, Bad, Papierkram.' : rolle === 'termin' ? 'Steht fest im Kalender: Buchclub, Arzt, Besuch. Danach ist er einfach vorbei.' : 'Was dich dahin bringt, wo du hinwillst: Laufen, Japanisch, Date Night.';
      naechstes.textContent = '';
      if (termin() && w('datum')()) { naechstes.textContent = treffenText(f.titel.value, f.datum.value); return; }
      datumFeld.firstChild.textContent = f.wann.value === 'bis' ? 'Spätestens bis' : 'Datum';
      if (w('bis')() && f.datum.value) {
        const ab = KU.zeit.plusTage(f.datum.value, -KU.daten.FRIST_VORLAUF);
        naechstes.textContent = 'Liegt im Braindump' + (ab > heute ? ' und steht ab ' + wannLang(ab) + ' auf Heute.' : ' und steht gleich auf Heute.');
        return;
      }
      if (w('tage')()) {
        const n = abstandTage();
        const l = f.zuletzt.value;
        if (!(n >= 1) || l > heute) return;
        const mit = e.art === 'mensch' && KU.treffen.letztes(s, Object.assign({}, e, { titel: f.titel.value })), zaehlt = mit && (!l || mit > l);
        let wann = zaehlt ? KU.zeit.plusTage(mit, n) : l ? KU.zeit.plusTage(l, n) : heute;
        const ab = abWert();
        if (ab && ab > wann) wann = ab;
        naechstes.textContent = (zaehlt ? 'Treffen am ' + KU.zeit.datumLang(mit) + ' zählt mit. Wieder dran: ' : l ? 'Wieder dran: ' : 'Zum ersten Mal dran: ') + (wann <= heute ? 'heute' : wannLang(wann));
        return;
      }
      const tu = turnusLesen();
      if (!tu || einmal()) return;
      if (tu.tage && !tu.tage.length) { naechstes.textContent = 'Wähle mindestens einen Wochentag.'; return; }
      const probe = { id: e.id || '-', aktiv: true, turnus: Object.assign(tu, { seit: heute }), ab: f.ab.value || null, spielraum: Number(f.spielraum.value) };
      const gestern = KU.zeit.plusTage(heute, -1);
      const l = KU.turnus.lage(KU.daten.leer(), probe, gestern);
      if (l.naechste) naechstes.textContent = (l.frei ? 'Erster Vorschlag: ' : 'Nächstes Mal: ') + (l.naechste === heute ? 'heute' : wannLang(l.naechste));
    }

    const fehler = h('div', { class: 'fehler' });
    const speichern = () => {
      const stopp = m => { fehler.textContent = m; fehler.scrollIntoView({ block: 'nearest' }); };
      if (!f.titel.value.trim()) return stopp('Bitte einen Titel eingeben.');
      const felder = { id: e.id, titel: f.titel.value, bereich: f.bereich.value || null, zielId: e.art === 'mensch' ? null : f.ziel.value || null, link: f.link.value.trim() || null, ersterSchritt: f.ersterSchritt.value.trim() };
      // Nur eine bewusst andere Tageszeit wird gemerkt, sonst entscheidet weiter der Titel
      const zeitWahl = f.tageszeit.wert();
      felder.tageszeit = ohneTageszeit() ? e.tageszeit || null : zeitWahl === KU.anfang.tageszeit({ titel: felder.titel }) || (!e.tageszeit && zeitWahl === KU.anfang.tageszeit(Object.assign({ titel: '' }, e))) ? null : zeitWahl;
      const wann = f.wann.value;
      const ist = termin();
      if (ist && !w('datum', 'wochentage', 'monatfrei', 'monatstag', 'monatwtag', 'jahr')()) return stopp('Ein Termin braucht ein Datum oder feste Tage.');
      if (ist && !f.zeit.wert()) return stopp(ZEIT_FEHLER);
      if (kannRolle) Object.assign(felder, { verabredung: ist }, ist ? f.zeit.wert() : { uhrzeit: null, dauerMin: null }, { packen: ist && f.packen.checked });
      if (e.art === 'schritt') felder.art = 'schritt';
      else if (einmal()) {
        const frist = wann === 'bis';
        if ((wann === 'datum' || frist) && !f.datum.value) return stopp(frist ? 'Bis wann spätestens?' : 'An welchem Datum?');
        const vorlauf = frist ? KU.daten.FRIST_VORLAUF : wann === 'datum' ? Number(f.vorlauf.value) : 0;
        Object.assign(felder, { art: 'aufgabe', pflicht: f.rolle.wert() === 'aufgabe', termin: wann === 'datum' || frist ? f.datum.value : null, frist, turnus: null, proWoche: null, alleTage: null, ab: null, gruppe: null, imTracker: false,
          vorlauf, vorher: vorlauf && !frist ? f.vorher.value.trim() : '', spielraum: 0, frosch: !ist && f.frosch.checked, darfAusfallen: wann === 'datum' && f.darfAusfallen.checked });
      } else {
        const n = wann === 'woche' ? Math.round(Number(f.proWoche.value)) : abstandTage();
        if ((wann === 'woche' || wann === 'tage') && !(n >= 1)) return stopp('Wie oft? Bitte eine Zahl ab 1.');
        if (wann === 'woche' && n > 7) return stopp('Pro Woche sind höchstens 7 möglich.');
        if (wann === 'tage' && f.zuletzt.validity.badInput) return stopp('Das Datum bei „Zuletzt gemacht“ ist noch nicht vollständig.');
        if (wann === 'tage' && f.zuletzt.value > heute) return stopp('„Zuletzt gemacht“ kann nicht in der Zukunft liegen.');
        const tu = turnusLesen();
        if (tu && tu.tage && !tu.tage.length) return stopp('Wähle mindestens einen Wochentag.');
        if (tu) {
          // Nur ein geänderter Turnus fängt heute neu an – sonst wäre Altes plötzlich überfällig
          const { seit, ...alt } = t;
          const kern = x => JSON.stringify([x.art, x.tag, x.jede || 1, [...(x.tage || [])].sort(), x.nr, x.wtag, x.monate || []]);
          const gleich = (x, y) => kern(x) === kern(y);
          tu.seit = seit && gleich(tu, alt) ? seit : heute;
        }
        if (f.imTracker.checked && !e.imTracker && KU.tracker.reihen(app().state).length >= KU.tracker.MAX_REIHEN) return stopp('Auf der Monatsseite sind schon 8 Reihen. Nimm zuerst eine andere heraus.');
        const vorlauf = ['jahr', 'monatstag', 'monatwtag'].includes(wann) ? Number(f.vorlauf.value) : 0;
        Object.assign(felder, { art: e.art === 'mensch' ? 'mensch' : 'gewohnheit', termin: null, frist: false, frosch: false, turnus: tu, tageEgal: wann === 'woche', proWoche: wann === 'woche' ? n : null, alleTage: wann === 'tage' ? n : null, ab: abWert(),
          vorlauf, vorher: vorlauf ? f.vorher.value.trim() : '', spielraum: tu && !ist && wann !== 'jahr' ? Number(f.spielraum.value) : 0, darfAusfallen: !!tu && wann !== 'monatfrei' && f.darfAusfallen.checked,
          imTracker: f.imTracker.checked, kurz: f.kurz.value.trim() || null });
        if (e.art !== 'mensch') Object.assign(felder, { pflicht: f.rolle.wert() === 'aufgabe', mini: ist ? '' : f.mini.value.trim(), menge: f.menge.value.trim(), immer: !tu && f.immer.checked, sport: !ist && f.sport.checked, gruppe: ist ? null : f.gruppe.value || null });
      }
      app().aendern(st => {
        const r = KU.daten.eintragSpeichern(st, felder, app().jetzt());
        // Eine neue Gewohnheit steht gleich heute da, wenn sie heute dran sein kann
        const frisch = r.state.eintraege.find(x => x.id === r.id);
        if (!e.id && !einmal() && !felder.turnus && !felder.gruppe && KU.rhythmus.faellig(r.state, frisch, heute) && !(wann === 'tage' && f.zuletzt.value)) r.state = KU.reihe.holen(r.state, heute, r.id, app().jetzt());
        return !einmal() && wann === 'tage' && f.zuletzt.value !== zuletztAlt ? KU.reihe.zuletztGemacht(r.state, r.id, f.zuletzt.value || null, app().jetzt()) : r.state;
      });
      schliesse();
      melde(e.id ? 'Gespeichert' : 'Ist drin' + (felder.frist ? ' – spätestens ' + wannLang(felder.termin) : felder.termin ? ' – ' + wannLang(felder.termin) : felder.turnus ? ' – ' + KU.turnus.text(felder) : einmal() ? ' – liegt im Braindump' : ''));
    };
    zeigen();
    const name = !e.id && eintrag && eintrag.art === 'gewohnheit' ? 'Gewohnheit' : kannRolle ? 'Eintrag' : ARTNAME[e.art];
    oeffne([...haupt.map(z => z.el), h('details', { class: 'mehr-felder' }, h('summary', {}, 'Mehr einstellen'), mehr.map(z => z.el)), KU.projekte.teilbar(e) ? h('button', { class: 'link', type: 'button', onclick: () => KU.uiProjekte.teilenFenster(e) }, 'In kleine Schritte teilen') : null, fehler, h('div', { class: 'reihe-knoepfe' },
      e.id ? h('button', { class: 'link', onclick: () => { app().aendern(st => KU.daten.eintragAus(st, e.id, app().jetzt())); schliesse(); melde('Entfernt'); } }, 'Entfernen') : null,
      h('button', { class: 'knopf', onclick: schliesse }, 'Abbrechen'),
      h('button', { class: 'knopf haupt', onclick: speichern }, 'Speichern'))], (e.id ? '' : 'Neu: ') + name);
  }

  // --- Ziel-Formular ---
  function zielFormular(ziel) {
    const s = app().state;
    const z = Object.assign({ mass: { art: 'zahl', ziel: '', einheit: '' }, zieldatum: '2027-12-31' }, ziel);
    const f = {
      titel: text(z.titel, 'z. B. 500 km laufen'),
      bereich: auswahl([['', 'ohne Bereich'], ...s.einstellungen.bereiche.map(b => [b.id, b.name])], z.bereich),
      art: auswahl([['zahl', 'Menge (z. B. km, €)'], ['anzahl', 'Wie oft (z. B. 40 Paarabende)'], ['schritte', 'Schritte (z. B. Lektionen)'], ['runter', 'Herunter auf einen Wert (z. B. kg)']], z.mass.art),
      ziel: zahl(z.mass.ziel, 'z. B. 500'), einheit: text(z.mass.einheit, 'z. B. km'),
      datum: h('input', { type: 'date', value: z.zieldatum }), startwert: zahl(z.startwert || '', 'kommt vom ersten Stand'),
    };
    const startFeld = feld('Ausgangswert', f.startwert), nurRunter = () => { startFeld.style.display = f.art.value === 'runter' ? '' : 'none'; };
    f.art.addEventListener('change', nurRunter); nurRunter();
    const fehler = h('div', { class: 'fehler' });
    const speichern = () => {
      const n = Number(f.ziel.value);
      if (!f.titel.value.trim()) { fehler.textContent = 'Bitte einen Titel eingeben.'; return; }
      if (!(n > 0)) { fehler.textContent = 'Bitte eine Zielzahl eingeben.'; return; }
      app().aendern(st => KU.daten.zielSpeichern(st, { id: z.id, titel: f.titel.value.trim(), bereich: f.bereich.value || null,
        mass: { art: f.art.value, ziel: n, einheit: f.einheit.value.trim() }, zieldatum: f.datum.value || '2027-12-31', ...(f.art.value === 'runter' ? { startwert: Number(f.startwert.value) || null } : {}) }, app().jetzt()).state);
      schliesse();
    };
    oeffne([feld('Titel', f.titel), feld('Bereich', f.bereich), feld('Art', f.art),
      h('div', { class: 'feld-reihe' }, feld('Ziel', f.ziel), feld('Einheit', f.einheit)), startFeld, feld('Bis', f.datum), fehler,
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
  function schnell(textWert, termin, dazu = {}) {
    const t = String(textWert || '').trim();
    if (!t) return;
    app().aendern(s => KU.daten.eintragSpeichern(s, Object.assign({ art: 'aufgabe', titel: t, termin: termin || null }, dazu), app().jetzt()).state);
    melde(!termin ? 'Gut aufgehoben im Braindump.' : dazu.frist ? 'Spätestens ' + wannLang(termin) : termin === app().heute() ? 'Steht heute bei ' + (dazu.verabredung ? 'den Terminen' : 'den To-dos') : 'Geplant für ' + wannLang(termin));
  }

  // Text + Wann: heute, morgen, übermorgen, ein Datum oder irgendwann
  function schnellOeffnen(wann = 'irgendwann') {
    const plus = n => KU.zeit.plusTage(app().heute(), n);
    const f = h('input', { type: 'text', placeholder: 'z. B. Paket wegbringen' });
    const datum = h('input', { type: 'date', value: plus(3), min: app().heute(), 'aria-label': 'Datum' });
    const wahl = wahlChips([['irgendwann', 'Irgendwann'], ['0', 'Heute'], ['1', 'Morgen'], ['2', 'Übermorgen'], ['datum', 'Datum …'], ['bis', 'Spätestens bis …']], wann, false, () => zeigen());
    const was = wahlChips([['aufgabe', 'To-do'], ['termin', 'Termin']], 'aufgabe', false, () => zeigen());
    const uhrzeit = zeitraum(), treffen = h('p', { class: 'naechstes', 'aria-live': 'polite' });
    const wasFeld = h('div', { class: 'feld wann-wahl' }, h('span', {}, 'Was ist es?'), was.el, uhrzeit.el, treffen);
    const ohneWas = () => ['irgendwann', 'bis'].includes(wahl.wert());
    const istTermin = () => !ohneWas() && was.wert() === 'termin';
    const zeigen = () => { datum.hidden = !['datum', 'bis'].includes(wahl.wert()); wasFeld.hidden = ohneWas(); uhrzeit.el.hidden = !istTermin(); treffen.textContent = istTermin() ? treffenText(f.value, termin()) : ''; };
    const dazu = () => (istTermin() ? { verabredung: true, pflicht: false, ...uhrzeit.wert() } : wahl.wert() === 'bis' ? { frist: true, vorlauf: KU.daten.FRIST_VORLAUF } : {});
    const termin = () => { const w = wahl.wert(); return w === 'irgendwann' ? null : w === 'datum' || w === 'bis' ? datum.value || null : plus(Number(w)); };
    zeigen();
    f.addEventListener('input', zeigen);
    datum.addEventListener('change', zeigen);
    const ok = () => { if (!f.value.trim()) return f.focus(); if (istTermin() && !uhrzeit.wert()) { treffen.textContent = ZEIT_FEHLER; return uhrzeit.bis.focus(); } const t = termin(); if (!datum.hidden && !t) return datum.focus(); const d = dazu(); schliesse(); schnell(f.value, t, d); };
    f.addEventListener('keydown', e => { if (e.key === 'Enter') ok(); });
    oeffne([f, h('div', { class: 'feld wann-wahl' }, h('span', {}, 'Wann?'), wahl.el, datum), wasFeld,
      h('button', { class: 'link', onclick: () => { const t = termin(); const titel = f.value.trim(); const d = dazu(); schliesse(); formular(Object.assign({ art: 'aufgabe', titel, termin: t }, d)); } }, 'Wiederholen, erinnern, Bereich wählen …'),
      h('div', { class: 'reihe-knoepfe' },
      h('button', { class: 'knopf', onclick: schliesse }, 'Abbrechen'), h('button', { class: 'knopf haupt', onclick: ok }, 'Festhalten'))], 'Schnell festhalten');
  }

  // Sprache: in der Android-Hülle über Huelle.sprechen (ruft KU_sprache(text)), sonst Web Speech, sonst Tippen.
  function sprechen(fertig = KU.uiKopf.ablegen) {
    const huelle = root.Huelle;
    if (huelle && typeof huelle.sprechen === 'function') {
      root.KU_sprache = t => { root.KU_sprache = () => {}; if (typeof t === 'string' && t.trim()) fertig(t); };
      try { huelle.sprechen(); } catch (e) { KU.uiKopf.oeffnen(); }
      return;
    }
    const Erkennung = root.SpeechRecognition || root.webkitSpeechRecognition;
    if (!Erkennung) { KU.uiKopf.oeffnen(); return; }
    let ergebnis = '';
    const r = new Erkennung();
    r.lang = 'de-DE';
    r.onresult = ev => { ergebnis = ev.results[0][0].transcript; };
    r.onend = () => { schliesse(); if (ergebnis.trim()) fertig(ergebnis); };
    r.onerror = () => { schliesse(); KU.uiKopf.oeffnen(); };
    oeffne([h('p', {}, 'Ich höre zu …'), h('div', { class: 'reihe-knoepfe' }, h('button', { class: 'knopf', onclick: () => { r.abort(); schliesse(); } }, 'Abbrechen'))], 'Einsprechen');
    try { r.start(); } catch (e) { schliesse(); KU.uiKopf.oeffnen(); }
  }

  // ＋ in einem Bereich: erst fragen, was es wird – dann das Formular mit dem Bereich schon gewählt
  const aufgeklappt = new Set();
  function neuIn(bereich) {
    const wahl = (art, text, erklaerung) => h('button', { class: 'wahl-knopf', onclick: () => { schliesse(); art === 'ziel' ? zielFormular({ bereich: bereich || null }) : formular(Object.assign({ art, bereich: bereich || null }, art === 'geburtstag' ? { art: 'gewohnheit', pflicht: true, titel: 'Geburtstag ', turnus: { art: 'jahr' }, vorlauf: 28, darfAusfallen: true } : art === 'termin' ? { art: 'aufgabe', verabredung: true, termin: app().heute() } : {})); } },
      h('strong', {}, text), h('span', { class: 'leise' }, erklaerung));
    oeffne([h('div', { class: 'wahl' },
      wahl('aufgabe', 'To-do', 'was erledigt sein will: einmal, mittwochs, jeden Monat …'),
      wahl('gewohnheit', 'Gewohnheit', 'bringt mich dahin, wer ich sein will'),
      wahl('termin', 'Termin', 'findet statt: Buchclub, Arzt, Besuch – einmal oder regelmäßig'),
      wahl('geburtstag', 'Geburtstag oder Jahrestag', 'jedes Jahr am selben Tag, mit Erinnerung vorher'),
      wahl('mensch', 'Mensch', 'melden alle … Tage'),
      wahl('ziel', 'Jahresziel', 'z. B. 450 km oder 4 Projekte'))], 'Was möchtest du anlegen?');
  }

  // --- Liste ---
  function zeile(e) {
    const st = app().state;
    const r = KU.turnus.text(e) || (e.termin ? (e.frist ? 'bis ' : 'am ') + e.termin.slice(8, 10) + '.' + e.termin.slice(5, 7) + '.' : '');
    const erledigt = (e.art === 'aufgabe' || e.art === 'schritt') && KU.rhythmus.letzte(st, e.id);
    return h('button', { class: 'liste-zeile' + (erledigt ? ' erledigt' : ''), onclick: () => formular(e) },
      h('span', { class: 'farbpunkt', style: { background: 'var(--' + KU.tracker.farbe(st, e) + ')' } }),
      h('span', { class: 'liste-titel' }, e.titel, e.frosch ? h('span', { class: 'leise' }, ' · Frosch') : null),
      h('span', { class: 'leise' }, erledigt ? 'erledigt' : r));
  }

  // Neustart zum 1. Januar: nachholen oder zurücknehmen
  function neustartZeile(s) {
    const D = KU.daten;
    const setze = (tag, text) => () => { app().aendern(st => D.neustart(st, tag, app().jetzt())); melde(text); };
    if (app().heute() < D.NEUSTART_TAG) return h('p', { class: 'leise' }, 'Ab dem 1. Januar kannst du auf der Heute-Seite frisch starten: Kreise und Ziele beginnen dann bei null.');
    return s.einstellungen.neustart
      ? h('p', { class: 'leise' }, 'Kreise und Ziele zählen ab dem ' + KU.zeit.datumLang(s.einstellungen.neustart) + '. ', h('button', { class: 'link', onclick: setze(null, 'Alles zählt wieder mit.') }, 'Dezember wieder mitzählen'))
      : h('p', { class: 'leise' }, 'Der Dezember zählt gerade mit. ', h('button', { class: 'link', onclick: setze(D.NEUSTART_TAG, 'Alles beginnt bei null.') }, 'Ab 1. Januar bei null beginnen'));
  }

  function render(el) {
    const s = app().state;
    const vomWeg = KU.bewerbung.istSchritt(s), vomProjekt = KU.projekte.istSchritt(s);
    const aktiv = s.eintraege.filter(e => e.aktiv && !e.frei && !e.wegVon && !vomWeg(e) && !vomProjekt(e));
    el.append(h('h1', { class: 'tag-titel' }, 'Einstellungen'), KU.uiTag.karteAussehen());
    // Nach Bereichen: alles, was zu einem Lebensbereich gehört, an einem Ort, mit eigenem ＋
    const ARTNAME = { termin: 'Termine', gewohnheit: 'Gewohnheiten', mensch: 'Menschen', aufgabe: 'To-dos' };
    const gruppeVon = e => (e.verabredung ? 'termin' : e.art === 'mensch' || e.art === 'schritt' ? e.art : KU.reihe.istAufgabe(s, e) ? 'aufgabe' : 'gewohnheit');
    const erledigtUnten = (a, b) => Number(!!KU.rhythmus.letzte(s, a.id) && a.art !== 'gewohnheit') - Number(!!KU.rhythmus.letzte(s, b.id) && b.art !== 'gewohnheit');
    const bereichVon = e => KU.tracker.bereichVon(s, e) || '';
    const karteFuer = (b) => {
      const id = b ? b.id : '';
      const hier = aktiv.filter(e => bereichVon(e) === id);
      const ziele = KU.bewerbung.ohne(s.ziele).filter(z => z.aktiv && (z.bereich || '') === id);
      if (!b && !hier.length && !ziele.length) return null;
      const teile = [];
      for (const art of ['termin', 'gewohnheit', 'mensch', 'aufgabe']) {
        const liste = hier.filter(e => gruppeVon(e) === art && !e.gruppe && !(e.zaehler && e.zielId)).sort(erledigtUnten);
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
        teile.length ? teile : h('p', { class: 'leise' }, 'Noch leer. Mit ＋ legst du etwas an.'));
    };
    if (KU.uiPlan) { const g = KU.uiPlan.vorschlagsKarte(); if (g) el.append(g); const w = KU.uiPlan.abgelehnteLink(); if (w) el.append(w); }
    for (const b of s.einstellungen.bereiche) el.append(karteFuer(b));
    const ohne = karteFuer(null);
    if (ohne) el.append(ohne);
    el.append(h('button', { class: 'knopf neuer-bereich', onclick: () => bereichFormular() }, '＋ Neuer Bereich'));
    const groesse = h('div', { class: 'groessen' }, [1, 2, 3, 4, 5, 6, 0].map(i => h('label', {}, TAGE[i],
      h('input', { type: 'number', min: '1', max: '15', value: s.einstellungen.reihengroesse[i], onchange: ev => {
        const n = Math.max(1, Math.min(15, Math.round(Number(ev.target.value)) || 7));
        app().aendern(st => { st = KU.daten.kopie(st); st.einstellungen.reihengroesse[i] = n; st.einstellungen.geaendert = app().jetzt().getTime(); return st; });
      } }))));
    el.append(h('div', { class: 'karte' }, h('h3', {}, 'Karten pro Tag'), groesse,
      h('p', { class: 'leise' }, 'Gilt ab morgen. Tägliche Gewohnheiten stehen immer da, auch wenn es dadurch mehr werden.')));
    el.append(KU.uiTag.karteZeiten(), KU.uiRuhe.karteEinstellungen(), KU.uiTag.karteEinstellungen());
    const widget = KU.uiTag.widgetKarte();
    if (widget) el.append(widget);
    el.append(KU.uiWanikani.karte());
    const gesundheit = KU.uiGesundheit.karte();
    if (gesundheit) el.append(gesundheit);
    const extra = h('div', { class: 'karte' }, h('h3', {}, 'Konto und Daten'),
      h('a', { class: 'knopf', href: '#/anmelden' }, KU.wolke && KU.wolke.angemeldet && KU.wolke.angemeldet() ? 'Konto' : 'Anmelden'));
    if (KU.uiStartdaten) extra.append(' ', KU.uiStartdaten.knopf());
    extra.append(neustartZeile(s));
    el.append(extra);
    if (KU.uiSicherung) el.append(KU.uiSicherung.karte());
    if (!root.matchMedia('(min-width: 900px)').matches) zuklappen(el);
    if (/[?&]neu/.test(location.hash)) { history.replaceState(null, '', '#/eintraege'); KU.uiKopf.oeffnen(); }
  }

  // Am Handy ist jede Karte der Einstellungen eine Zeile, die auf Tipp aufklappt. Was im Kopf der Karte steht, wandert hinein
  const kartenAuf = new Set();
  function zuklappen(el) {
    for (const k of [...el.querySelectorAll(':scope > .karte')]) {
      const kopf = k.querySelector(':scope > h3');
      if (!kopf) continue;
      const name = kopf.firstChild.textContent, plus = kopf.querySelector('.knopf'), bereich = kopf.querySelector('.bereich-name'), n = k.querySelectorAll('.liste-zeile').length;
      kopf.remove();
      if (plus) { plus.textContent = '＋ Hinzufügen'; if (bereich) { bereich.textContent = 'Bereich ändern'; bereich.className = 'link'; } k.append(h('div', { class: 'reihe-knoepfe' }, bereich, plus)); }
      const d = h('details', { class: k.className + ' klapp-karte', open: kartenAuf.has(name), ontoggle: ev => { ev.target.open ? kartenAuf.add(name) : kartenAuf.delete(name); } },
        h('summary', {}, h('span', {}, name), h('span', { class: 'leise' }, n || '')), [...k.childNodes]);
      d.setAttribute('style', k.getAttribute('style') || '');
      k.replaceWith(d);
    }
  }

  const neueGewohnheit = () => formular({ art: 'gewohnheit' });

  root.KU.uiEintrag = { zeitraum, treffenText, ZEIT_FEHLER, neueGewohnheit, wahlChips, WOCHE, render, formular, zielFormular, schnell, schnellOeffnen, sprechen };
})(typeof globalThis !== 'undefined' ? globalThis : this);
