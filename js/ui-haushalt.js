// Haushalt (#/haushalt): was wann zuletzt gemacht wurde. Ein Kreis trägt heute ein, der Titel öffnet Datum und Abstand.
(function (root) {
  const KU = root.KU;
  const { h, oeffne, schliesse, melde } = KU.dom;
  const app = () => KU.app;
  const ui = () => KU.uiSeiten;
  const offen = new Set();
  const VIELE = 8;

  function heuteGemacht(e) {
    const tag = app().heute();
    if (KU.rhythmus.heuteErledigt(app().state, e.id, tag)) return app().aendern(st => KU.daten.rueckgaengig(st, e.id, tag, app().jetzt()));
    app().aendern(st => KU.reihe.unterErledigen(st, e.id, app().jetzt()));
    melde('Eingetragen für heute');
  }

  function fenster(e) {
    const s = app().state, letzte = KU.rhythmus.letzte(s, e.id), heute = app().heute();
    const tag = h('input', { type: 'date', value: letzte || '', max: heute });
    const stufen = KU.haushalt.ABSTAENDE.some(([n]) => n === e.alleTage) || !e.alleTage ? KU.haushalt.ABSTAENDE : [[e.alleTage, KU.haushalt.abstandText(e.alleTage)], ...KU.haushalt.ABSTAENDE];
    const abstand = e.turnus ? null : ui().wahlFeld(stufen, e.alleTage);
    const frueher = KU.daten.erledigungen(s).filter(x => x.eintragId === e.id).map(x => x.tag).sort().reverse().slice(1, 5);
    const ok = () => {
      schliesse();
      app().aendern(st => {
        if (abstand && abstand.wert() !== e.alleTage) st = KU.daten.eintragSpeichern(st, { id: e.id, alleTage: abstand.wert() }, app().jetzt()).state;
        return tag.value && tag.value !== letzte && tag.value <= heute ? KU.haushalt.zuletzt(st, e.id, tag.value, app().jetzt()) : st;
      });
    };
    oeffne([ui().feld('Zuletzt gemacht', tag),
      frueher.length ? h('p', { class: 'leise' }, 'Davor: ' + frueher.map(t => KU.zeit.datumLang(t)).join(' · ')) : null,
      abstand ? h('div', { class: 'feld' }, h('span', {}, 'Wie oft ungefähr?'), abstand.el) : null,
      ui().knoepfe('Speichern', ok, h('button', { class: 'link', type: 'button', onclick: () => { schliesse(); KU.uiEintrag.formular(e); } }, 'Alles bearbeiten'))], e.titel);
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
    oeffne([ui().feld('Was', t), ui().feld('Zuletzt gemacht (falls du es weißt)', tag), h('div', { class: 'feld' }, h('span', {}, 'Wie oft ungefähr?'), abstand.el), fehler, ui().knoepfe('Speichern', ok)], 'Neu im Haushalt');
  }

  function wieder(x) {
    if (!x.naechstes || x.stand !== 'zeit') return null;
    const n = KU.zeit.abstand(app().heute(), x.naechstes);
    return n < 1 ? null : n === 1 ? 'morgen' : n < 14 ? 'in ' + n + ' Tagen' : n < 60 ? 'in ' + Math.round(n / 7) + ' Wochen' : 'im ' + KU.zeit.monatName(x.naechstes);
  }

  function zeile(x) {
    const e = x.eintrag, heute = x.letzte === app().heute(), w = wieder(x);
    return h('div', { class: 'plan-zeile', style: { '--f': 'var(--' + KU.tracker.farbe(app().state, e) + ')' } },
      h('button', { class: 'kreis-knopf klein' + (heute ? ' an' : ''), 'aria-label': (heute ? 'Doch nicht heute: ' : 'Heute gemacht: ') + e.titel, onclick: () => heuteGemacht(e) }, heute ? '✓' : ''),
      h('button', { class: 'plan-titel', onclick: () => fenster(e) }, e.titel, h('small', {}, KU.haushalt.vorText(x.vor) + ' · ' + (e.turnus ? KU.turnus.text(e.turnus) : KU.haushalt.abstandText(e.alleTage)))),
      w ? h('span', { class: 'leise wieder' }, w) : null);
  }

  function block(id, titel, liste, zu) {
    if (!liste.length) return null;
    const auf = offen.has(id), zeigen = auf ? liste : liste.slice(0, zu ? 0 : VIELE), rest = liste.length - zeigen.length;
    return ui().karte(titel, zeigen.map(zeile), rest || auf && liste.length > (zu ? 0 : VIELE)
      ? h('button', { class: 'link', 'aria-expanded': String(auf), onclick: () => { auf ? offen.delete(id) : offen.add(id); app().zeichnen(); } }, auf ? 'Weniger zeigen' : zu ? liste.length + ' anzeigen' : rest + ' weitere') : null);
  }

  function render(el) {
    const u = KU.haushalt.uebersicht(app().state, app().heute()), ideen = KU.haushalt.ideen(app().state).slice(0, 6);
    const nichts = !u.dran.length && !u.zeit.length && !u.nie.length && !u.alltag.length;
    el.append(ui().kopf('Haushalt', h('button', { class: 'knopf haupt', onclick: () => neuFenster() }, '＋ Hinzufügen')),
      h('p', { class: 'leise' }, 'Was wann zuletzt dran war. Der Kreis trägt heute ein, der Name öffnet ein anderes Datum.'),
      ui().spalten(
        [block('dran', 'Wieder an der Reihe', u.dran) || (nichts ? null : ui().karte('Wieder an der Reihe', h('p', { class: 'leise' }, 'Gerade ist alles in Ordnung.'))), block('nie', 'Noch ohne Datum', u.nie)],
        [block('zeit', 'Hat noch Zeit', u.zeit), block('alltag', 'Im Alltag', u.alltag, true),
          ideen.length ? h('details', { class: 'karte ideen-karte', open: root.matchMedia('(min-width: 900px)').matches }, h('summary', {}, 'Vorschläge'), h('div', { class: 'wahl-chips' }, ideen.map(([t, n]) => h('button', { class: 'wahl-chip vorschlag', 'aria-pressed': 'false', onclick: () => neuFenster(t, n) }, '＋ ' + t)))) : null]));
  }

  root.KU.uiHaushalt = { render };
})(typeof globalThis !== 'undefined' ? globalThis : this);
