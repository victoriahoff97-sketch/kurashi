// Erleben (#/erleben): Restaurants und Cafés, Unternehmungen, Rezepte; alles mit Bild und dem Beitrag, aus dem es kommt.
(function (root) {
  const KU = root.KU;
  const { h, oeffne, schliesse, melde } = KU.dom;
  const app = () => KU.app;
  const ui = () => KU.uiSeiten;
  const E = () => KU.erleben;
  const aendern = fn => app().aendern(st => fn(st, app().jetzt()));
  const ERST = 12, auf = new Set(), wahl = { suche: '', gang: '' };

  function fenster(x = {}) {
    const titel = h('input', { type: 'text', value: x.titel || '', placeholder: 'Name' }), wo = h('input', { type: 'text', value: x.wo || '', placeholder: 'z. B. Frankfurt' }), notiz = h('textarea', { rows: '2' }, x.notiz || '');
    const gang = ui().wahlFeld(E().GAENGE, x.gang || 'herzhaft'), woFeld = ui().feld('Wo', wo), gangFeld = h('div', { class: 'feld' }, gang.el);
    const zeigen = s => { woFeld.hidden = s === 'rezept'; gangFeld.hidden = s !== 'rezept'; };
    const sorte = ui().wahlFeld(E().SORTEN, x.sorte || 'essen', false, zeigen), tag = x.gemacht ? h('input', { type: 'date', value: x.gemacht, max: app().heute() }) : null, fehler = h('div', { class: 'fehler', 'aria-live': 'polite' });
    zeigen(sorte.wert());
    const ok = () => {
      if (!titel.value.trim()) { fehler.textContent = 'Ein Name fehlt noch.'; return; }
      schliesse();
      const f = { art: 'erlebnis', titel: titel.value, sorte: sorte.wert(), wo: sorte.wert() === 'rezept' ? '' : wo.value.trim(), gang: sorte.wert() === 'rezept' ? gang.wert() : null, notiz: notiz.value.trim() };
      if (tag && tag.value) f.gemacht = tag.value;
      if (x.id) f.id = x.id;
      aendern((st, j) => KU.stuecke.speichern(st, f, j).state);
    };
    const wert = x.gemacht ? null : app().heute();
    oeffne([
      x.id ? h('div', { class: 'buch-kopf' }, h('div', { class: 'buch-kopf-bild' }, KU.uiCover.cover(x)), h('div', {}, x.wo ? h('p', { class: 'leise' }, x.wo) : null,
        (x.quelle || '').startsWith('https://') ? h('a', { class: 'link', href: x.quelle, target: '_blank', rel: 'noopener noreferrer' }, x.sorte === 'rezept' ? 'Rezept auf Instagram öffnen' : 'Beitrag auf Instagram ansehen') : null)) : null,
      x.id ? h('div', { class: 'buch-wege' }, h('button', { class: 'knopf' + (wert ? ' haupt' : ''), type: 'button', onclick: () => { schliesse(); aendern((st, j) => E().gemacht(st, x.id, wert, j)); if (wert) melde('✓ ' + x.titel); } }, wert ? 'Ausprobiert' : 'Doch noch nicht ausprobiert')) : null,
      h('div', { 'data-ruhig': !!x.id }), ui().feld('Name', titel), h('div', { class: 'feld' }, sorte.el), woFeld, gangFeld, tag ? ui().feld('Ausprobiert am', tag) : null, ui().feld('Notiz', notiz), fehler,
      ui().knoepfe('Speichern', ok, x.id ? h('button', { class: 'link', type: 'button', onclick: () => ui().sicher('„' + x.titel + '“ löschen?', 'Löschen', () => aendern((st, j) => KU.stuecke.loeschen(st, x.id, j))) }, 'Löschen') : null)], x.id ? x.titel : 'Neu zum Ausprobieren');
  }

  const kachel = x => h('button', { class: 'plan-buch' + (x.gemacht ? ' gelesen' : ''), 'aria-label': x.titel + (x.gemacht ? ', ausprobiert' : ''), onclick: () => fenster(x) },
    h('span', { class: 'plan-bild' }, KU.uiCover.cover(x), x.gemacht ? h('span', { class: 'plan-haken' }, '✓') : null), h('span', { class: 'plan-text' }, h('span', { class: 'plan-name' }, x.titel)));

  function raster(name, liste) {
    const alle = auf.has(name) || liste.length <= ERST;
    return [h('div', { class: 'weg-buecher' }, (alle ? liste : liste.slice(0, ERST)).map(kachel)),
      liste.length > ERST ? h('button', { class: 'link', onclick: () => { auf.has(name) ? auf.delete(name) : auf.add(name); app().zeichnen(); } }, alle ? 'Weniger zeigen' : 'Alle ' + liste.length + ' zeigen') : null];
  }
  function gruppe(name, titel, liste) {
    return liste.length ? ui().karte([titel, h('span', { class: 'leise' }, String(liste.length))], raster(name, liste)) : null;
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

  function render(el) {
    const g = E().geordnet(app().state);
    el.append(ui().kopf('Erleben', h('button', { class: 'knopf haupt', onclick: () => fenster() }, '＋ Neu')));
    const teile = [gruppe('essen', 'Essen gehen', g.essen), gruppe('ausflug', 'Unternehmen', g.ausflug), g.rezepte ? rezepte(g.rezepte) : null, gruppe('gemacht', 'Ausprobiert', g.gemacht)].filter(Boolean);
    el.append(...(teile.length ? teile : [ui().karte(null, h('p', { class: 'leise' }, 'Restaurants, Unternehmungen und Rezepte, die du ausprobieren willst. Auf Instagram geht das über „Teilen“ und Kurashi.'))]));
  }

  root.KU.uiErleben = { render };
})(typeof globalThis !== 'undefined' ? globalThis : this);
