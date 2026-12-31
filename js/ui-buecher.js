// Bücher (#/buecher): was gerade läuft, der Leseplan, der Stapel und das Regal des Jahres.
(function (root) {
  const KU = root.KU;
  const { h, oeffne, schliesse, melde } = KU.dom;
  const app = () => KU.app;
  const ui = () => KU.uiSeiten;
  const B = () => KU.buecher;
  const LESEREISE = /\.github\.io$/.test(location.hostname) ? '../lesereise/' : 'https://victoriahoff97-sketch.github.io/lesereise/';
  const bild = (b, klasse) => KU.uiCover.cover(b, klasse);
  let monateAuf = false, planAlles = false, stapelAlles = false, jahr = null, planVon = null, geholt = false;
  const aendern = fn => app().aendern(st => fn(st, app().jetzt()));
  const komma = n => String(n).replace('.', ',');
  const monatText = m => KU.zeit.monatName(m + '-01') + (m.slice(0, 4) === app().heute().slice(0, 4) ? '' : ' ' + m.slice(0, 4));
  const zusatz = b => [b.autor, b.hoeren ? 'Hörbuch' : b.sprache === 'EN' ? 'Englisch' : b.sprache === 'JA' ? 'Japanisch' : null].filter(Boolean).join(' · ');

  // Oben in jedem Buchfenster: das Cover, daneben was dazu zu sagen ist
  const fensterKopf = (b, ...daneben) => h('div', { class: 'buch-kopf' }, h('button', { type: 'button', class: 'buch-kopf-bild', 'aria-label': 'Anderes Cover aussuchen', onclick: () => KU.uiCover.waehlen(b) }, bild(b)),
    h('div', {}, daneben, h('button', { type: 'button', class: 'link', onclick: () => KU.uiCover.waehlen(b) }, 'Anderes Cover')));
  const sterneText = n => '★ ' + komma(n);

  function fertigFenster(b) {
    const tag = h('input', { type: 'date', value: /^\d{4}$/.test(b.fertig || '') ? '' : b.fertig || app().heute(), max: app().heute() });
    const sterne = h('input', { type: 'text', inputmode: 'decimal', value: b.sterne ? komma(b.sterne) : '', placeholder: 'auch 4,25', 'aria-label': 'Sterne als Zahl', oninput: () => wahlSterne.setzen(Number(sterne.value.replace(',', '.')) || 0) });
    const wahlSterne = KU.uiWas.sterneWahl(b.sterne, n => { sterne.value = n ? String(n) : ''; });
    const notiz = h('textarea', { rows: '3', placeholder: 'Ein, zwei Sätze: Was bleibt hängen?' }, b.notiz || '');
    const fehler = h('div', { class: 'fehler', 'aria-live': 'polite' });
    const kopf = h('div', {}), zeigen = x => kopf.replaceChildren(fensterKopf(x, zusatz(x) ? h('p', { class: 'leise' }, zusatz(x)) : null));
    const art = ui().wahlFeld([[false, 'Gelesen'], [true, 'Gehört']], !!b.hoeren, false, w => zeigen(Object.assign({}, b, { hoeren: w })));
    zeigen(b);
    const ok = () => {
      const n = sterne.value.trim() ? Number(sterne.value.replace(',', '.')) : null;
      if (n !== null && !(n >= 0.25 && n <= 5)) { fehler.textContent = 'Bitte eine Zahl bis 5.'; return; }
      const wann = tag.value || (/^\d{4}$/.test(b.fertig || '') ? b.fertig : '');
      if (!wann) { fehler.textContent = 'Wann war es fertig?'; return; }
      schliesse();
      const anders = art.wert() !== !!b.hoeren ? KU.uiCover.umstellen(b, art.wert()) : null;
      aendern((st, j) => B().fertig(anders ? KU.stuecke.speichern(st, Object.assign({ id: b.id }, anders), j).state : st, b.id, { tag: wann, sterne: n, notiz: notiz.value.trim() }, j));
      if (b.stand !== 'gelesen') melde('Steht jetzt im Regal');
    };
    oeffne([kopf, h('div', { class: 'feld', 'data-ruhig': true }, art.el), wahlSterne.el, h('div', { class: 'feld-reihe' }, ui().feld('Fertig am', tag), ui().feld('Sterne genau', sterne)), ui().feld('Wie war’s?', notiz), fehler,
      ui().knoepfe('Speichern', ok, b.stand === 'gelesen' ? h('button', { class: 'link', type: 'button', onclick: () => fenster(b) }, 'Mehr') : null)], b.titel);
  }

  // Alles zu einem Buch: Angaben ändern und wohin es gehört
  function fenster(b = {}) {
    const titel = h('input', { type: 'text', value: b.titel || '', placeholder: 'Titel' }), autor = h('input', { type: 'text', value: b.autor || '' });
    const seiten = h('input', { type: 'number', inputmode: 'numeric', min: '1', value: b.hoeren ? '' : b.seiten || '' }), monat = h('input', { type: 'month', value: b.plan || '' });
    const art = ui().wahlFeld([[false, 'Lesen'], [true, 'Hören']], !!b.hoeren);
    const fehler = h('div', { class: 'fehler', 'aria-live': 'polite' });
    const sichern = stand => {
      if (!titel.value.trim()) { fehler.textContent = 'Wie heißt das Buch?'; return; }
      const f = { art: 'buch', titel: titel.value, autor: autor.value.trim(), hoeren: art.wert(), seiten: art.wert() ? 100 : Number(seiten.value) || null, plan: /^\d{4}-\d{2}$/.test(monat.value) ? monat.value : null };
      if (b.id) { f.id = b.id; if (f.hoeren !== !!b.hoeren) { const u = KU.uiCover.umstellen(b, f.hoeren); delete u.seiten; Object.assign(f, u); } if (f.titel.trim() !== b.titel && !/^data:/.test(b.cover || '')) Object.assign(f, { cover: null, anderesBild: null }); } else Object.assign(f, { stand: stand || 'stapel', seite: 0, sprache: '' });
      schliesse();
      aendern((st, j) => {
        const r = KU.stuecke.speichern(st, f, j);
        return stand && b.id && stand !== b.stand ? B().stellen(r.state, r.id, stand, j) : r.state;
      });
    };
    const wege = [];
    if (b.stand !== 'laeuft') wege.push(h('button', { class: 'knopf', type: 'button', onclick: () => sichern('laeuft') }, b.stand === 'gelesen' ? 'Noch einmal lesen' : 'Jetzt anfangen'));
    if (b.id && b.stand !== 'stapel') wege.push(h('button', { class: 'knopf', type: 'button', onclick: () => sichern('stapel') }, 'Zurück auf den Stapel'));
    if (b.id) wege.push(h('button', { class: 'knopf', type: 'button', onclick: () => fertigFenster(b) }, b.stand === 'gelesen' ? 'Bewerten' : 'Ausgelesen'));
    if (b.stand === 'laeuft') wege.push(h('button', { class: 'knopf', type: 'button', onclick: () => sichern('abgebrochen') }, 'Nicht meins'));
    oeffne([b.id ? fensterKopf(b, zusatz(b) ? h('p', { class: 'leise' }, zusatz(b)) : null, b.sterne ? h('p', { class: 'buch-sterne' }, sterneText(b.sterne)) : null) : null, h('div', { 'data-ruhig': !!b.id }), ui().feld('Titel', titel), ui().feld('Von', autor), art.el, h('div', { class: 'feld-reihe', style: { marginTop: '12px' } }, ui().feld('Seiten', seiten), ui().feld('Geplant für', monat)),
      b.notiz ? h('p', { class: 'leise' }, b.notiz) : null, b.id && b.stand !== 'gelesen' ? onleiheTeil(b) : null, h('div', { class: 'buch-wege' }, wege), fehler,
      ui().knoepfe('Speichern', () => sichern(), b.id ? h('button', { class: 'link', type: 'button', onclick: () => ui().sicher('„' + b.titel + '“ löschen?', 'Löschen', () => aendern((st, j) => B().loeschen(st, b.id, j))) }, 'Löschen') : null)], b.id ? 'Buch' : 'Neues Buch');
  }

  function laeuftKarte(b) {
    const f = h('input', { type: 'number', inputmode: 'numeric', min: '0', max: b.seiten || null, value: b.seite || '', placeholder: '0', 'aria-label': b.hoeren ? 'Gehört in Prozent' : 'Seite' });
    const los = () => { if (f.value !== '' && Number(f.value) !== (b.seite || 0)) aendern((st, j) => B().seite(st, b.id, Number(f.value), j)); };
    f.addEventListener('change', los);
    f.addEventListener('keydown', e => { if (e.key === 'Enter') f.blur(); });
    return h('div', { class: 'laeuft' }, h('button', { class: 'laeuft-bild', 'aria-label': b.titel, onclick: () => fenster(b) }, bild(b, 'gross')),
      h('div', { class: 'laeuft-daten' }, h('button', { class: 'plan-titel', onclick: () => fenster(b) }, b.titel, h('small', {}, zusatz(b))),
        b.seiten ? h('div', { class: 'balken' }, h('div', { style: { width: B().anteil(b) * 100 + '%', background: 'var(--yamabuki)' } })) : null,
        h('div', { class: 'laeuft-unten' }, h('label', {}, b.hoeren ? 'Gehört ' : 'Seite ', f, b.hoeren ? ' %' : b.seiten ? ' von ' + b.seiten : ''), h('button', { class: 'knopf klein', onclick: () => fertigFenster(b) }, b.hoeren ? 'Zu Ende gehört' : 'Ausgelesen'))));
  }

  // Leseplan als Weg durch die Monate: jedes Buch mit Cover, Gelesenes mit Haken, Laufendes mit Fortschritt
  // Kleines Zeichen auf dem Cover: so, wie es geplant ist, gibt es das Buch bei der Onleihe
  const ONLEIHE = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect width="24" height="24" rx="6" fill="#2f7d32"/><path fill="none" stroke="#fff" stroke-width="1.7" stroke-linejoin="round" d="M12 7.2C10.2 5.900 7.800 5.500 5 5.700v11.400c2.800-.2 5.200.2 7 1.500 1.800-1.300 4.200-1.700 7-1.500V5.700c-2.800-.2-5.200.2-7 1.500zM12 7.200v11.400"/></svg>';
  const zeichen = b => (b.stand !== 'gelesen' && KU.onleihe.lage(b) === 'da' ? h('span', { class: 'dienste' }, h('span', { role: 'img', 'aria-label': 'Bei der Onleihe', title: 'Bei der Onleihe', html: ONLEIHE })) : null);
  // Im Buchfenster: was es dort gibt, jede Zeile öffnet die Seite des Buchs
  function onleiheTeil(b) {
    const O = KU.onleihe, l = O.lage(b), auf = (href, ...inhalt) => h('a', { class: 'onleihe-zeile', href, target: '_blank', rel: 'noopener' }, inhalt, h('span', { class: 'link-pfeil', 'aria-hidden': 'true' }, '↗'));
    return h('div', { class: 'onleihe' }, h('div', { class: 'onleihe-kopf' }, h('span', { html: ONLEIHE }), h('strong', {}, 'Onleihe Hessen'), b.onleiheStand ? h('small', {}, 'Stand ' + KU.zeit.datumLang(b.onleiheStand)) : null),
      l === 'nicht' ? h('p', { class: 'leise' }, 'Gab es dort nicht.') : O.liste(b).map(o => auf(O.link(o), h('span', {}, O.name(o), o.titel ? h('em', {}, ' „' + o.titel + '“') : null, h('small', {}, O.verleih(o, app().heute(), t => KU.zeit.datumLang(t) + (t.slice(0, 4) === app().heute().slice(0, 4) ? '' : ' ' + t.slice(0, 4))))))),
      l === 'offen' || l === 'nicht' ? auf(O.suche(b), h('span', {}, l === 'offen' ? 'Dort suchen' : 'Noch einmal suchen')) : null);
  }

  const planBuch = b => h('button', { class: 'plan-buch ' + b.stand, 'aria-label': b.titel + (b.stand === 'gelesen' ? ', gelesen' : b.stand === 'laeuft' ? ', gerade dabei' : ''), onclick: () => (b.stand === 'gelesen' ? fertigFenster : fenster)(b) },
    h('span', { class: 'plan-bild' }, bild(b), zeichen(b), b.stand === 'gelesen' ? h('span', { class: 'plan-haken' }, '✓') : null, b.stand === 'laeuft' && b.seiten ? h('span', { class: 'plan-stand' }, h('i', { style: { width: B().anteil(b) * 100 + '%' } })) : null),
    h('span', { class: 'plan-text' }, h('span', { class: 'plan-name' }, b.titel), b.hoeren || b.sprache === 'EN' ? h('small', {}, b.hoeren ? 'Hörbuch' : 'Englisch') : null));

  function planKarte(alleMonate) {
    const jahre = B().planJahre(app().state, app().heute()), dies = jahre.includes(planVon) ? planVon : jahre.includes(B().planJahr(app().heute())) ? B().planJahr(app().heute()) : jahre[0], monate = dies ? alleMonate.filter(x => x.monat.slice(0, 4) === dies) : alleMonate;
    const erst = window.matchMedia('(min-width: 900px)').matches ? 6 : 3, zeigen = planAlles ? monate : monate.slice(0, erst), diesen = app().heute().slice(0, 7);
    const reihe = B().ruecken(app().state, dies), jetzt = reihe.find(x => x.buch.stand !== 'gelesen');
    return ui().karte(['Leseplan ' + (dies || B().planJahr(app().heute())), reihe.length ? h('span', { class: 'leise' }, reihe.filter(x => x.buch.stand === 'gelesen').length + ' von ' + reihe.length) : null], !monate.length && !reihe.length ? h('p', { class: 'leise' }, 'Bücher mit einem festen Monat stehen hier.') : null,
      jahre.length > 1 ? ui().chips(jahre.map(x => [x, x]), x => x === dies, x => { planVon = x; planAlles = false; app().zeichnen(); }, 'tage-chips') : null,
      reihe.length ? h('div', { class: 'rueckenregal' }, reihe.map(x => h('button', { class: 'ruecken-platz ' + x.buch.stand + (x === jetzt ? ' als-naechstes' : ''), title: x.buch.titel, 'aria-label': x.buch.titel + (x.buch.stand === 'gelesen' ? ', gelesen' : ''), onclick: () => (x.buch.stand === 'gelesen' ? fertigFenster : fenster)(x.buch) },
        KU.uiCover.ruecken(x.buch), h('small', {}, x.monat ? KU.zeit.monatName(x.monat + '-01').slice(0, 3) : '')))) : null,
      h('details', { class: 'nach-monaten', open: monateAuf, ontoggle: ev => { monateAuf = ev.target.open; } }, h('summary', {}, 'Monat für Monat, mit Covern und Hörbüchern'), h('div', { class: 'leseweg' }, zeigen.map(x => {
        const fertig = x.buecher.filter(b => b.stand === 'gelesen').length;
        return h('div', { class: 'weg-monat' + (x.monat === diesen ? ' jetzt' : '') }, h('div', { class: 'weg-name' }, h('h4', {}, monatText(x.monat)), h('small', {}, fertig ? fertig + ' von ' + x.buecher.length + ' gelesen' : x.buecher.length === 1 ? 'ein Buch' : x.buecher.length + ' Bücher')),
          h('div', { class: 'weg-buecher' }, x.buecher.map(planBuch)));
      })),
      monate.length > erst ? h('button', { class: 'link', onclick: () => { planAlles = !planAlles; app().zeichnen(); } }, planAlles ? 'Weniger zeigen' : 'Weiter bis ' + monatText(monate[monate.length - 1].monat)) : null));
  }

  // Im Regal stehen die Bücher mit dem Cover nach vorn, die Sterne auf der Kante des Bretts
  const imRegal = b => h('button', { class: 'regal-buch', title: b.titel, 'aria-label': b.titel + (b.sterne ? ', ' + komma(b.sterne) + ' Sterne' : ''), onclick: () => fertigFenster(b) }, bild(b), h('small', {}, b.sterne ? sterneText(b.sterne) : ''));

  function regalKarte(s, g, j) {
    const zaehler = s.eintraege.find(e => e.aktiv && e.zaehler && e.schluessel === 'buch-fertig'), ziel = zaehler && s.ziele.find(z => z.id === zaehler.zielId && z.aktiv);
    const jahre = [...new Set([app().heute().slice(0, 4), ...g.jahre])].sort().reverse().slice(0, 4);
    return ui().karte(['Regal ' + j, h('span', { class: 'leise' }, ziel && j === '2027' ? g.regal.length + ' von ' + ziel.mass.ziel : g.regal.length ? String(g.regal.length) : '')],
      jahre.length > 1 ? ui().chips(jahre.map(x => [x, x]), x => x === j, x => { jahr = x; app().zeichnen(); }, 'tage-chips') : null,
      h('div', { class: 'regal' }, g.regal.length ? g.regal.map(imRegal) : h('p', { class: 'regal-leer' }, 'Hier steht bald dein erstes Buch.')));
  }

  // Suchen und Filtern über alle Bücher, egal in welchem Kästchen sie sonst stehen
  const wahl = { suche: '', art: '', sprache: '', stand: '', onleihe: '' };
  let trefferAlles = false;
  function filter() {
    const T = KU.filtern, alle = KU.stuecke.liste(app().state, 'buch'), z = (werte, id) => T.zaehle(alle, werte, (b, w) => T.buchPasst(b, { [id]: w }));
    return { knopf: KU.uiFilter.knopf(wahl, [{ id: 'stand', name: 'Welche?', werte: z([['stapel', 'Ungelesen'], ['laeuft', 'Gerade dabei'], ['gelesen', 'Gelesen'], ['abgebrochen', 'Nicht meins']], 'stand') }, { id: 'art', name: 'Lesen oder hören?', werte: z([['lesen', 'Bücher'], ['hoeren', 'Hörbücher']], 'art') }, { id: 'sprache', name: 'Sprache', werte: z(T.SPRACHEN, 'sprache') }, { id: 'onleihe', name: 'Bei der Onleihe Hessen?', werte: z([['da', 'Zum Ausleihen da'], ['anders', 'Nur in anderer Sprache oder Form'], ['nicht', 'Nicht im Angebot'], ['offen', 'Noch nicht nachgesehen']], 'onleihe') }], ['Buch', 'Bücher'], () => KU.stuecke.liste(app().state, 'buch').filter(b => T.buchPasst(b, wahl)).length),
      treffer: T.aktiv(wahl) ? alle.filter(b => T.buchPasst(b, wahl)).sort((a, b) => a.titel.localeCompare(b.titel, 'de')) : null };
  }

  async function lesereiseHolen(text) {
    let eigen = null;
    if (text) { try { eigen = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)); } catch (e) { return melde('Der eingefügte Stand ist nicht lesbar.'); } }
    if (!eigen && LESEREISE[0] === '.') try { eigen = JSON.parse(localStorage.getItem('lesereise-stand')); } catch (e) { /* dann der Stand der Seite */ }
    try {
      const a = await fetch(LESEREISE, { cache: 'no-store' });
      if (!a.ok) throw new Error('netz');
      const plan = B().lesereiseLesen(await a.text());
      let neu = 0;
      schliesse();
      aendern((st, j) => { const r = B().lesereiseUebernehmen(st, plan, eigen, j); neu = r.neu; return r.state; });
      melde(neu ? neu + ' Bücher übernommen' : 'Alles schon da');
    } catch (e) { melde('Die Lesereise ist gerade nicht erreichbar.'); }
  }

  // Einmal je Öffnen der App: der Leseplan ist da, ohne dass jemand etwas übernehmen muss
  async function planHolen() {
    if (geholt || !navigator.onLine) return;
    geholt = true;
    try {
      const a = await fetch(LESEREISE, { cache: 'no-store' });
      if (!a.ok) throw new Error('netz');
      const plan = B().lesereiseLesen(await a.text());
      if (B().leseplanVonSelbst(app().state, plan) !== app().state) app().aendern(st => B().leseplanVonSelbst(st, plan));
    } catch (e) { geholt = false; }
  }

  function uebernehmen() {
    const stand = h('textarea', { rows: '2', placeholder: 'Kopierten Stand hier einfügen (nicht nötig)' });
    const datei = h('input', { type: 'file', accept: '.csv,text/csv', onchange: async () => {
      const f = datei.files[0];
      if (!f) return;
      try {
        const text = await f.text();
        let neu = 0;
        B().goodreads(app().state, text, app().jetzt());
        schliesse();
        aendern((st, j) => { const r = B().goodreads(st, text, j); neu = r.neu; return r.state; });
        melde(neu ? neu + ' Bücher übernommen' : 'Alles schon da');
      } catch (e) { melde('Das ist keine Goodreads-Datei.'); }
    } });
    oeffne([h('h4', {}, 'Lesereise'), h('p', { class: 'leise' }, 'Bringt deinen Leseplan mit allen gelesenen und geplanten Büchern her. Dein Stand hier bleibt erhalten.'), stand,
      h('button', { class: 'knopf haupt', onclick: () => lesereiseHolen(stand.value.trim()) }, 'Leseplan übernehmen'),
      h('h4', { style: { marginTop: '20px' } }, 'Goodreads'), h('button', { class: 'knopf haupt', onclick: () => KU.uiGoodreads.start() }, 'Mit Goodreads abgleichen'), h('p', { class: 'leise' }, 'Oder als Datei: am Computer unter My Books › Import and export › Export Library. Die Datei wählst du hier aus.'), datei,
      h('div', { class: 'reihe-knoepfe' }, h('button', { class: 'knopf', onclick: schliesse }, 'Schließen'))], 'Bücher übernehmen');
  }

  function render(el) {
    planHolen();
    const s = app().state, j = jahr || app().heute().slice(0, 4), g = B().geordnet(s, j), monate = B().planMonate(s, app().heute().slice(0, 7));
    const stapel = stapelAlles ? g.stapel : g.stapel.slice(0, 12);
    const f = filter();
    if (f.treffer) {
      const l = trefferAlles ? f.treffer : f.treffer.slice(0, 24);
      el.append(ui().kopf('Bücher', h('button', { class: 'knopf haupt', onclick: () => fenster() }, '＋ Buch')), h('div', { class: 'filter-zeile' }, f.knopf),
        ui().karte(['Gefunden', h('span', { class: 'leise' }, String(f.treffer.length))], l.length ? h('div', { class: 'weg-buecher' }, l.map(planBuch)) : h('p', { class: 'leise' }, 'Dazu ist nichts dabei.'),
          f.treffer.length > 24 ? h('button', { class: 'link', onclick: () => { trefferAlles = !trefferAlles; app().zeichnen(); } }, trefferAlles ? 'Weniger zeigen' : 'Alle ' + f.treffer.length + ' zeigen') : null));
      KU.uiCover.nachholen(l);
      return;
    }
    el.append(ui().kopf('Bücher', h('button', { class: 'knopf nur-breit', onclick: uebernehmen }, 'Übernehmen'), h('button', { class: 'knopf nur-breit', onclick: () => KU.uiGoodreads.start() }, 'Goodreads'), h('button', { class: 'knopf haupt', onclick: () => fenster() }, '＋ Buch')), h('div', { class: 'filter-zeile' }, f.knopf, h('button', { class: 'link nur-schmal', onclick: uebernehmen }, 'Bücher übernehmen')),
      h('p', { class: 'leise', id: 'cover-status', 'aria-live': 'polite' }),
      ui().karte('Gerade dabei', g.laeuft.length ? h('div', { class: 'laeuft-reihe' }, g.laeuft.map(laeuftKarte)) : h('p', { class: 'leise' }, 'Gerade liegt kein Buch auf dem Nachttisch.')),
      regalKarte(s, g, j), planKarte(monate),
      ui().karte(['Ungelesen', g.stapel.length ? h('span', { class: 'leise' }, String(g.stapel.length)) : null], g.stapel.length ? h('div', { class: 'weg-buecher' }, stapel.map(planBuch)) : h('p', { class: 'leise' }, 'Ungelesene Bücher ohne festen Monat.'),
        g.stapel.length > 12 ? h('button', { class: 'link', onclick: () => { stapelAlles = !stapelAlles; app().zeichnen(); } }, stapelAlles ? 'Weniger zeigen' : g.stapel.length - 12 + ' weitere') : null));
    KU.uiCover.nachholen([...g.laeuft, ...g.regal, ...B().ruecken(s).map(x => x.buch).filter(b => b.stand !== 'gelesen'), ...g.stapel, ...monate.flatMap(x => x.buecher)]);
  }

  root.KU.uiBuecher = { render, laeuftKarte };
})(typeof globalThis !== 'undefined' ? globalThis : this);
