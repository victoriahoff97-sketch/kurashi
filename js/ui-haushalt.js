// Haushalt (#/haushalt): was wann zuletzt gemacht wurde. Ein Kreis trägt heute ein, der Titel öffnet Datum und Abstand.
(function (root) {
  const KU = root.KU;
  const { h, oeffne, schliesse, melde } = KU.dom;
  const app = () => KU.app;
  const ui = () => KU.uiSeiten;
  let alltagAuf = false;

  function heuteGemacht(e) {
    const tag = app().heute();
    if (KU.rhythmus.heuteErledigt(app().state, e.id, tag)) return app().aendern(st => KU.daten.rueckgaengig(st, e.id, tag, app().jetzt()));
    app().aendern(st => KU.reihe.unterErledigen(st, e.id, app().jetzt()));
    melde('Eingetragen für heute');
  }

  // x: {id, titel, alleTage}. Rückgängig holt es wieder ans Brett
  function loeschen(x) {
    schliesse();
    let id = null;
    app().aendern(st => { const r = KU.haushalt.loeschen(st, x, app().jetzt()); id = r.id; return r.state; });
    melde('„' + x.titel + '“ gelöscht', ['Rückgängig', () => app().aendern(st => KU.daten.eintragSpeichern(st, x.id ? { id, aktiv: true } : { id, verworfen: true }, app().jetzt()).state)]);
  }
  const wegLink = x => h('button', { class: 'link', type: 'button', onclick: () => loeschen(x) }, 'Löschen');

  function fenster(e) {
    const s = app().state, letzte = KU.rhythmus.letzte(s, e.id), heute = app().heute();
    const name = h('input', { type: 'text', value: e.titel }), tag = h('input', { type: 'date', value: letzte || '', max: heute });
    const stufen = KU.haushalt.ABSTAENDE.some(([n]) => n === e.alleTage) || !e.alleTage ? KU.haushalt.ABSTAENDE : [[e.alleTage, KU.haushalt.abstandText(e.alleTage)], ...KU.haushalt.ABSTAENDE];
    const abstand = e.turnus ? null : ui().wahlFeld(stufen, e.alleTage);
    const frueher = KU.daten.erledigungen(s).filter(x => x.eintragId === e.id).map(x => x.tag).sort().reverse().slice(1, 5);
    const ok = () => {
      const titel = name.value.trim();
      if (!titel) return name.focus();
      schliesse();
      app().aendern(st => {
        const neu = Object.assign({}, titel !== e.titel ? { titel } : {}, abstand && abstand.wert() !== e.alleTage ? { alleTage: abstand.wert() } : {});
        if (Object.keys(neu).length) st = KU.daten.eintragSpeichern(st, Object.assign({ id: e.id }, neu), app().jetzt()).state;
        return tag.value && tag.value !== letzte && tag.value <= heute ? KU.haushalt.zuletzt(st, e.id, tag.value, app().jetzt()) : st;
      });
    };
    oeffne([ui().feld('Name', name), ui().feld('Zuletzt gemacht', tag),
      frueher.length ? h('p', { class: 'leise' }, 'Davor: ' + frueher.map(t => KU.zeit.datumLang(t)).join(' · ')) : null,
      abstand ? h('div', { class: 'feld' }, h('span', {}, 'Wie oft ungefähr?'), abstand.el) : null,
      ui().knoepfe('Speichern', ok, wegLink(e), h('button', { class: 'link', type: 'button', onclick: () => { schliesse(); KU.uiEintrag.formular(e); } }, 'Mehr'))], e.titel);
  }

  function neuFenster(titel = '', tage = 91) {
    const t = h('input', { type: 'text', value: titel, placeholder: 'z. B. Vorhänge waschen' });
    const tag = h('input', { type: 'date', max: app().heute() });
    const abstand = ui().wahlFeld(KU.haushalt.ABSTAENDE, tage);
    const fehler = h('div', { class: 'fehler', 'aria-live': 'polite' });
    const ok = () => {
      if (!t.value.trim()) { fehler.textContent = 'Wie soll es heißen?'; return; }
      schliesse();
      app().aendern(st => KU.haushalt.neu(st, { titel: t.value.trim(), alleTage: abstand.wert(), tag: tag.value || null }, app().jetzt()));
    };
    oeffne([ui().feld('Was', t), ui().feld('Zuletzt gemacht (falls du es weißt)', tag), h('div', { class: 'feld' }, h('span', {}, 'Wie oft ungefähr?'), abstand.el), fehler, ui().knoepfe('Speichern', ok, titel ? wegLink({ titel, alleTage: tage }) : null)], titel || 'Neu im Haushalt');
  }

  // Eine Zeile am Notizbrett: Name und Datumsfeld. Leer heißt nur, dass noch nichts eingetragen ist
  function zeile(x) {
    const e = x.eintrag, titel = e ? e.titel : x.titel, heute = app().heute(), alt = x.letzte || '';
    const feld = h('input', { type: 'date', value: alt, max: heute, class: alt ? '' : 'leer', 'aria-label': titel + ': zuletzt gemacht am', onchange: () => {
      const tag = feld.value;
      if (tag === alt || (tag && (tag < '2000' || tag > heute))) return;
      app().aendern(st => (e ? KU.haushalt.zuletzt(st, e.id, tag || null, app().jetzt()) : KU.haushalt.neu(st, { titel, alleTage: x.alleTage, tag }, app().jetzt())));
    } });
    return h('div', { class: 'brett-zeile' + (x.stand === 'dran' ? ' dran' : '') },
      h('button', { class: 'brett-name', onclick: () => (e ? fenster(e) : neuFenster(titel, x.alleTage)) }, titel, alt ? h('small', {}, KU.haushalt.vorText(x.vor) + (x.stand === 'dran' ? ' · darf mal wieder' : '')) : null), feld);
  }
  const zettel = (titel, liste) => (liste.length ? h('section', { class: 'brett-zettel' }, h('h3', {}, titel), h('div', { class: 'brett-liste' }, liste.map(zeile))) : null);
  const alltagZeile = x => {
    const e = x.eintrag, heute = x.letzte === app().heute();
    return h('div', { class: 'plan-zeile', style: { '--f': 'var(--' + KU.tracker.farbe(app().state, e) + ')' } },
      h('button', { class: 'kreis-knopf klein' + (heute ? ' an' : ''), 'aria-label': (heute ? 'Doch nicht heute: ' : 'Heute gemacht: ') + e.titel, onclick: () => heuteGemacht(e) }, heute ? '✓' : ''),
      h('button', { class: 'plan-titel', onclick: () => fenster(e) }, e.titel, h('small', {}, KU.haushalt.vorText(x.vor) + ' · ' + KU.haushalt.abstandText(e.alleTage))));
  };

  function render(el) {
    const b = KU.haushalt.brett(app().state, app().heute());
    el.append(ui().kopf('Haushalt', h('button', { class: 'knopf haupt', onclick: () => neuFenster() }, '＋ Hinzufügen')), h('p', { class: 'leise' }, 'Wann war es zuletzt dran? Tippe auf einen Namen, um etwas zu ändern oder zu löschen.'),
      h('div', { class: 'brett' }, zettel('Mehrmals im Jahr', b.oefter), h('div', {}, zettel('Einmal im Jahr', b.jahr),
        b.alltag.length ? h('details', { class: 'karte ideen-karte', open: alltagAuf, ontoggle: ev => { alltagAuf = ev.target.open; } }, h('summary', {}, 'Im Alltag'), b.alltag.map(alltagZeile)) : null)));
  }

  root.KU.uiHaushalt = { render, fenster, heuteGemacht };
})(typeof globalThis !== 'undefined' ? globalThis : this);
