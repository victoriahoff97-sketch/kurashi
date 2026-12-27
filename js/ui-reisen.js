// Reisen (#/reisen): links die Reisen, daneben die gewählte mit Listen, Budget und Notizen.
(function (root) {
  const KU = root.KU;
  const { h, oeffne, schliesse, melde } = KU.dom;
  const app = () => KU.app;
  const ui = () => KU.uiSeiten;
  let gewaehlt = null;
  const euro = n => n.toLocaleString('de-DE', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }) + ' €';
  const aendern = fn => app().aendern(st => fn(st, app().jetzt()));

  function fenster(r = {}) {
    const titel = h('input', { type: 'text', value: r.titel || '', placeholder: 'Wohin geht es?' });
    const von = h('input', { type: 'date', value: r.von || '' }), bis = h('input', { type: 'date', value: r.bis || '' });
    const budget = h('input', { type: 'number', inputmode: 'decimal', min: '0', step: 'any', value: r.budget || '', placeholder: '€' });
    const fehler = h('div', { class: 'fehler', 'aria-live': 'polite' });
    const ok = () => {
      if (!titel.value.trim()) { fehler.textContent = 'Wohin geht es?'; return; }
      if (von.value && bis.value && bis.value < von.value) { fehler.textContent = 'Die Rückreise liegt vor der Anreise.'; return; }
      schliesse();
      app().aendern(st => {
        const x = KU.stuecke.speichern(st, Object.assign({ art: 'reise', titel: titel.value, von: von.value || null, bis: bis.value || null, budget: Number(budget.value) || null }, r.id ? { id: r.id } : {}, r.eintragId ? { eintragId: r.eintragId } : {}), app().jetzt());
        gewaehlt = x.id;
        return x.state;
      });
    };
    oeffne([ui().feld('Reise', titel), h('div', { class: 'feld-reihe' }, ui().feld('Von', von), ui().feld('Bis', bis)), ui().feld('Budget (wenn du magst)', budget), fehler,
      ui().knoepfe('Speichern', ok, r.id ? h('button', { class: 'link', type: 'button', onclick: () => ui().sicher('„' + r.titel + '“ löschen?', 'Löschen', () => aendern((st, j) => KU.stuecke.loeschen(st, r.id, j))) }, 'Löschen') : null)], r.id ? 'Reise bearbeiten' : 'Neue Reise');
  }

  function liste(r, [id, name]) {
    const p = KU.reisen.punkte(r, id), offen = p.filter(x => !x.fertig), fertig = p.filter(x => x.fertig);
    const ideen = KU.reisen.IDEEN[id].filter(t => !p.some(x => x.text.toLowerCase() === t.toLowerCase())).slice(0, p.length ? 3 : 7);
    return ui().karte([name, p.length ? h('span', { class: 'leise' }, id === 'orte' ? String(p.length) : offen.length ? offen.length + ' offen' : 'alles bereit') : null],
      [...offen, ...fertig].map(x => h('div', { class: 'plan-zeile' + (x.fertig ? ' fertig' : ''), style: { '--f': 'var(--sora)' } },
        h('button', { class: 'kreis-knopf klein' + (x.fertig ? ' an' : ''), 'aria-label': (x.fertig ? 'Doch offen: ' : 'Erledigt: ') + x.text, onclick: () => aendern((st, j) => KU.reisen.abhaken(st, r.id, id, x.id, j)) }, x.fertig ? '✓' : ''),
        h('span', { class: 'plan-titel' }, x.text), h('button', { class: 'weg-knopf', 'aria-label': x.text + ' entfernen', onclick: () => aendern((st, j) => KU.reisen.weg(st, r.id, id, x.id, j)) }, '×'))),
      ui().dazuFeld(id, id === 'orte' ? 'Ein Ort, ein Café, ein Museum …' : 'Was noch?', t => aendern((st, j) => KU.reisen.dazu(st, r.id, id, t, j))),
      ideen.length ? h('div', { class: 'wahl-chips ideen' }, ideen.map(t => h('button', { class: 'wahl-chip vorschlag', 'aria-pressed': 'false', onclick: () => aendern((st, j) => KU.reisen.dazu(st, r.id, id, t, j)) }, '＋ ' + t))) : null);
  }

  function geld(r) {
    const aus = KU.reisen.ausgegeben(r), rest = r.budget ? Math.round((r.budget - aus) * 100) / 100 : null;
    const text = h('input', { type: 'text', placeholder: 'Wofür?', 'aria-label': 'Wofür?' }), betrag = h('input', { type: 'text', inputmode: 'decimal', placeholder: '€', 'aria-label': 'Betrag in Euro' });
    const los = () => {
      if (!(Number(betrag.value.replace(',', '.')) > 0)) { melde('Bitte einen Betrag eintragen'); return betrag.focus(); }
      aendern((st, j) => KU.reisen.ausgabe(st, r.id, { text: text.value, betrag: betrag.value }, j));
    };
    betrag.addEventListener('keydown', e => { if (e.key === 'Enter') los(); });
    return ui().karte(['Budget', r.budget ? h('span', { class: 'leise' }, rest >= 0 ? 'noch ' + euro(rest) : euro(-rest) + ' darüber') : null],
      r.budget ? h('div', { class: 'balken' }, h('div', { style: { width: Math.min(100, aus / r.budget * 100) + '%', background: 'var(--sora)' } })) : null,
      h('p', { class: 'leise' }, r.budget ? euro(aus) + ' von ' + euro(r.budget) : aus ? 'Bisher ' + euro(aus) : 'Was die Reise kostet, sammelt sich hier.'),
      (r.ausgaben || []).map(a => h('div', { class: 'plan-zeile' }, h('span', { class: 'plan-titel' }, a.text), h('span', { class: 'leise' }, euro(a.betrag)), h('button', { class: 'weg-knopf', 'aria-label': a.text + ' entfernen', onclick: () => aendern((st, j) => KU.reisen.ausgabeWeg(st, r.id, a.id, j)) }, '×'))),
      h('div', { class: 'dazu-feld' }, text, h('span', { class: 'betrag' }, betrag), h('button', { class: 'ziel-plus', 'aria-label': 'Ausgabe eintragen', onclick: los }, '＋')));
  }

  function notiz(r) {
    const f = h('textarea', { rows: '4', placeholder: 'Flugnummer, Adresse, was du nicht vergessen willst …', 'aria-label': 'Notizen', onchange: () => aendern((st, j) => KU.stuecke.speichern(st, { id: r.id, notiz: f.value }, j).state) }, r.notiz || '');
    return h('div', { class: 'karte notiz-karte' }, h('h3', {}, 'Notizen'), f);
  }

  function kopfKarte(r, heute) {
    return h('div', { class: 'reise-kopf' }, h('div', {}, h('h2', {}, r.titel), h('p', { class: 'leise' }, [KU.reisen.zeitraum(r), r.gemacht ? 'schön war’s' : KU.reisen.wann(r, heute)].filter(Boolean).join(' · '))),
      h('div', { class: 'reihe-knoepfe' }, h('button', { class: 'knopf', onclick: () => fenster(r) }, 'Bearbeiten'),
        r.gemacht || !r.von || r.von <= heute ? h('button', { class: 'knopf', onclick: () => { aendern((st, j) => KU.reisen.gemacht(st, r.id, !r.gemacht, j)); if (!r.gemacht) melde('Schön, dass du dort warst.'); } }, r.gemacht ? 'Doch noch offen' : 'Reise abschließen') : null));
  }

  function render(el) {
    const s = app().state, heute = app().heute(), g = KU.reisen.geordnet(s, heute), alle = [...g.kommend, ...g.vergangen];
    const r = alle.find(x => x.id === gewaehlt) || alle[0] || null;
    const zeile = x => h('button', { class: 'reise-zeile', 'aria-pressed': String(x === r), onclick: () => { gewaehlt = x.id; app().zeichnen(); } }, h('strong', {}, x.titel), h('span', { class: 'leise' }, x.gemacht ? 'schön war’s' : KU.reisen.wann(x, heute)));
    const ideen = KU.reisen.ausZielen(s);
    el.append(ui().kopf('Reisen', h('button', { class: 'knopf haupt', onclick: () => fenster() }, '＋ Neue Reise')));
    if (ideen.length) el.append(h('div', { class: 'karte' }, h('p', { class: 'leise' }, 'Aus deinen Jahreszielen, bereit zum Planen.'),
      h('div', { class: 'wahl-chips' }, ideen.map(x => h('button', { class: 'wahl-chip vorschlag', 'aria-pressed': 'false', onclick: () => fenster(x) }, '＋ ' + x.titel)))));
    if (!r) { if (!ideen.length) el.append(h('div', { class: 'karte' }, h('p', { class: 'leise' }, 'Zeitraum, Orte, Packliste und Budget: hier hat jede Reise ihren Platz.'))); return; }
    el.append(h('div', { class: 'reise-wahl' }, alle.map(zeile)), kopfKarte(r, heute),
      ui().spalten([liste(r, KU.reisen.LISTEN[0]), liste(r, KU.reisen.LISTEN[1])], [liste(r, KU.reisen.LISTEN[2]), geld(r), notiz(r)]));
  }

  root.KU.uiReisen = { render };
})(typeof globalThis !== 'undefined' ? globalThis : this);
