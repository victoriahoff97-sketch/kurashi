// Filme (#/filme): was dieses Jahr dran ist, Serien, Späteres und Gesehenes, alles als Plakate.
(function (root) {
  const KU = root.KU;
  const { h, oeffne, schliesse } = KU.dom;
  const app = () => KU.app;
  const ui = () => KU.uiSeiten;
  const F = () => KU.filme;
  const aendern = fn => app().aendern(st => fn(st, app().jetzt()));
  const ERST = 18, auf = new Set();
  const SORTEN = [['film', 'Film'], ['serie', 'Serie'], ['kurz', 'Kurzfilm']];
  const zusatz = f => [f.original && f.original !== f.titel ? f.original : null, f.jahr || null, f.sorte === 'film' || !f.sorte ? null : (SORTEN.find(x => x[0] === f.sorte) || [])[1]].filter(Boolean).join(' · ');

  // Was die vier Dienste nicht abdecken, und wie frisch die Angabe ist
  function wo(f) {
    const saetze = [(f.streamAuch || []).length ? 'Auch bei ' + f.streamAuch.join(', ') + '.' : null, (f.leihen || []).length ? 'Zum Leihen bei ' + f.leihen.join(' und ') + '.' : null, f.streamStand ? 'Stand ' + KU.zeit.datumLang(f.streamStand) + ' ' + f.streamStand.slice(0, 4) + '.' : null].filter(Boolean);
    const ziel = (f.streamLink || '').startsWith('https://www.justwatch.com/') ? f.streamLink : f.id ? 'https://www.justwatch.com/de/Suche?' + new URLSearchParams({ q: f.titel }) : null;
    const link = ziel ? h('a', { class: 'link', href: ziel, target: '_blank', rel: 'noopener noreferrer' }, 'Aktuell nachsehen') : null;
    return saetze.length || link ? h('p', { class: 'leise' }, saetze.join(' '), link ? [' ', link] : null) : null;
  }

  function abhaken(f) {
    schliesse();
    aendern((st, j) => KU.was.abhaken(st, f.id, app().heute(), j));
    KU.uiWas.bewerten(f);
  }

  function fenster(f = {}) {
    const jahr = F().planJahr(app().heute());
    const titel = h('input', { type: 'text', value: f.titel || '', placeholder: f.id ? 'Titel' : 'Titel oder Link von Instagram' }), erschienen = h('input', { type: 'number', inputmode: 'numeric', value: f.jahr || '' });
    const sorte = ui().wahlFeld(SORTEN, f.sorte || 'film'), plan = ui().wahlFeld([[true, jahr + ' ansehen'], [false, 'Irgendwann']], f.id ? f.plan === jahr : true);
    const tag = f.gesehen ? h('input', { type: 'date', value: f.gesehen, max: app().heute() }) : null, notiz = h('textarea', { rows: '2', placeholder: '' }, f.notiz || ''), fazit = f.gesehen ? h('textarea', { rows: '2', maxlength: '300', placeholder: 'Ein, zwei Sätze' }, f.fazit || '') : null;
    const vorher = f.stream || [], laeuft = ui().wahlFeld(KU.streaming.DIENSTE.map(d => [d[0], d[1]]), vorher, true);
    const fehler = h('div', { class: 'fehler', 'aria-live': 'polite' });
    const ok = () => {
      if (!titel.value.trim()) { fehler.textContent = 'Wie heißt der Film?'; return; }
      if (!f.id && KU.teilen.beitrag(titel.value)) return KU.uiTeilen.fenster(titel.value);
      schliesse();
      const x = { art: 'film', titel: titel.value, jahr: Number(erschienen.value) || null, sorte: sorte.wert(), plan: plan.wert() ? jahr : f.plan === jahr ? null : f.plan || null, notiz: notiz.value.trim() };
      if (tag && tag.value) x.gesehen = tag.value;
      if (fazit) x.fazit = fazit.value.trim();
      if ([...laeuft.wert()].sort().join() !== [...vorher].sort().join()) Object.assign(x, { stream: laeuft.wert(), streamStand: app().heute() });
      if (f.id) x.id = f.id;
      if (f.id && x.titel.trim() !== f.titel) Object.assign(x, { tvmaze: null, staffelnStand: null });
      // Anderer Titel, oder ein Jahr, das beim Finden hilft: neu suchen. Ein eigenes Foto bleibt
      if (f.id && !/^data:/.test(f.cover || '') && (x.titel.trim() !== f.titel || (!f.cover && x.jahr !== (f.jahr || null)))) x.cover = null;
      aendern((st, j) => KU.stuecke.speichern(st, x, j).state);
    };
    const link = (f.quelle || '').startsWith('https://') ? h('a', { class: 'link', href: f.quelle, target: '_blank', rel: 'noopener noreferrer' }, 'Beitrag auf Instagram ansehen') : null;
    oeffne([
      f.id ? h('div', { class: 'buch-kopf' }, h('button', { type: 'button', class: 'buch-kopf-bild', 'aria-label': 'Anderes Plakat aussuchen', onclick: () => KU.uiCover.waehlen(f) }, KU.uiCover.cover(f)), h('div', {}, zusatz(f) ? h('p', { class: 'leise' }, zusatz(f)) : null, f.hinweis ? h('p', { class: 'leise' }, f.hinweis) : null, link, h('button', { type: 'button', class: 'link', onclick: () => KU.uiCover.waehlen(f) }, 'Anderes Plakat'))) : null,
      f.id ? h('div', { class: 'buch-wege' }, f.gesehen ? h('button', { class: 'knopf', type: 'button', onclick: () => { schliesse(); aendern((st, j) => KU.was.abhaken(st, f.id, null, j)); } }, 'Doch noch nicht gesehen') : h('button', { class: 'knopf haupt', type: 'button', onclick: () => abhaken(f) }, 'Gesehen'), f.gesehen ? h('button', { class: 'knopf', type: 'button', onclick: () => KU.uiWas.bewerten(f) }, f.sterne ? '★'.repeat(f.sterne) : 'Bewerten') : null) : null,
      f.id && f.sorte === 'serie' && !f.gesehen ? KU.uiSerien.block(f.id) : null,
      h('div', { 'data-ruhig': !!f.id }), ui().feld('Titel', titel), h('div', { class: 'feld' }, plan.el), h('div', { class: 'feld' }, sorte.el), h('div', { class: 'feld' }, h('span', {}, 'Im Abo bei'), laeuft.el, wo(f)),
      h('div', { class: 'feld-reihe' }, ui().feld('Erschienen', erschienen), tag ? ui().feld('Gesehen am', tag) : null), fazit ? ui().feld('Wie war’s?', fazit) : null, ui().feld('Notiz', notiz), fehler,
      ui().knoepfe('Speichern', ok, f.id ? h('button', { class: 'link', type: 'button', onclick: () => ui().sicher('„' + f.titel + '“ löschen?', 'Löschen', () => aendern((st, j) => KU.stuecke.loeschen(st, f.id, j))) }, 'Löschen') : null)], f.id ? f.titel : 'Neuer Film');
  }

  const plakat = f => KU.uiWas.kachel(f, fenster);
  let nurFertig = false, beste = false;
  const wahl = { suche: '', wo: '', sorte: '' };

  function gruppe(name, titel, liste, zusatzEl, leer, zeile) {
    if (!liste.length && !leer) return null;
    const alle = auf.has(name) || liste.length <= ERST;
    return ui().karte([titel, h('span', { class: 'leise' }, name === 'plan' ? null : String(liste.length))], zusatzEl,
      liste.length ? h('div', { class: zeile ? 'rueckblicke' : 'weg-buecher' }, (alle ? liste : liste.slice(0, ERST)).map(zeile || plakat)) : h('p', { class: 'leise' }, leer),
      liste.length > ERST ? h('button', { class: 'link', onclick: () => { auf.has(name) ? auf.delete(name) : auf.add(name); app().zeichnen(); } }, alle ? 'Weniger zeigen' : 'Alle ' + liste.length + ' zeigen') : null);
  }

  function render(el) {
    KU.uiTeilen.ausAdresse();
    const jahr = F().planJahr(app().heute()), g = F().geordnet(app().state, jahr), { gesehen, von } = g.stand;
    const fortschritt = von ? h('div', { class: 'film-stand' }, h('p', { class: 'leise' }, gesehen + ' von ' + von + ' gesehen'), h('div', { class: 'balken' }, h('div', { style: { width: gesehen / von * 100 + '%', background: 'var(--matcha)' } }))) : null;
    el.append(ui().kopf('Filme', h('button', { class: 'knopf haupt', onclick: () => fenster() }, '＋ Film')));
    const offen = g.dabei.length + g.plan.length + g.serien.length + g.spaeter.length;
    const T = KU.filtern, basis = () => { const x = F().geordnet(app().state, jahr); return nurFertig ? KU.was.gemacht(x.gesehen, beste) : [...x.dabei, ...x.plan, ...x.serien, ...x.spaeter]; }, treffer = () => basis().filter(f => T.filmPasst(f, wahl));
    const rueck = f => KU.uiWas.rueckblick(f, fenster), felder = [{ id: 'wo', name: 'Wo läuft es?', werte: T.wege(basis()) }, { id: 'sorte', name: 'Was?', werte: T.zaehle(basis(), [['film', 'Filme'], ['serie', 'Serien'], ['kurz', 'Kurzfilme']], (f, w) => (f.sorte || 'film') === w) }];
    if (offen || g.gesehen.length) el.append(KU.uiWas.leiste(nurFertig, offen, g.gesehen.length, 'Geguckt', w => { nurFertig = w; app().zeichnen(); }, KU.uiFilter.knopf(wahl, felder, ['Titel', 'Titel'], () => treffer().length)));
    if (T.aktiv(wahl)) { el.append(gruppe('treffer', 'Gefunden', treffer(), null, 'Dazu ist nichts dabei.', nurFertig ? rueck : null)); KU.uiCover.filmeNachholen(); return; }
    const teile = nurFertig ? [g.gesehen.length > 1 ? ui().chips([[false, 'Neueste'], [true, 'Beste']], w => w === beste, w => { beste = w; app().zeichnen(); }, 'was-ordnung') : null, gruppe('gesehen', 'Geguckt', KU.was.gemacht(g.gesehen, beste), null, 'Noch nichts abgehakt. Tippe bei „Offen“ auf den Kreis an einem Plakat.', rueck)]
      : [KU.uiSerien.dabei(g.dabei, fenster), KU.uiWas.naechste(['film'], fenster), gruppe('plan', jahr + ' ansehen', g.plan, fortschritt, von ? 'Alles gesehen, was du dir vorgenommen hast.' : 'Noch nichts vorgenommen.'), gruppe('serien', 'Serien', g.serien), gruppe('spaeter', 'Irgendwann', g.spaeter)];
    el.append(...teile.filter(Boolean));
    KU.uiCover.filmeNachholen();
  }

  root.KU.uiFilme = { render, fenster };
})(typeof globalThis !== 'undefined' ? globalThis : this);
