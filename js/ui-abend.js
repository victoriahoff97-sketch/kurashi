// Abendritual: Stimmung + Ort, was heute geschafft ist, Frosch, „Noch was passiert?“, Kreise ausmalen.
(function (root) {
  const KU = root.KU;
  const { h, farbStil, frageZahl } = KU.dom;
  const ORTE = [['buero', 'Büro'], ['zuhause', 'Zuhause'], ['frei', 'frei']];
  const STIMMUNG = ['schwer', 'zäh', 'okay', 'gut', 'super'];

  const app = () => KU.app;

  // Vorauswahl: zuletzt gewählter Ort am selben Wochentag
  function ortVorschlag(state, tag) {
    for (let i = 7; i <= 56; i += 7) {
      const t = state.tage[KU.zeit.plusTage(tag, -i)];
      if (t && t.ort) return t.ort;
    }
    return null;
  }

  function nachtragen(e, tag) {
    const fertig = (opt = {}) => app().aendern(s => KU.daten.erledigen(s, e.id, app().jetzt(), opt));
    if (e.menge) frageZahl('Wie viele ' + e.menge + '?', n => fertig({ menge: n }));
    else fertig();
  }

  function render(el) {
    const s = app().state;
    const tag = app().heute();
    const t = s.tage[tag] || {};
    const ort = t.ort || ortVorschlag(s, tag);
    const a = KU.tracker.abend(s, tag);
    const notiere = felder => app().aendern(st => KU.daten.tagNotieren(st, tag, felder, app().jetzt()));

    el.append(h('div', { class: 'leise' }, 'Abendritual'), h('h1', { class: 'tag-titel' }, 'Dein ' + KU.zeit.wochentagName(tag)));

    el.append(h('div', { class: 'karte' },
      h('h3', {}, 'Wie war der Tag?'),
      h('div', { class: 'stimmung' }, STIMMUNG.map((name, i) => h('button', {
        class: 'stimmung-kreis s' + (i + 1) + (t.stimmung === i + 1 ? ' an' : ''), 'aria-label': name, title: name,
        onclick: () => notiere({ stimmung: t.stimmung === i + 1 ? null : i + 1, ort: t.ort || ort }),
      }))),
      h('div', { class: 'stimmung-text leise' }, h('span', {}, 'schwer'), h('span', {}, 'super')),
      h('div', { class: 'orte' }, ORTE.map(([id, name]) => h('button', {
        class: 'ort' + (ort === id ? ' an' : '') + (ort === id && !t.ort ? ' vorschlag' : ''),
        onclick: () => notiere({ ort: id }),
      }, name)))));

    el.append(h('div', { class: 'karte' },
      h('h3', {}, 'Heute geschafft'),
      a.erledigt.length
        ? h('div', { class: 'chips' }, a.erledigt.map(e => h('span', { class: 'chip', style: farbStil(e.farbe) }, '✓ ', e.titel)))
        : h('p', { class: 'leise' }, 'Heute war nichts in der Reihe dran. Das ist auch ein Tag.')));

    el.append(...KU.uiSport.frageKarten(tag));

    if (a.frosch) {
      el.append(h('div', { class: 'karte-zeile frosch' },
        h('div', { class: 'zeile-text' }, h('div', {}, 'Frosch: ', a.frosch.titel),
          h('div', { class: 'unter' }, 'gefühlt ' + a.frosch.gefuehltMin + ' Min · echt ' + a.frosch.echtMin + ' Min'))));
    }

    el.append(h('div', { class: 'karte' },
      h('h3', {}, 'Noch was passiert?'),
      h('div', { class: 'chips' },
        a.nachtragen.map(e => h('button', { class: 'chip leer', style: farbStil(KU.tracker.farbe(s, e)), onclick: () => nachtragen(e, tag) }, e.kurz || e.titel)),
        h('button', { class: 'chip leer', onclick: () => KU.uiHeute.auchGemacht(tag) }, '＋ anderes'))));

    el.append(KU.uiRuhe.kopfLeeren(tag));

    // Ein Kreis pro Alltagsbereich: voll, sobald irgendetwas daraus passiert ist
    const kreise = KU.tracker.bereichsKreise(s, tag);
    const voll = kreise.filter(k => k.zustand !== 'leer').length;
    const offen = kreise.filter(k => k.zustand === 'leer').map(k => k.name);
    el.append(h('div', { class: 'karte abschluss' },
      h('div', { class: 'ausmalen bereiche-kreise' }, kreise.map((k, i) => h('div', { class: 'kreis-mit-name' + (k.zustand !== 'leer' ? ' ist-voll' : '') },
        h('span', {
          class: 'tr-kreis ' + (k.zustand === 'voll' ? 'voll male' : k.zustand === 'mini' ? 'mini' : 'leer'),
          style: { '--f': 'var(--' + k.farbe + ')', animationDelay: (i * 0.12) + 's' },
        }),
        h('span', { class: 'kreis-name' }, k.name),
        h('span', { class: 'kreis-was' }, k.zustand === 'leer' ? 'noch offen' : k.was.slice(0, 2).join(', ') + (k.was.length > 2 ? ' …' : ''))))),
      h('p', { class: 'kreise-text' }, voll === kreise.length ? 'Alle ' + kreise.length + ' Bereiche – rund.' : voll + ' von ' + kreise.length + ' Bereichen'),
      offen.length && offen.length <= 2 ? h('p', { class: 'leise' }, 'Noch offen: ' + offen.join(', ') + '. Eine Kleinigkeit reicht.') : null,
      h('p', { class: 'leise' }, 'Morgen: Reihe mit ' + a.morgenGroesse + ' Karten'),
      h('a', { class: 'knopf', href: '#/monat' }, 'Zum Monat')));
  }

  root.KU.uiAbend = { render };
})(typeof globalThis !== 'undefined' ? globalThis : this);
