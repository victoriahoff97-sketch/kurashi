// Erleben (#/erleben): Restaurants und Cafés, Unternehmungen, Rezepte; alles mit Bild und dem Beitrag, aus dem es kommt.
(function (root) {
  const KU = root.KU;
  const { h, oeffne, schliesse } = KU.dom;
  const app = () => KU.app;
  const ui = () => KU.uiSeiten;
  const E = () => KU.erleben;
  const aendern = fn => app().aendern(st => fn(st, app().jetzt()));
  const ERST = 12, auf = new Set(), wahl = { suche: '', gang: '' };

  function fenster(x = {}) {
    const titel = h('input', { type: 'text', value: x.titel || '', placeholder: 'Name' }), wo = h('input', { type: 'text', value: x.wo || '', placeholder: 'z. B. Frankfurt' }), viertel = h('input', { type: 'text', value: x.viertel || '', placeholder: 'z. B. Nordend' }), notiz = h('textarea', { rows: '2' }, x.notiz || ''), fazit = x.gemacht ? h('textarea', { rows: '2', maxlength: '300', placeholder: 'Ein, zwei Sätze' }, x.fazit || '') : null, karte = x.id ? KU.filtern.kartenAdresse(x) : null;
    const gang = ui().wahlFeld(E().GAENGE, x.gang || 'herzhaft'), woFeld = h('div', { class: 'feld-reihe' }, ui().feld('Ort', wo), ui().feld('Stadtteil', viertel)), gangFeld = h('div', { class: 'feld' }, gang.el);
    const zeigen = s => { woFeld.hidden = s === 'rezept'; gangFeld.hidden = s !== 'rezept'; };
    const sorte = ui().wahlFeld(E().SORTEN, x.sorte || 'essen', false, zeigen), tag = x.gemacht ? h('input', { type: 'date', value: x.gemacht, max: app().heute() }) : null, fehler = h('div', { class: 'fehler', 'aria-live': 'polite' });
    zeigen(sorte.wert());
    const ok = () => {
      if (!titel.value.trim()) { fehler.textContent = 'Ein Name fehlt noch.'; return; }
      schliesse();
      const f = { art: 'erlebnis', titel: titel.value, sorte: sorte.wert(), wo: sorte.wert() === 'rezept' ? '' : wo.value.trim(), gang: sorte.wert() === 'rezept' ? gang.wert() : null, notiz: notiz.value.trim() };
      f.viertel = f.sorte === 'rezept' ? '' : viertel.value.trim();
      if (x.id && f.wo !== (x.wo || '')) f.adresse = null;
      if (fazit) f.fazit = fazit.value.trim();
      if (tag && tag.value) f.gemacht = tag.value;
      if (x.id) f.id = x.id;
      aendern((st, j) => KU.stuecke.speichern(st, f, j).state);
    };
    const wert = x.gemacht ? null : app().heute();
    oeffne([
      x.id ? h('div', { class: 'buch-kopf' }, h('div', { class: 'buch-kopf-bild' }, KU.uiCover.cover(x)), h('div', {}, x.wo ? h('p', { class: 'leise' }, [...new Set([x.wo, x.adresse, x.viertel].filter(Boolean))].join(' · ')) : null,
        karte ? h('a', { class: 'link', href: karte, target: '_blank', rel: 'noopener noreferrer' }, 'Auf der Karte zeigen') : null,
        (x.quelle || '').startsWith('https://') ? h('a', { class: 'link', href: x.quelle, target: '_blank', rel: 'noopener noreferrer' }, x.sorte === 'rezept' ? 'Rezept auf Instagram öffnen' : 'Beitrag auf Instagram ansehen') : null)) : null,
      x.id ? h('div', { class: 'buch-wege' }, h('button', { class: 'knopf' + (wert ? ' haupt' : ''), type: 'button', onclick: () => { schliesse(); aendern((st, j) => KU.was.abhaken(st, x.id, wert, j)); if (wert) KU.uiWas.bewerten(x); } }, wert ? 'Ausprobiert' : 'Doch noch nicht ausprobiert'),
        x.gemacht ? h('button', { class: 'knopf', type: 'button', onclick: () => KU.uiWas.bewerten(x) }, x.sterne ? '★'.repeat(x.sterne) : 'Bewerten') : null) : null,
      h('div', { 'data-ruhig': !!x.id }), ui().feld('Name', titel), h('div', { class: 'feld' }, sorte.el), woFeld, gangFeld, tag ? ui().feld('Ausprobiert am', tag) : null, fazit ? ui().feld('Wie war’s?', fazit) : null, ui().feld('Notiz', notiz), fehler,
      ui().knoepfe('Speichern', ok, x.id ? h('button', { class: 'link', type: 'button', onclick: () => ui().sicher('„' + x.titel + '“ löschen?', 'Löschen', () => aendern((st, j) => KU.stuecke.loeschen(st, x.id, j))) }, 'Löschen') : null)], x.id ? x.titel : 'Neu zum Ausprobieren');
  }

  const kachel = x => KU.uiWas.kachel(x, fenster);

  function raster(name, liste, zeile) {
    const alle = auf.has(name) || liste.length <= ERST;
    return [h('div', { class: zeile ? 'rueckblicke' : 'weg-buecher' }, (alle ? liste : liste.slice(0, ERST)).map(zeile || kachel)),
      liste.length > ERST ? h('button', { class: 'link', onclick: () => { auf.has(name) ? auf.delete(name) : auf.add(name); app().zeichnen(); } }, alle ? 'Weniger zeigen' : 'Alle ' + liste.length + ' zeigen') : null];
  }
  function gruppe(name, titel, liste, zeile) {
    return liste.length ? ui().karte([titel, h('span', { class: 'leise' }, String(liste.length))], raster(name, liste, zeile)) : null;
  }

  // Nur das Raster neu zeichnen, damit das Suchfeld beim Tippen stehen bleibt
  function rezepte(zahl) {
    const ort = h('div', {}), zeigen = () => {
      const l = E().geordnet(app().state, wahl).rezept;
      ort.replaceChildren(...(l.length ? raster('rezept', l).filter(Boolean) : [h('p', { class: 'leise' }, 'Dazu ist nichts dabei.')]));
    };
    const suche = h('input', { type: 'search', placeholder: 'z. B. Kürbis', 'aria-label': 'Rezepte durchsuchen', value: wahl.suche, oninput: e => { wahl.suche = e.target.value; zeigen(); } });
    const gang = h('select', { 'aria-label': 'Welche Rezepte', onchange: e => { wahl.gang = e.target.value; zeigen(); } }, [['', 'Alle'], ...E().GAENGE].map(([w, t]) => h('option', { value: w, selected: wahl.gang === w }, t)));
    zeigen();
    return ui().karte(['Kochen und backen', h('span', { class: 'leise' }, String(zahl))], h('div', { class: 'cover-suche' }, suche, gang), ort);
  }

  const FERTIG = [['essen', 'Besucht'], ['ausflug', 'Unternommen'], ['rezept', 'Gekocht und gebacken']];
  let nurFertig = false, beste = false;
  const filter = { suche: '', sorte: '', ort: '' };

  function render(el) {
    KU.uiWas.ausAdresse();
    const g = E().geordnet(app().state), offen = g.essen.length + g.ausflug.length + g.rezepte;
    el.append(ui().kopf('Erleben', h('button', { class: 'knopf haupt', onclick: () => fenster() }, '＋ Neu')));
    if (!offen && !g.gemacht.length) { el.append(ui().karte(null, h('p', { class: 'leise' }, 'Restaurants, Unternehmungen und Rezepte, die du ausprobieren willst. Auf Instagram geht das über „Teilen“ und Kurashi.'))); return; }
    const T = KU.filtern, basis = () => { const l = KU.stuecke.liste(app().state, 'erlebnis'); return nurFertig ? KU.was.gemacht(l, beste) : l.filter(x => !x.gemacht).sort((a, b) => a.titel.localeCompare(b.titel, 'de')); }, treffer = () => basis().filter(x => T.erlebnisPasst(x, filter));
    const rueck = x => KU.uiWas.rueckblick(x, fenster), felder = [{ id: 'sorte', name: 'Was?', werte: T.zaehle(basis(), E().SORTEN, (x, w) => x.sorte === w) }, { id: 'ort', name: 'Wo?', werte: T.orte(basis()) }];
    el.append(KU.uiWas.leiste(nurFertig, offen, g.gemacht.length, 'Gemacht', w => { nurFertig = w; app().zeichnen(); }, KU.uiFilter.knopf(filter, felder, ['Eintrag', 'Einträge'], () => treffer().length)));
    if (T.aktiv(filter)) { const l = treffer(); el.append(gruppe('treffer', 'Gefunden', l, nurFertig ? rueck : null) || ui().karte(null, h('p', { class: 'leise' }, 'Dazu ist nichts dabei.'))); return; }
    let teile;
    if (nurFertig) {
      const l = KU.was.gemacht(g.gemacht, beste);
      teile = [l.length > 1 ? ui().chips([[false, 'Neueste'], [true, 'Beste']], w => w === beste, w => { beste = w; app().zeichnen(); }, 'was-ordnung') : null, ...FERTIG.map(([s, name]) => gruppe('fertig-' + s, name, l.filter(x => x.sorte === s), rueck))];
      if (!l.length) teile = [ui().karte(null, h('p', { class: 'leise' }, 'Noch nichts abgehakt. Tippe bei „Offen“ auf den Kreis an einem Bild.'))];
    } else teile = [KU.uiWas.wieWars(), KU.uiWas.naechste(['essen', 'ausflug', 'rezept'], fenster), gruppe('essen', 'Essen gehen', g.essen), gruppe('ausflug', 'Unternehmen', g.ausflug), g.rezepte ? rezepte(g.rezepte) : null];
    el.append(...teile.filter(Boolean));
  }

  root.KU.uiErleben = { render, fenster };
})(typeof globalThis !== 'undefined' ? globalThis : this);
