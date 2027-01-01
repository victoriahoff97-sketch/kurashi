// Monatsseite im Bullet-Journal-Stil: Punkt-Tracker (immer Kreise), Monatsziele, Jahresziele.
(function (root) {
  const KU = root.KU;
  const { h, oeffne, schliesse } = KU.dom;
  let gezeigt = null; // 'YYYY-MM', null = aktueller Monat

  const app = () => KU.app;

  // Auswertung eines Bereichs: Anzahl im Monat + zuletzt, ohne leere Felder
  const offen = new Set(); // aufgeklappte Bereiche (nur für diese Sitzung)

  // zeitraum: 'YYYY-MM' oder 'YYYY'; tage = an wie vielen Tagen im Bereich etwas war
  function rueckblick(r, zeitraum, tage) {
    const liste = KU.tracker.bereichRueckblick(app().state, r.id, zeitraum);
    const heute = app().heute();
    const wann = t => { if (!t) return 'noch nie'; const d = KU.zeit.abstand(t, heute); return d === 0 ? 'heute' : d === 1 ? 'gestern' : 'vor ' + d + ' Tagen'; };
    const zahl = n => String(n).replace('.', ',');
    const wo = zeitraum.length === 4 ? (zeitraum === heute.slice(0, 4) ? 'bisher in ' : 'in ') + zeitraum : 'im ' + KU.zeit.monatName(zeitraum);
    KU.dom.oeffne(h('div', { class: 'rueckblick', style: { '--f': 'var(--' + r.farbe + ')' } },
      h('p', { class: 'leise' }, tage + (tage === 1 ? ' Tag ' : ' Tage ') + wo + ' etwas dafür getan.'),
      liste.length ? h('div', { class: 'rb-liste' }, liste.map(x => h('div', { class: 'rb-zeile' + (x.anzahl ? '' : ' still') },
        h('span', { class: 'rb-titel' }, x.titel, x.summe ? h('span', { class: 'rb-summe' }, zahl(x.summe) + ' ' + x.einheit) : null),
        h('span', { class: 'rb-anzahl' }, x.anzahl ? x.anzahl + '×' : ''),
        h('span', { class: 'rb-wann' }, wann(x.zuletzt))))) : h('p', { class: 'leise' }, 'Hier ist noch nichts angelegt.')), r.name);
  }

  function balken(farbe, anteil, text) {
    return [h('div', { class: 'balken' }, h('div', { style: { width: Math.round(anteil * 100) + '%', background: 'var(--' + farbe + ')' } })), h('span', { class: 'balken-text' }, text)];
  }

  function monatszielFormular(monat, ziel) {
    const s = app().state;
    const z = Object.assign({ art: 'haken', ziel: '', einheit: '' }, ziel);
    const titel = h('input', { type: 'text', value: z.titel || '', placeholder: 'z. B. Kurzurlaub planen' });
    const bereich = h('select', {}, [['', 'ohne Bereich'], ...s.einstellungen.bereiche.map(b => [b.id, b.name])]
      .map(([v, t]) => h('option', { value: v, selected: v === (z.bereich || '') }, t)));
    const art = h('select', {}, [['haken', 'Einmal abhaken (z. B. ein Buch)'], ['tage', 'An … Tagen erledigt'], ['menge', 'Menge zusammenzählen (z. B. km)'], ['zahl', 'Selbst mitzählen mit ＋1 (z. B. Sätze)']]
      .map(([v, t]) => h('option', { value: v, selected: v === z.art }, t)));
    const eintraege = s.eintraege.filter(e => e.aktiv && e.art === 'gewohnheit');
    const eintrag = h('select', {}, eintraege.map(e => h('option', { value: e.id, selected: e.id === z.eintragId }, e.titel)));
    const zahl = h('input', { type: 'number', min: '1', value: z.ziel || '', placeholder: 'z. B. 20' });
    const einheit = h('input', { type: 'text', value: z.einheit || '', placeholder: 'z. B. Tage, km, Sätze' });
    const schon = z.art === 'zahl' ? KU.monatsziele.stand(s, monat, z).wert : 0;
    const bisher = h('input', { type: 'number', min: '0', step: '1', inputmode: 'numeric', value: String(schon) });
    const welche = h('label', { class: 'feld' }, h('span', {}, 'Welche Gewohnheit zählt?'), eintrag), bisherFeld = h('label', { class: 'feld' }, h('span', {}, 'Schon geschafft'), bisher);
    const extra = h('div', {}, welche, bisherFeld,
      h('div', { class: 'feld-reihe' }, h('label', { class: 'feld' }, h('span', {}, 'Ziel'), zahl), h('label', { class: 'feld' }, h('span', {}, 'Einheit'), einheit)));
    const zeigen = () => { extra.style.display = art.value === 'haken' ? 'none' : ''; welche.style.display = art.value === 'zahl' ? 'none' : ''; bisherFeld.style.display = art.value === 'zahl' ? '' : 'none'; };
    art.addEventListener('change', zeigen); zeigen();
    const fehler = h('div', { class: 'fehler' });
    const speichern = () => {
      if (!titel.value.trim()) { fehler.textContent = 'Bitte einen Titel eingeben.'; return; }
      const felder = { id: z.id, titel: titel.value.trim(), art: art.value, bereich: bereich.value || null };
      if (art.value !== 'haken') {
        if (art.value !== 'zahl' && !eintraege.length) { fehler.textContent = 'Lege zuerst eine Gewohnheit an, die mitzählt.'; return; }
        const n = Number(zahl.value);
        if (!(n > 0)) { fehler.textContent = 'Bitte eine Zielzahl eingeben.'; return; }
        Object.assign(felder, { eintragId: art.value === 'zahl' ? null : eintrag.value, ziel: n, einheit: einheit.value.trim() });
      }
      const jetztSchon = Math.max(0, Math.round(Number(bisher.value) || 0));
      app().aendern(st => {
        const r = KU.monatsziele.speichern(st, monat, felder, app().jetzt());
        return felder.art === 'zahl' ? KU.monatsziele.zaehlen(r.state, monat, r.id, jetztSchon - schon, app().heute(), app().jetzt()) : r.state;
      });
      schliesse();
    };
    oeffne([h('label', { class: 'feld' }, h('span', {}, 'Was willst du im ' + KU.zeit.monatName(monat) + ' schaffen?'), titel),
      h('label', { class: 'feld' }, h('span', {}, 'Bereich'), bereich),
      h('label', { class: 'feld' }, h('span', {}, 'Wie wird gezählt?'), art), extra, fehler,
      h('div', { class: 'reihe-knoepfe' },
        z.id ? h('button', { class: 'link', onclick: () => { app().aendern(st => KU.monatsziele.loeschen(st, monat, z.id, app().jetzt())); schliesse(); } }, 'Entfernen') : null,
        h('button', { class: 'knopf', onclick: schliesse }, 'Abbrechen'),
        h('button', { class: 'knopf haupt', onclick: speichern }, 'Speichern'))], z.id ? 'Monatsziel' : 'Neues Monatsziel');
  }

  // Eins dazu, mit Rückgängig
  function plusEins(monat, z) {
    const tun = n => app().aendern(x => KU.monatsziele.zaehlen(x, monat, z.id, n, app().heute(), app().jetzt()));
    tun(1);
    const neu = KU.monatsziele.liste(app().state, monat).find(x => x.id === z.id), st = KU.monatsziele.stand(app().state, monat, neu);
    KU.dom.melde((st.fertig ? 'Geschafft: ' : '') + st.wert + ' von ' + st.ziel + (z.einheit ? ' ' + z.einheit : ''), ['Rückgängig', () => tun(-1)]);
  }

  function render(el) {
    const s = app().state;
    const heute = app().heute();
    const monat = gezeigt || KU.zeit.monat(heute);
    const tage = KU.zeit.tageImMonat(monat);
    const imMonat = monat === KU.zeit.monat(heute);
    const blaettern = n => {
      const [j, m] = monat.split('-').map(Number);
      const d = new Date(j, m - 1 + n, 1);
      gezeigt = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
      if (gezeigt === KU.zeit.monat(heute)) gezeigt = null;
      app().zeichnen();
    };

    el.append(h('div', { class: 'monat-kopf' },
      h('div', {},
        h('div', { class: 'monat-titel' }, h('button', { class: 'pfeil', 'aria-label': 'Monat zurück', onclick: () => blaettern(-1) }, '‹'),
          KU.zeit.monatName(monat), h('button', { class: 'pfeil', 'aria-label': 'Monat vor', onclick: () => blaettern(1) }, '›'))),
      imMonat ? h('span', { class: 'plakette' }, 'Tag ' + Number(heute.slice(8, 10))) : null));

    // Eine Zeile pro Alltagsbereich; antippen klappt seine Gewohnheiten auf
    const raster = KU.tracker.bereichsMonat(s, monat, heute);
    const kreisSpans = (zustaende, farbe) => h('div', { class: 'tr-kreise' }, zustaende.map((z, i) => h('span', {
      class: 'tr-kreis ' + z + (imMonat && tage[i] === heute ? ' heute' : ''),
      style: z === 'voll' || z === 'mini' ? { '--f': 'var(--' + farbe + ')' } : null, title: tage[i],
    })));
    const tracker = h('div', { class: 'karte tracker', style: { '--tage': tage.length } },
      h('div', { class: 'tr-zeile kopf' }, h('span', { class: 'tr-name' }, h('button', { class: 'tr-neu', 'aria-label': 'Neue Gewohnheit', title: 'Neue Gewohnheit', onclick: () => KU.uiEintrag.neueGewohnheit() }, '＋')),
        h('div', { class: 'tr-kreise' }, tage.map((t, i) => h('span', { class: 'tr-zahl' }, (i === 0 || (i + 1) % 5 === 0) ? i + 1 : ''))), h('span', { class: 'tr-anz' })));
    if (!raster.length) tracker.append(h('p', { class: 'leise' }, 'Noch keine Bereiche mit Kreisen.'));
    for (const r of raster) {
      tracker.append(h('button', { class: 'tr-zeile bereich-zeile', title: 'Auswertung ' + r.name, onclick: () => rueckblick(r, monat, r.tage.filter(z => z === 'voll' || z === 'mini').length) },
        h('span', { class: 'tr-name' }, r.gewohnheiten.length ? h('span', { class: 'tr-pfeil' + (offen.has(r.id) ? ' auf' : ''), role: 'button', 'aria-label': (offen.has(r.id) ? 'Einklappen' : 'Gewohnheiten zeigen'),
          onclick: ev => { ev.stopPropagation(); offen.has(r.id) ? offen.delete(r.id) : offen.add(r.id); KU.app.zeichnen(); } }, '▸') : h('span', { class: 'tr-pfeil leer', 'aria-hidden': 'true' }), r.name), kreisSpans(r.tage, r.farbe), h('span', { class: 'tr-anz' }, r.tage.filter(z => z === 'voll' || z === 'mini').length || '')));
      if (offen.has(r.id)) for (const g of r.gewohnheiten) tracker.append(h('div', { class: 'tr-zeile unter-zeile-tr' }, h('span', { class: 'tr-name', title: g.titel }, g.titel), kreisSpans(g.tage, r.farbe), h('span', { class: 'tr-anz' }, g.anzahl || '')));
    }
    tracker.append(h('p', { class: 'leise klein tr-hinweis' }, 'Ein Kreis je Tag. ▸ zeigt die Gewohnheiten.'));
    el.append(tracker);

    const mz = KU.monatsziele.liste(s, monat);
    el.append(h('div', { class: 'karte' },
      h('h3', {}, 'Dieser Monat', h('button', { class: 'knopf klein', 'aria-label': 'Neues Monatsziel', onclick: () => monatszielFormular(monat) }, '＋')),
      mz.length ? mz.map(z => {
        const st = KU.monatsziele.stand(s, monat, z);
        if (z.art === 'haken') {
          return h('div', { class: 'ziel-zeile' },
            h('button', { class: 'kreis-knopf' + (st.fertig ? ' an' : ''), style: { color: 'var(--' + ((s.einstellungen.bereiche.find(b => b.id === z.bereich) || {}).farbe || 'thema') + ')' }, 'aria-label': st.fertig ? 'Doch offen' : 'Geschafft',
              onclick: () => app().aendern(x => KU.monatsziele.abhaken(x, monat, z.id, heute, app().jetzt())) }, st.fertig ? '✓' : ''),
            h('button', { class: 'ziel-name link-los', onclick: () => monatszielFormular(monat, z) }, z.titel));
        }
        const bf = (s.einstellungen.bereiche.find(b => b.id === z.bereich) || {}).farbe;
        return h('div', { class: 'ziel-zeile' + (z.art === 'zahl' ? ' zaehlt' : ''), style: { '--f': 'var(--' + (bf || 'thema') + ')' } }, h('button', { class: 'ziel-name link-los', onclick: () => monatszielFormular(monat, z) }, z.titel), ...balken(st.fertig ? 'matcha' : bf || 'thema', st.anteil, st.text),
          z.art === 'zahl' ? h('button', { class: 'ziel-plus', 'aria-label': 'Eins mehr: ' + z.titel, onclick: () => plusEins(monat, z) }, '＋') : null);
      }) : h('p', { class: 'leise' }, 'Noch kein Ziel für diesen Monat.')));

    el.append(h('div', { class: 'legende leise' }, h('span', {}, h('span', { class: 'tr-kreis voll', style: { '--f': 'var(--thema)' } }), ' geschafft'),
        h('span', {}, h('span', { class: 'tr-kreis mini', style: { '--f': 'var(--thema)' } }), ' Mini-Tag')));
  }

  root.KU.uiMonat = { render, plusEins, monatszielFormular, rueckblick };
})(typeof globalThis !== 'undefined' ? globalThis : this);
