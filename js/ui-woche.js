// Deine Tage: Homeoffice oder Büro, eigene feste Zeiten und was sonst ansteht. Sonntags fragt die Heute-Seite einmal danach.
(function (root) {
  const KU = root.KU;
  const { h, oeffne, schliesse, melde } = KU.dom;
  const app = () => KU.app;
  const WOCHE = [1, 2, 3, 4, 5, 6, 0];

  const chip = (name, an, tippen, vorschlag) => h('button', { type: 'button', class: 'wahl-chip' + (vorschlag ? ' vorschlag' : ''), 'aria-pressed': String(an), onclick: tippen }, name);

  // von: erster gezeigter Tag; zu: läuft beim Schließen über „Fertig“
  function deineTage(von = app().heute(), zu) {
    const liste = h('div', {});
    const ganz = new Set(); // Tage, an denen auch das Seltene (Vor Ort, Schulung, Frist …) zu sehen ist
    const zeichne = () => {
      const s = app().state;
      const heute = app().heute();
      liste.replaceChildren(...Array.from({ length: 7 }, (_, i) => KU.zeit.plusTage(von, i)).map(t => {
        const tag = s.tage[t] || {};
        const voll = tag.voll || [];
        const fest = KU.tagesart.fuer(s, t);
        const tun = fn => { app().aendern(fn); zeichne(); };
        const ort = KU.tagesart.ort(s, t);
        const wieLetztes = ort ? null : KU.ruhe.ortVorschlag(s, t);
        return h('div', { class: 'voll-zeile' }, h('span', { class: 'plan-tag' }, t === heute ? 'Heute' : KU.uiRuhe.kurzTag(t)),
          h('div', { class: 'wahl-chips', role: 'group', 'aria-label': KU.uiRuhe.kurzTag(t) },
            [['zuhause', 'Homeoffice'], ['buero', 'Büro'], ['frei', 'Frei']].map(([id, name]) => { const an = ort === id; return chip(name, an, () => tun(x => KU.tagesart.ortSetzen(x, t, an ? null : id, app().jetzt())), wieLetztes === id); }),
            KU.tagesart.alle(s).map(f => { const an = fest.includes(f); return chip(f.name, an, () => tun(x => KU.tagesart.setzen(x, t, f.id, !an, app().jetzt()))); }),
            KU.ruhe.VOLL_ARTEN.filter(([id]) => id !== 'buero' && (ganz.has(t) || voll.includes(id))).map(([id, name]) => { const an = voll.includes(id); return chip(name, an, () => tun(x => KU.ruhe.vollSetzen(x, t, an ? voll.filter(v => v !== id) : [...voll, id], app().jetzt()))); }),
            ganz.has(t) ? null : h('button', { type: 'button', class: 'wahl-chip', 'aria-label': 'Mehr zur Auswahl', onclick: () => { ganz.add(t); zeichne(); } }, '＋')));
      }));
    };
    zeichne();
    const nochmal = () => deineTage(von, zu);
    oeffne([h('p', { class: 'leise' }, 'Wähle, was ansteht. Hinter ＋ findest du Seltenes wie Schulung oder Frist.'), liste,
      h('h3', { class: 'fest-titel' }, 'Arbeitszeit'),
      h('button', { class: 'fest-eintrag', onclick: () => arbeitszeit(nochmal) }, ...arbeitsZeilen()),
      h('h3', { class: 'fest-titel' }, 'Feste Zeiten'),
      KU.tagesart.alle(app().state).length ? null : h('p', { class: 'leise' }, 'Zum Beispiel Unterricht oder ein Kurs. Steht dann schmal und grau auf Heute.'),
      eintraege(nochmal),
      h('button', { class: 'knopf', onclick: () => formular(null, nochmal) }, '＋ Feste Zeit'),
      h('div', { class: 'reihe-knoepfe' },
        h('button', { class: 'link', onclick: () => deineTage(KU.zeit.plusTage(von, 7), zu) }, 'Woche danach'),
        h('button', { class: 'knopf haupt', onclick: () => { schliesse(); if (zu) zu(); } }, 'Fertig'))], 'Deine Tage');
  }

  const eintraege = danach => KU.tagesart.alle(app().state).map(f => h('button', { class: 'fest-eintrag', onclick: () => formular(f, danach) }, h('strong', {}, f.name),
    h('span', { class: 'leise' }, [f.von && (f.bis ? f.von + ' bis ' + f.bis : 'ab ' + f.von), WOCHE.filter(w => f.tage.includes(w)).map(w => KU.turnus.KURZ[w]).join(', ')].filter(Boolean).join(' · '))));

  // Homeoffice und Büro haben eigene Zeiten; welche gilt, sagt der Ort des Tages
  const ARBEIT = [['zuhause', 'Homeoffice'], ['buero', 'Büro']];
  const zeitVon = ort => KU.wochenplan.arbeitszeit(app().state, ort);
  const arbeitsZeilen = () => (app().state.einstellungen.arbeitszeit ? ARBEIT.map(([ort, name]) => h('span', {}, h('strong', {}, name), h('span', { class: 'leise' }, ' ' + zeitVon(ort).von + ' bis ' + zeitVon(ort).bis)))
    : [h('strong', {}, 'Eintragen'), h('span', { class: 'leise' }, 'Für Homeoffice und Büro getrennt')]);
  function arbeitszeit(danach) {
    const felder = ARBEIT.map(([ort, name]) => { const z = zeitVon(ort), feld = (wert, text) => KU.dom.uhrFeld(wert, { 'aria-label': name + ' ' + text }); return { name, von: feld(z.von, 'von'), bis: feld(z.bis, 'bis') }; });
    const fehler = h('div', { class: 'fehler', 'aria-live': 'polite' });
    const speichern = () => {
      const falsch = felder.find(f => !f.von.value || f.bis.value <= f.von.value);
      if (falsch) { fehler.textContent = falsch.name + ': Das Ende muss nach dem Anfang liegen.'; return; }
      const [zuhause, buero] = felder.map(f => ({ von: f.von.value, bis: f.bis.value }));
      app().aendern(s => KU.wochenplan.arbeitszeitSetzen(s, zuhause.von, zuhause.bis, app().jetzt(), buero));
      danach();
    };
    oeffne([h('p', { class: 'leise' }, 'Gilt montags bis freitags, je nachdem, ob der Tag auf Homeoffice oder Büro steht. Bei „Frei“ nicht.'),
      felder.map(f => [h('h3', { class: 'fest-titel' }, f.name), h('div', { class: 'feld-reihe' }, h('label', { class: 'feld' }, h('span', {}, 'Von'), f.von), h('label', { class: 'feld' }, h('span', {}, 'Bis'), f.bis))]), fehler,
      h('div', { class: 'reihe-knoepfe' }, h('button', { class: 'knopf', onclick: danach }, 'Abbrechen'), h('button', { class: 'knopf haupt', onclick: speichern }, 'Speichern'))], 'Deine Arbeitszeit');
  }

  // Eigene feste Zeiten: Name, Uhrzeit, übliche Wochentage
  function festeZeiten(zurueck) {
    const nochmal = () => festeZeiten(zurueck);
    oeffne([h('p', { class: 'leise' }, 'Was sich wiederholt und deinen Tag bestimmt: Dienst am PC, Unterricht, Kurse. Läuft gerade etwas davon, wartet der nächste Block, bis es vorbei ist.'),
      eintraege(nochmal),
      h('div', { class: 'reihe-knoepfe' }, h('button', { class: 'knopf', onclick: () => formular(null, nochmal) }, '＋ Feste Zeit'), h('button', { class: 'knopf haupt', onclick: zurueck }, 'Zurück'))], 'Feste Zeiten');
  }

  function formular(f, danach) {
    const a = f || { name: '', von: '', bis: '', tage: [] };
    const tage = new Set(a.tage);
    const feld = (typ, wert, text) => { const el = typ === 'time' ? KU.dom.uhrFeld(wert) : h('input', { type: typ, value: wert || '' }); return { el, zeile: h('label', { class: 'feld' }, h('span', {}, text), el) }; };
    const name = feld('text', a.name, 'Wie heißt es?'), von = feld('time', a.von, 'Von'), bis = feld('time', a.bis, 'Bis');
    const fehler = h('div', { class: 'fehler', 'aria-live': 'polite' });
    const speichern = () => {
      if (!name.el.value.trim()) { fehler.textContent = 'Gib noch einen Namen ein.'; return; }
      if (bis.el.value && bis.el.value <= von.el.value) { fehler.textContent = 'Das Ende muss nach dem Anfang liegen.'; return; }
      app().aendern(s => KU.tagesart.speichern(s, { id: f && f.id, name: name.el.value, von: von.el.value, bis: bis.el.value, tage: [...tage] }, app().jetzt()).state);
      danach();
    };
    oeffne([name.zeile, h('div', { class: 'feld-reihe' }, von.zeile, bis.zeile),
      h('div', { class: 'feld' }, h('span', {}, 'Meistens am (sonst nur an Tagen, die du antippst)'), h('div', { class: 'wahl-chips' }, WOCHE.map(w => h('button', { type: 'button', class: 'wahl-chip', 'aria-pressed': String(tage.has(w)), onclick: ev => { tage.has(w) ? tage.delete(w) : tage.add(w); ev.currentTarget.setAttribute('aria-pressed', String(tage.has(w))); } }, KU.turnus.KURZ[w])))),
      fehler,
      h('div', { class: 'reihe-knoepfe' }, f ? h('button', { class: 'link', onclick: () => { app().aendern(s => KU.tagesart.loeschen(s, f.id, app().jetzt())); danach(); } }, 'Löschen') : null,
        h('button', { class: 'knopf', onclick: danach }, 'Abbrechen'), h('button', { class: 'knopf haupt', onclick: speichern }, 'Speichern'))], f ? 'Feste Zeit ändern' : 'Neue feste Zeit');
  }

  // Heute-Seite, nur sonntags und nur, bis die Woche angesehen ist
  function sonntagsKarte(tag) {
    const montag = KU.tagesart.fragen(app().state, tag);
    if (!montag) return null;
    const fertig = () => app().aendern(s => KU.tagesart.gefragt(s, montag, app().jetzt()));
    return h('div', { class: 'karte planen' }, h('h3', {}, 'Deine neue Woche'),
      h('p', { class: 'leise' }, 'Homeoffice oder Büro, feste Zeiten, was sonst ansteht.'),
      h('div', { class: 'reihe-knoepfe' }, h('button', { class: 'link', onclick: fertig }, 'Diesmal nicht'),
        h('button', { class: 'knopf haupt', onclick: () => window.matchMedia('(min-width: 900px)').matches ? (location.hash = '#/woche?plan') : deineTage(montag, () => { fertig(); melde('Deine Woche steht.'); }) }, 'Woche ansehen')));
  }

  root.KU.uiWoche = { deineTage, arbeitszeit, festeZeiten, sonntagsKarte };
})(typeof globalThis !== 'undefined' ? globalThis : this);
