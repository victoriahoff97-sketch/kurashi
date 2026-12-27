// Bücher (#/buecher): was gerade läuft, der Leseplan, der Stapel und das Regal des Jahres.
(function (root) {
  const KU = root.KU;
  const { h, oeffne, schliesse, melde } = KU.dom;
  const app = () => KU.app;
  const ui = () => KU.uiSeiten;
  const B = () => KU.buecher;
  const FARBEN = ['matcha', 'daidai', 'ai', 'budo', 'yamabuki', 'sora', 'murasaki', 'cha', 'sakura'];
  const LESEREISE = /\.github\.io$/.test(location.hostname) ? '../lesereise/' : 'https://victoriahoff97-sketch.github.io/lesereise/';
  let planAlles = false, stapelAlles = false, jahr = null;
  const aendern = fn => app().aendern(st => fn(st, app().jetzt()));
  const komma = n => String(n).replace('.', ',');
  const monatText = m => KU.zeit.monatName(m + '-01') + (m.slice(0, 4) === app().heute().slice(0, 4) ? '' : ' ' + m.slice(0, 4));
  const zusatz = b => [b.autor, b.hoeren ? 'Hörbuch' : b.sprache === 'EN' ? 'Englisch' : b.sprache === 'JA' ? 'Japanisch' : null].filter(Boolean).join(' · ');

  function fertigFenster(b) {
    const tag = h('input', { type: 'date', value: b.fertig || app().heute(), max: app().heute() });
    const sterne = h('input', { type: 'text', inputmode: 'decimal', value: b.sterne ? komma(b.sterne) : '', placeholder: '1 bis 5, auch 4,25' });
    const notiz = h('textarea', { rows: '3', placeholder: 'Was bleibt hängen?' }, b.notiz || '');
    const fehler = h('div', { class: 'fehler', 'aria-live': 'polite' });
    const ok = () => {
      const n = sterne.value.trim() ? Number(sterne.value.replace(',', '.')) : null;
      if (n !== null && !(n >= 0.25 && n <= 5)) { fehler.textContent = 'Bitte eine Zahl bis 5.'; return; }
      if (!tag.value) { fehler.textContent = 'Wann war es fertig?'; return; }
      schliesse();
      aendern((st, j) => B().fertig(st, b.id, { tag: tag.value, sterne: n, notiz: notiz.value.trim() }, j));
      if (b.stand !== 'gelesen') melde('Steht jetzt im Regal');
    };
    oeffne([h('div', { class: 'feld-reihe' }, ui().feld('Fertig am', tag), ui().feld('Sterne', sterne)), ui().feld('Notiz', notiz), fehler, ui().knoepfe('Speichern', ok)], b.titel);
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
      if (b.id) f.id = b.id; else Object.assign(f, { stand: stand || 'stapel', seite: 0, sprache: '' });
      schliesse();
      aendern((st, j) => {
        const r = KU.stuecke.speichern(st, f, j);
        return stand && b.id && stand !== b.stand ? B().stellen(r.state, r.id, stand, j) : r.state;
      });
    };
    const wege = [];
    if (b.stand !== 'laeuft') wege.push(h('button', { class: 'knopf', type: 'button', onclick: () => sichern('laeuft') }, b.stand === 'gelesen' ? 'Noch einmal lesen' : 'Jetzt anfangen'));
    if (b.id && b.stand !== 'stapel') wege.push(h('button', { class: 'knopf', type: 'button', onclick: () => sichern('stapel') }, 'Zurück auf den Stapel'));
    if (b.id) wege.push(h('button', { class: 'knopf', type: 'button', onclick: () => fertigFenster(b) }, b.stand === 'gelesen' ? 'Sterne und Datum' : 'Ausgelesen'));
    if (b.stand === 'laeuft') wege.push(h('button', { class: 'knopf', type: 'button', onclick: () => sichern('abgebrochen') }, 'Nicht meins'));
    oeffne([ui().feld('Titel', titel), ui().feld('Von', autor), art.el, h('div', { class: 'feld-reihe', style: { marginTop: '12px' } }, ui().feld('Seiten', seiten), ui().feld('Geplant für', monat)),
      b.notiz ? h('p', { class: 'leise' }, b.notiz) : null, h('div', { class: 'buch-wege' }, wege), fehler,
      ui().knoepfe('Speichern', () => sichern(), b.id ? h('button', { class: 'link', type: 'button', onclick: () => ui().sicher('„' + b.titel + '“ löschen?', 'Löschen', () => aendern((st, j) => B().loeschen(st, b.id, j))) }, 'Löschen') : null)], b.id ? 'Buch' : 'Neues Buch');
  }

  function laeuftKarte(b) {
    const f = h('input', { type: 'number', inputmode: 'numeric', min: '0', max: b.seiten || null, value: b.seite || '', placeholder: '0', 'aria-label': b.hoeren ? 'Gehört in Prozent' : 'Seite' });
    const los = () => { if (f.value !== '' && Number(f.value) !== (b.seite || 0)) aendern((st, j) => B().seite(st, b.id, Number(f.value), j)); };
    f.addEventListener('change', los);
    f.addEventListener('keydown', e => { if (e.key === 'Enter') f.blur(); });
    return h('div', { class: 'laeuft' }, h('button', { class: 'plan-titel', onclick: () => fenster(b) }, b.titel, h('small', {}, zusatz(b))),
      b.seiten ? h('div', { class: 'balken' }, h('div', { style: { width: B().anteil(b) * 100 + '%', background: 'var(--yamabuki)' } })) : null,
      h('div', { class: 'laeuft-unten' }, h('label', {}, b.hoeren ? 'Gehört ' : 'Seite ', f, b.hoeren ? ' %' : b.seiten ? ' von ' + b.seiten : ''), h('button', { class: 'knopf klein', onclick: () => fertigFenster(b) }, b.hoeren ? 'Zu Ende gehört' : 'Ausgelesen')));
  }

  const zeile = b => h('div', { class: 'plan-zeile' }, h('button', { class: 'plan-titel', onclick: () => fenster(b) }, b.titel, zusatz(b) ? h('small', {}, zusatz(b)) : null));

  function planKarte(plan) {
    const monate = [...new Set(plan.map(b => b.plan))], zeigen = planAlles ? monate : monate.slice(0, 3);
    return ui().karte('Leseplan', !plan.length ? h('p', { class: 'leise' }, 'Bücher mit einem festen Monat stehen hier.') : null,
      zeigen.map(m => h('div', { class: 'plan-monat' }, h('h4', {}, monatText(m)), plan.filter(b => b.plan === m).map(zeile))),
      monate.length > 3 ? h('button', { class: 'link', onclick: () => { planAlles = !planAlles; app().zeichnen(); } }, planAlles ? 'Weniger zeigen' : 'Bis ' + monatText(monate[monate.length - 1])) : null);
  }

  // Buchrücken: Farbe aus dem Titel, Höhe aus den Seiten
  function ruecken(b) {
    const zahl = [...b.titel].reduce((n, c) => (n * 31 + c.codePointAt(0)) % 9973, 7);
    return h('button', { class: 'ruecken', title: b.titel, style: { '--f': 'var(--' + FARBEN[zahl % FARBEN.length] + ')', height: 108 + Math.min(44, Math.round((b.hoeren ? 300 : b.seiten || 300) / 14)) + 'px' }, onclick: () => fertigFenster(b),
      'aria-label': b.titel + (b.sterne ? ', ' + komma(b.sterne) + ' Sterne' : '') }, h('span', {}, b.titel), b.sterne ? h('small', {}, komma(b.sterne)) : null);
  }

  function regalKarte(s, g, j) {
    const zaehler = s.eintraege.find(e => e.aktiv && e.zaehler && e.schluessel === 'buch-fertig'), ziel = zaehler && s.ziele.find(z => z.id === zaehler.zielId && z.aktiv);
    const jahre = [...new Set([app().heute().slice(0, 4), ...g.jahre])].sort().reverse().slice(0, 4);
    return ui().karte(['Regal ' + j, h('span', { class: 'leise' }, ziel && j === '2027' ? g.regal.length + ' von ' + ziel.mass.ziel : g.regal.length ? String(g.regal.length) : '')],
      jahre.length > 1 ? ui().chips(jahre.map(x => [x, x]), x => x === j, x => { jahr = x; app().zeichnen(); }, 'tage-chips') : null,
      g.regal.length ? h('div', { class: 'regal' }, g.regal.map(ruecken)) : h('p', { class: 'leise' }, 'Jedes ausgelesene Buch findet hier seinen Platz.'));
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
      h('h4', { style: { marginTop: '20px' } }, 'Goodreads'), h('p', { class: 'leise' }, 'Am Computer unter My Books › Import and export › Export Library. Die Datei wählst du hier aus.'), datei,
      h('div', { class: 'reihe-knoepfe' }, h('button', { class: 'knopf', onclick: schliesse }, 'Schließen'))], 'Bücher übernehmen');
  }

  function render(el) {
    const s = app().state, j = jahr || app().heute().slice(0, 4), g = B().geordnet(s, j);
    const stapel = stapelAlles ? g.stapel : g.stapel.slice(0, 6);
    el.append(ui().kopf('Bücher', h('button', { class: 'knopf', onclick: uebernehmen }, 'Übernehmen'), h('button', { class: 'knopf haupt', onclick: () => fenster() }, '＋ Buch')),
      ui().spalten(
        [ui().karte('Gerade dabei', g.laeuft.length ? g.laeuft.map(laeuftKarte) : h('p', { class: 'leise' }, 'Gerade liegt kein Buch auf dem Nachttisch.')), regalKarte(s, g, j)],
        [planKarte(g.plan), ui().karte(['Stapel', g.stapel.length ? h('span', { class: 'leise' }, String(g.stapel.length)) : null], stapel.map(zeile),
          g.stapel.length ? null : h('p', { class: 'leise' }, 'Ungelesene Bücher ohne festen Monat.'),
          g.stapel.length > 6 ? h('button', { class: 'link', onclick: () => { stapelAlles = !stapelAlles; app().zeichnen(); } }, stapelAlles ? 'Weniger zeigen' : g.stapel.length - 6 + ' weitere') : null)]));
  }

  root.KU.uiBuecher = { render };
})(typeof globalThis !== 'undefined' ? globalThis : this);
