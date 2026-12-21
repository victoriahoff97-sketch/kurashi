// Jahr: die Ziele 2027 (Balken, Schritte antippen, Sparstand eintragen).
(function (root) {
  const KU = root.KU;
  const { h } = KU.dom;
  const app = () => KU.app;

  function balken(farbe, anteil, text) {
    return [h('div', { class: 'balken' }, h('div', { style: { width: Math.round(anteil * 100) + '%', background: 'var(--' + farbe + ')' } })), h('span', { class: 'balken-text' }, text)];
  }

  function render(el) {
    const s = app().state;
    el.append(h('div', { class: 'leise' }, 'Jahr'), h('h1', { class: 'tag-titel' }, '2027'));
    const ziele = s.ziele.filter(z => z.aktiv);
    if (!ziele.length) el.append(h('p', { class: 'leise' }, 'Noch keine Jahresziele.'));
    if (ziele.length) {
      el.append(h('div', { class: 'karte ziele-jahr' }, h('h3', {}, 'Ziele 2027'),
        ziele.map(z => {
          const st = KU.ziele.stand(s, z);
          const b = s.einstellungen.bereiche.find(x => x.id === z.bereich);
          // Teilschritte als geteilter Balken: antippen = geschafft, nochmal = zurück
          const seg = KU.ziele.segmente(s, z);
          const farbe = b ? b.farbe : 'cha';
          if (seg) {
            const naechstes = z.mass.art === 'schritte' ? seg.find(x => x.id && !x.fertig) : null;
            return h('div', { class: 'ziel-zeile mit-segmenten' }, h('span', { class: 'ziel-name' }, z.titel),
              h('div', { class: 'segmente', style: { '--f': 'var(--' + farbe + ')' } }, seg.map((x, i) => h('button', {
                class: 'seg' + (x.fertig ? ' an' : '') + (x.id ? '' : ' still'), title: x.titel, 'aria-label': x.titel + (x.fertig ? ' – geschafft, antippen zum Zurücknehmen' : ''),
                disabled: !x.id, onclick: () => { app().aendern(y => KU.ziele.umschalten(y, z, i, app().jetzt())); KU.dom.melde(x.fertig ? x.titel + ' zurückgenommen' : '✓ ' + x.titel); },
              }))),
              h('span', { class: 'balken-text' }, st.text),
              z.mass.art === 'schritte' && seg.length <= 6 && seg.every(x => x.id)
                ? h('div', { class: 'seg-namen' }, seg.map((x, i) => h('button', { class: 'seg-name' + (x.fertig ? ' an' : ''), onclick: () => { app().aendern(y => KU.ziele.umschalten(y, z, i, app().jetzt())); KU.dom.melde(x.fertig ? x.titel + ' zurückgenommen' : '✓ ' + x.titel); } }, (x.fertig ? '✓ ' : '○ ') + x.titel)))
                : naechstes ? h('div', { class: 'seg-naechstes leise' }, 'Als Nächstes: ' + naechstes.titel) : null);
          }
          // Sparziel: Stand eintragen; Zähler (z. B. Buchclub) hier antippen
          if (z.mass.art === 'kontostand') {
            const k = z.kontostand;
            return h('div', { class: 'ziel-zeile' }, h('span', { class: 'ziel-name' }, z.titel), ...balken(farbe, st.anteil, st.text),
              h('div', { class: 'zaehler-knoepfe' }, h('button', { class: 'link zaehler', onclick: () => KU.dom.frageZahl('Wie viel ist gerade in der ' + z.titel.replace(/\s*[\d.,]+\s*€?\s*$/, '') + '? (€)', n => app().aendern(y => KU.ziele.kontostandSetzen(y, z.id, n, app().jetzt()))) },
                '＋ Stand eintragen'), k ? h('span', { class: 'leise klein' }, ' zuletzt am ' + k.tag.slice(8, 10) + '.' + k.tag.slice(5, 7) + '.') : null));
          }
          const zaehler = s.eintraege.filter(x => x.aktiv && x.zaehler && x.zielId === z.id && x.art !== 'schritt');
          const knopf = zaehler.length ? h('div', { class: 'zaehler-knoepfe' }, zaehler.map(x => h('button', { class: 'link zaehler', onclick: () => app().aendern(y => KU.daten.erledigen(y, x.id, app().jetzt())) }, '＋ ' + x.titel))) : null;
          return h('div', { class: 'ziel-zeile' }, h('span', { class: 'ziel-name' }, z.titel), ...balken(farbe, st.anteil, st.text), knopf);
        })));
    }

  }

  root.KU.uiJahr = { render };
})(typeof globalThis !== 'undefined' ? globalThis : this);
