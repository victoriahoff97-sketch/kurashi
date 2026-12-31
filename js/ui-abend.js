// Abendritual: Stimmung + Ort, was heute geschafft ist, Frosch, „Kam noch etwas dazu?“, Kreise ausmalen.
(function (root) {
  const KU = root.KU;
  const { h, farbStil, frageZahl } = KU.dom;
  const ORTE = [['buero', 'Büro'], ['zuhause', 'Homeoffice'], ['frei', 'frei']];
  const STIMMUNG = ['schwer', 'zäh', 'okay', 'gut', 'super'];

  const app = () => KU.app;

  function nachtragen(e, tag) {
    const fertig = (opt = {}) => app().aendern(s => KU.daten.erledigen(s, e.id, app().jetzt(), opt));
    if (e.menge) frageZahl('Wie viele ' + e.menge + '?', n => fertig({ menge: n }));
    else fertig();
  }

  function render(el) {
    const s = app().state;
    const tag = app().heute();
    const t = s.tage[tag] || {};
    const ort = t.ort || KU.ruhe.ortVorschlag(s, tag); // Vorauswahl: wie zuletzt am selben Wochentag
    const a = KU.tracker.abend(s, tag);
    const notiere = felder => app().aendern(st => KU.daten.tagNotieren(st, tag, felder, app().jetzt()));

    el.append(h('div', { class: 'leise' }, 'Tag abschließen'), h('h1', { class: 'tag-titel' }, 'Dein ' + KU.zeit.wochentagName(tag)));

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

    // Tägliches für den Abend: hier oder auf Heute antippen, es ist derselbe Haken
    // Was man erst jetzt weiß (Schritte, Süßigkeiten), wird gefragt; nochmal antippen nimmt die Antwort zurück
    const abends = KU.wieder.istKrank(s, tag) ? [] : KU.fest.amAbend(s, tag), tun = abends.filter(x => !KU.fest.istFrage(x.eintrag)), fragen = abends.filter(x => KU.fest.istFrage(x.eintrag));
    const frage = ({ eintrag: e }) => {
      const da = KU.fest.antwort(s, tag, e.id), f = KU.tracker.farbe(s, e), text = KU.fest.frage(e);
      return h('div', { class: 'abend-frage', role: 'group', 'aria-label': text, style: { '--f': 'var(--' + f + ')', '--f-soft': 'var(--' + f + '-soft)' } }, h('span', {}, text),
        [[true, 'Ja'], [false, 'Nein']].map(([w, name]) => h('button', { class: 'abend-antwort' + (da === w ? ' an' : ''), 'aria-pressed': String(da === w), onclick: () => app().aendern(st => KU.fest.antworten(st, tag, e.id, da === w ? null : w, app().jetzt())) }, name)));
    };
    if (abends.length) el.append(h('div', { class: 'karte' }, h('h3', {}, 'Hat das heute geklappt?'), fragen.map(frage),
      !tun.length ? null : h('div', { class: 'kleine-reihe abends', role: 'group', 'aria-label': 'Heute Abend' }, tun.map(({ eintrag: e, an }) => {
        const f = KU.tracker.farbe(s, e);
        return h('button', { class: 'kleiner-haken' + (an ? ' an' : ''), 'aria-pressed': String(an), style: { '--f': 'var(--' + f + ')', '--f-soft': 'var(--' + f + '-soft)' },
          onclick: () => app().aendern(st => (an ? KU.daten.rueckgaengig(st, e.id, tag, app().jetzt()) : KU.daten.erledigen(st, e.id, app().jetzt()))) },
        h('span', { class: 'kreis-knopf klein', 'aria-hidden': 'true' }, an ? '✓' : ''), e.kurz || e.titel);
      }))));

    el.append(h('div', { class: 'karte' },
      h('h3', {}, 'Heute geschafft'),
      a.erledigt.length
        ? h('div', { class: 'chips' }, a.erledigt.map(e => h('span', { class: 'chip', style: farbStil(e.farbe) }, '✓ ', e.titel)))
        : h('p', { class: 'leise' }, 'Heute stand nichts an. Auch das ist ein guter Tag.')));

    el.append(...KU.uiSport.frageKarten(tag));

    if (a.frosch) {
      el.append(h('div', { class: 'karte-zeile frosch' },
        h('div', { class: 'zeile-text' }, h('div', {}, 'Frosch: ', a.frosch.titel),
          h('div', { class: 'unter' }, 'gefühlt ' + a.frosch.gefuehltMin + ' Min · echt ' + a.frosch.echtMin + ' Min'))));
    }

    el.append(h('div', { class: 'karte' },
      h('h3', {}, 'Kam noch etwas dazu?'),
      h('div', { class: 'chips' },
        a.nachtragen.filter(e => !abends.some(x => x.eintrag.id === e.id)).map(e => h('button', { class: 'chip leer', style: farbStil(KU.tracker.farbe(s, e)), onclick: () => nachtragen(e, tag) }, e.kurz || e.titel)),
        h('button', { class: 'chip leer', onclick: () => KU.uiHeute.auchGemacht(tag) }, '＋ anderes'))));

    const packen = KU.uiTag.packKarte(tag);
    if (packen) el.append(packen);

    el.append(KU.uiRuhe.kopfLeeren(tag), KU.uiAtem.karte(tag));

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
      offen.length && offen.length <= 2 ? h('p', { class: 'leise' }, 'Noch offen: ' + offen.join(', ') + '. Eine Kleinigkeit genügt.') : null,
      h('p', { class: 'leise' }, 'Morgen: Reihe mit ' + a.morgenGroesse + ' Karten'),
      h('a', { class: 'knopf', href: '#/monat' }, 'Zum Monat')));
  }

  root.KU.uiAbend = { render };
})(typeof globalThis !== 'undefined' ? globalThis : this);
