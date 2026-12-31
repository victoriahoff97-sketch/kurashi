// Reisen: #/reisen zeigt jede Reise als großes Bildfeld, #/reisen/<id> den Planer mit Tagen, Budget, Fotos und Listen.
(function (root) {
  const KU = root.KU;
  const { h, oeffne, schliesse, melde } = KU.dom;
  const app = () => KU.app;
  const ui = () => KU.uiSeiten;
  const R = () => KU.reisen;
  const breit = () => root.matchMedia('(min-width: 900px)').matches;
  const auf = new Set();
  let tagNr = {}, topf = 'essen';
  const euro = n => n.toLocaleString('de-DE', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }) + ' €';
  const aendern = fn => app().aendern(st => fn(st, app().jetzt()));
  const hin = id => { location.hash = '#/reisen' + (id ? '/' + id : ''); };

  // --- Titelbild --- eigenes Foto, sonst das gewählte aus Wikimedia Commons, sonst eine gezeichnete Landschaft
  const LANDSCHAFT = '<svg viewBox="0 0 800 300" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><circle cx="610" cy="92" r="38" fill="#fff" opacity=".28"/><path d="M0 210 140 110l90 70 120-120 130 130 90-60 230 130v40H0Z" fill="#000" opacity=".16"/><path d="M0 250l180-80 130 60 170-90 140 80 180-60v140H0Z" fill="#000" opacity=".22"/></svg>';
  const quelle = (s, r) => { const e = r.eigenes && KU.stuecke.finde(s, r.eigenes); return (e && e.daten) || (/^https:/.test(r.bild || '') ? r.bild : null); };
  function bild(s, r) {
    const url = quelle(s, r), el = h('span', { class: 'reise-bild' }, h('span', { html: LANDSCHAFT }));
    if (url) el.append(h('img', { src: url, alt: '', style: url === r.bild && r.bildOrt ? { objectPosition: r.bildOrt } : {}, referrerpolicy: 'no-referrer', decoding: 'async', onerror: ev => ev.target.remove() }));
    return el;
  }

  // Die Suche dort ist öfter überlastet, die nach Themen sortierten Sammlungen antworten auch dann
  async function commons(text, sammlung) {
    const wo = sammlung ? { generator: 'categorymembers', gcmtype: 'file', gcmlimit: '100', gcmtitle: 'Category:' + text } : { generator: 'search', gsrnamespace: '6', gsrlimit: '30', gsrsearch: 'filetype:bitmap ' + text };
    const p = new URLSearchParams({ action: 'query', ...wo, prop: 'imageinfo', iiprop: 'url|size|extmetadata', iiextmetadatafilter: 'Artist|LicenseShortName', iiurlwidth: '330', format: 'json', origin: '*' });
    const a = await fetch('https://commons.wikimedia.org/w/api.php?' + p, { referrerPolicy: 'no-referrer', credentials: 'omit' }), j = await a.json();
    if (!a.ok || j.error) throw new Error('netz');
    const klar = x => { const d = new DOMParser().parseFromString(String((x || {}).value || ''), 'text/html'); return d.body.textContent.trim().replace(/\s+/g, ' '); };
    return Object.values((j.query || {}).pages || {}).sort((a, b) => (a.index || 0) - (b.index || 0)).map(x => ({ x, i: (x.imageinfo || [])[0] })).filter(({ i }) => i && i.width >= 1300 && i.width > i.height * 1.15 && /\/330px-/.test(i.thumburl || '')).map(({ x, i }) => {
      const klein = i.thumburl.split('?')[0];
      return { klein, gross: klein.replace('/330px-', '/1280px-'), name: [klar((i.extmetadata || {}).Artist).slice(0, 60), klar((i.extmetadata || {}).LicenseShortName)].filter(Boolean).join(', '), seite: i.descriptionurl, titel: x.title.replace(/^File:|\.\w+$/g, '') };
    });
  }

  function fotoWaehlen(r, danach) {
    const f = h('input', { type: 'file', accept: 'image/*', multiple: !danach, onchange: async () => {
      for (const datei of f.files) {
        let d;
        try { d = await KU.uiCover.verkleinern(datei, 900, 900, 0.72); } catch (e) { melde('Dieses Bild lässt sich nicht öffnen.'); continue; }
        if (!R().platz(app().state, d.length)) { melde('Der Platz für Fotos ist voll. Lösch dafür ein älteres.'); break; }
        aendern((st, j) => { const s = R().bildDazu(st, r.id, d, j); return danach ? danach(s, R().bilder(s, r.id).pop().id, j) : s; });
      }
    } });
    f.click();
  }
  function bildFenster(r) {
    const text = h('input', { type: 'search', value: r.titel, 'aria-label': 'Suchen nach', enterkeyhint: 'search' }), raster = h('div', { class: 'reise-bildwahl', 'aria-live': 'polite' });
    const nimm = t => { schliesse(); aendern((st, j) => KU.stuecke.speichern(st, { id: r.id, bild: t.gross, bildVon: { name: t.name, seite: t.seite }, bildOrt: null, eigenes: null }, j).state); };
    const los = async () => {
      raster.textContent = 'Ich sehe nach …';
      let l = null;
      const wort = text.value.trim() || r.titel;
      try { l = await commons(wort); } catch (e) { try { l = await commons(wort, true); if (!l.length) l = null; } catch (e2) { /* unten */ } }
      raster.innerHTML = '';
      if (!l || !l.length) return raster.append(h('p', { class: 'leise' }, l ? 'Dazu gibt es kein Bild. Versuch es mit einem Ort oder Bauwerk.' : 'Die Bildersuche antwortet gerade nicht. Versuch es gleich noch einmal.'));
      raster.append(...l.slice(0, 12).map(t => h('button', { type: 'button', 'aria-label': t.titel, onclick: () => nimm(t) }, h('img', { src: t.klein, alt: '', loading: 'lazy', referrerpolicy: 'no-referrer' }))));
    };
    text.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); los(); } });
    oeffne([h('div', { class: 'cover-suche', 'data-ruhig': true }, text, h('button', { class: 'knopf', type: 'button', onclick: los }, 'Suchen')), raster,
      h('div', { class: 'reihe-knoepfe' }, h('button', { class: 'knopf', type: 'button', onclick: () => { schliesse(); fotoWaehlen(r, (s, id, j) => KU.stuecke.speichern(s, { id: r.id, eigenes: id }, j).state); } }, 'Eigenes Foto'), h('span', { class: 'dehnen' }), h('button', { class: 'knopf', type: 'button', onclick: schliesse }, 'Abbrechen'))], 'Titelbild');
    los();
  }

  function fenster(r = {}) {
    const titel = h('input', { type: 'text', value: r.titel || '', placeholder: 'Wohin geht es?' });
    const von = h('input', { type: 'date', value: r.von || '' }), bis = h('input', { type: 'date', value: r.bis || '' });
    const fehler = h('div', { class: 'fehler', 'aria-live': 'polite' });
    const ok = () => {
      if (!titel.value.trim()) { fehler.textContent = 'Wohin geht es?'; return; }
      if (von.value && bis.value && bis.value < von.value) { fehler.textContent = 'Die Rückreise liegt vor der Anreise.'; return; }
      let id = r.id;
      schliesse();
      aendern((st, j) => {
        const x = KU.stuecke.speichern(st, Object.assign({ art: 'reise', titel: titel.value, von: von.value || null, bis: bis.value || null }, r.id ? { id: r.id } : {}, r.eintragId ? { eintragId: r.eintragId } : {}), j);
        id = x.id;
        return x.state;
      });
      if (!r.id) hin(id);
    };
    const abschluss = r.id && (r.gemacht || !r.von || r.von <= app().heute()) ? h('button', { class: 'knopf', type: 'button', onclick: () => { schliesse(); aendern((st, j) => R().gemacht(st, r.id, !r.gemacht, j)); if (!r.gemacht) melde('Schön, dass du dort warst.'); } }, r.gemacht ? 'Doch noch offen' : 'Reise abschließen') : null;
    oeffne([r.id ? h('div', { 'data-ruhig': true }) : null, ui().feld('Reise', titel), h('div', { class: 'feld-reihe' }, ui().feld('Von', von), ui().feld('Bis', bis)), h('p', { class: 'leise' }, 'Das Datum kann offen bleiben. Tagespläne gehen auch ohne.'), abschluss ? h('div', { class: 'buch-wege' }, abschluss) : null, fehler,
      ui().knoepfe('Speichern', ok, r.id ? h('button', { class: 'link', type: 'button', onclick: () => ui().sicher('„' + r.titel + '“ mit Plänen und Fotos löschen?', 'Löschen', () => { hin(); aendern((st, j) => R().loeschen(st, r.id, j)); }) }, 'Löschen') : null)], r.id ? 'Reise bearbeiten' : 'Neue Reise');
  }

  // --- Tagespläne ---
  const tagName = t => (t.tag ? KU.zeit.wochentagName(t.tag).slice(0, 2) + ', ' + KU.zeit.datumLang(t.tag) : '');
  function punktFenster(r, nr, p) {
    const zeit = h('input', { type: 'time', value: p.zeit }), text = h('input', { type: 'text', value: p.text });
    const tage = R().tage(r), wahl = h('select', {}, tage.map(t => h('option', { value: String(t.nr), selected: t.nr === nr }, 'Tag ' + t.nr + (t.tag ? ' · ' + tagName(t) : ''))));
    oeffne([h('div', { 'data-ruhig': true }), ui().feld('Was', text), h('div', { class: 'feld-reihe' }, ui().feld('Uhrzeit', zeit), ui().feld('Tag', wahl)),
      ui().knoepfe('Speichern', () => { if (!text.value.trim()) return text.focus(); schliesse(); aendern((st, j) => R().punktAendern(st, r.id, nr, p.id, { zeit: zeit.value, text: text.value, nach: Number(wahl.value) }, j)); },
        h('button', { class: 'link', type: 'button', onclick: () => { schliesse(); aendern((st, j) => R().punktWeg(st, r.id, nr, p.id, j)); } }, 'Entfernen'))], 'Im Tagesplan');
  }
  const tagKarte = (r, t) => h('section', { class: 'reise-tag' }, h('h4', {}, 'Tag ' + t.nr, h('small', {}, tagName(t))),
    t.punkte.length ? h('div', { class: 'reise-ablauf' }, t.punkte.map(p => h('button', { class: 'reise-punkt', onclick: () => punktFenster(r, t.nr, p) }, h('span', { class: 'reise-zeit' }, p.zeit), h('span', {}, p.text)))) : null,
    ui().dazuFeld('tag-' + t.nr, 'z. B. 9:30 Café', x => aendern((st, j) => R().punktDazu(st, r.id, t.nr, x, j))));
  function tageBlock(r) {
    const tage = R().tage(r), heute = tage.find(t => t.tag === app().heute()), nr = Math.min(tagNr[r.id] || (heute ? heute.nr : 1), tage.length);
    const mehr = r.von ? null : h('button', { class: 'link', onclick: () => { tagNr[r.id] = tage.length + 1; aendern((st, j) => KU.stuecke.speichern(st, { id: r.id, anzahl: tage.length + 1 }, j).state); } }, '＋ Tag');
    return h('div', { class: 'karte reise-tage' }, h('div', { class: 'plan-kopf' }, h('h3', {}, 'Tagespläne'), mehr),
      breit() ? h('div', { class: 'reise-raster' }, tage.map(t => tagKarte(r, t)))
        : [h('div', { class: 'reise-tagwahl' }, tage.map(t => h('button', { class: 'reise-tagknopf' + (t.punkte.length ? ' voll' : ''), 'aria-pressed': String(t.nr === nr), 'aria-label': 'Tag ' + t.nr + ' ' + tagName(t), onclick: () => { tagNr[r.id] = t.nr; app().zeichnen(); } }, h('b', {}, String(t.nr)), h('small', {}, t.tag ? KU.zeit.wochentagName(t.tag).slice(0, 2) : 'Tag')))), tagKarte(r, tage[nr - 1])]);
  }

  // Am Handy ist alles außer den Tagen zugeklappt, der Kopf sagt schon das Wichtigste
  function klappe(id, titel, stand, ...inhalt) {
    if (breit()) return ui().karte([titel, stand ? h('span', { class: 'leise' }, stand) : null], inhalt);
    return h('details', { class: 'karte reise-klappe', open: auf.has(id), ontoggle: e => { e.target.open ? auf.add(id) : auf.delete(id); } }, h('summary', {}, h('span', {}, titel), stand ? h('span', { class: 'leise' }, stand) : null), inhalt);
  }

  function liste(r, [id, name]) {
    const p = R().punkte(r, id), offen = p.filter(x => !x.fertig), fertig = p.filter(x => x.fertig), ort = id === 'orte';
    const ideen = R().IDEEN[id].filter(t => !p.some(x => x.text.toLowerCase() === t.toLowerCase())).slice(0, p.length ? 3 : 7);
    const aufTag = x => oeffne([h('div', { class: 'wahl-chips' }, R().tage(r).map(t => h('button', { type: 'button', class: 'wahl-chip', onclick: () => { schliesse(); tagNr[r.id] = t.nr; aendern((st, j) => R().ortAufTag(st, r.id, x.id, t.nr, j)); melde('Steht bei Tag ' + t.nr); } }, 'Tag ' + t.nr))), h('div', { class: 'reihe-knoepfe' }, h('button', { class: 'knopf', onclick: schliesse }, 'Abbrechen'))], x.text + ': an welchem Tag?');
    return klappe(id, name, p.length ? (ort ? String(p.length) : offen.length ? offen.length + ' offen' : 'alles bereit') : '',
      [...offen, ...fertig].map(x => h('div', { class: 'plan-zeile' + (x.fertig ? ' fertig' : ''), style: { '--f': 'var(--sora)' } },
        ort ? null : h('button', { class: 'kreis-knopf klein' + (x.fertig ? ' an' : ''), 'aria-label': (x.fertig ? 'Doch offen: ' : 'Erledigt: ') + x.text, onclick: () => aendern((st, j) => R().abhaken(st, r.id, id, x.id, j)) }, x.fertig ? '✓' : ''),
        h('span', { class: 'plan-titel' }, x.text), ort ? h('button', { class: 'knopf klein', onclick: () => aufTag(x) }, 'Einplanen') : null, h('button', { class: 'weg-knopf', 'aria-label': x.text + ' entfernen', onclick: () => aendern((st, j) => R().weg(st, r.id, id, x.id, j)) }, '×'))),
      ui().dazuFeld(id, ort ? 'Ein Ort, ein Café, ein Museum …' : 'Was noch?', t => aendern((st, j) => R().dazu(st, r.id, id, t, j))),
      ideen.length ? h('div', { class: 'wahl-chips ideen' }, ideen.map(t => h('button', { class: 'wahl-chip vorschlag', 'aria-pressed': 'false', onclick: () => aendern((st, j) => R().dazu(st, r.id, id, t, j)) }, '＋ ' + t))) : null);
  }

  // --- Budget ---
  function budgetFenster(r) {
    const b = R().budget(r), felder = b.toepfe.map(t => [t, h('input', { type: 'number', inputmode: 'numeric', min: '0', value: t.geplant || '', placeholder: '€' })]);
    const gesamt = h('input', { type: 'number', inputmode: 'numeric', min: '0', value: r.budget || '', placeholder: 'ergibt sich aus den Feldern darüber' });
    oeffne([h('div', { 'data-ruhig': true }), h('div', { class: 'topf-felder' }, felder.map(([t, f]) => ui().feld(t.name, f))), ui().feld('Insgesamt', gesamt),
      ui().knoepfe('Speichern', () => { schliesse(); aendern((st, j) => KU.stuecke.speichern(felder.reduce((s, [t, f]) => R().topfSetzen(s, r.id, t.id, Number(f.value), j), st), { id: r.id, budget: Number(gesamt.value) || null }, j).state); })], 'Budget planen');
  }
  function geld(r) {
    const b = R().budget(r), rest = Math.round((b.geplant - b.aus) * 100) / 100, sichtbar = b.toepfe.filter(t => t.geplant || t.aus);
    const text = h('input', { type: 'text', placeholder: 'Wofür?', 'aria-label': 'Wofür?' }), betrag = h('input', { type: 'text', inputmode: 'decimal', placeholder: '€', 'aria-label': 'Betrag in Euro' });
    const wo = h('select', { class: 'topf-wahl', 'aria-label': 'Topf', onchange: () => { topf = wo.value; } }, b.toepfe.map(t => h('option', { value: t.id, selected: t.id === topf }, t.name)));
    const los = () => {
      if (!(Number(betrag.value.replace(',', '.')) > 0)) { melde('Bitte einen Betrag eintragen'); return betrag.focus(); }
      const name = b.toepfe.find(t => t.id === wo.value).name;
      aendern((st, j) => R().ausgabe(st, r.id, { text: text.value.trim() || name, betrag: betrag.value, topf: wo.value }, j));
    };
    betrag.addEventListener('keydown', e => { if (e.key === 'Enter') los(); });
    return klappe('geld', 'Budget', b.geplant ? (rest >= 0 ? 'noch ' + euro(rest) : euro(-rest) + ' darüber') : b.aus ? euro(b.aus) : '',
      b.geplant ? h('div', { class: 'geld-gross' }, h('strong', {}, euro(b.aus)), h('span', { class: 'leise' }, ' von ' + euro(b.geplant))) : null,
      sichtbar.map(t => h('div', { class: 'topf' + (t.geplant && t.aus > t.geplant ? ' drueber' : '') }, h('span', {}, t.name), h('span', { class: 'leise' }, t.geplant ? euro(t.aus) + ' von ' + euro(t.geplant) : euro(t.aus)), h('div', { class: 'balken' }, h('div', { style: { width: (t.geplant ? Math.min(100, t.aus / t.geplant * 100) : 100) + '%' } })))),
      h('button', { class: 'knopf klein', onclick: () => budgetFenster(r) }, b.geplant ? 'Budget ändern' : 'Budget planen'),
      (r.ausgaben || []).length ? h('div', { class: 'ausgaben' }, r.ausgaben.slice().reverse().map(a => h('div', { class: 'plan-zeile' }, h('span', { class: 'plan-titel' }, a.text), h('span', { class: 'leise' }, euro(a.betrag)), h('button', { class: 'weg-knopf', 'aria-label': a.text + ' entfernen', onclick: () => aendern((st, j) => R().ausgabeWeg(st, r.id, a.id, j)) }, '×')))) : null,
      h('div', { class: 'dazu-feld ausgabe-neu' }, text, h('span', { class: 'betrag' }, betrag), wo, h('button', { class: 'ziel-plus', 'aria-label': 'Ausgabe eintragen', onclick: los }, '＋')));
  }

  // --- Fotos und Notizen ---
  function fotos(s, r) {
    const l = R().bilder(s, r.id);
    const gross = b => oeffne([h('img', { class: 'foto-gross', src: b.daten, alt: '' }), ui().knoepfe('Als Titelbild', () => { schliesse(); aendern((st, j) => KU.stuecke.speichern(st, { id: r.id, eigenes: b.id }, j).state); }, h('button', { class: 'link', type: 'button', onclick: () => ui().sicher('Dieses Foto löschen?', 'Löschen', () => aendern((st, j) => R().bildWeg(st, b.id, j))) }, 'Löschen'))], 'Foto');
    return klappe('fotos', 'Bilder', l.length ? String(l.length) : '', h('div', { class: 'foto-raster' }, l.map(b => h('button', { 'aria-label': 'Foto ansehen', onclick: () => gross(b) }, h('img', { src: b.daten, alt: '' }))), h('button', { class: 'foto-neu', 'aria-label': 'Fotos hinzufügen', onclick: () => fotoWaehlen(r) }, '＋')));
  }
  function notiz(r) {
    const f = h('textarea', { rows: '4', placeholder: 'Flugnummer, Adresse, was du nicht vergessen willst …', 'aria-label': 'Notizen', onchange: () => aendern((st, j) => KU.stuecke.speichern(st, { id: r.id, notiz: f.value }, j).state) }, r.notiz || '');
    return h('div', { class: 'notiz-karte' }, klappe('notiz', 'Notizen', '', f));
  }

  function planer(el, s, r) {
    const heute = app().heute(), von = !r.eigenes && r.bild && r.bildVon;
    el.append(h('div', {}, h('div', { class: 'reise-titel' }, bild(s, r), h('a', { class: 'reise-zurueck', href: '#/reisen' }, '‹ Reisen'),
      h('div', { class: 'reise-worte' }, h('h1', {}, r.titel), h('p', {}, [R().zeitraum(r), r.gemacht ? 'schön war’s' : R().wann(r, heute)].filter(Boolean).join(' · '))),
      h('div', { class: 'reise-knoepfe' }, h('button', { onclick: () => bildFenster(r) }, 'Bild'), h('button', { onclick: () => fenster(r) }, 'Bearbeiten'))),
      von && /^https:/.test(von.seite || '') ? h('p', { class: 'bild-von' }, 'Bild: ', h('a', { href: von.seite, target: '_blank', rel: 'noopener noreferrer' }, von.name)) : null,
      tageBlock(r), ui().spalten([geld(r), liste(r, R().LISTEN[2]), notiz(r)], [fotos(s, r), liste(r, R().LISTEN[0]), liste(r, R().LISTEN[1])])));
  }

  const feld = x => { const s = app().state, heute = app().heute(), n = R().tage(x).filter(t => t.punkte.length).length; return h('a', { class: 'reise-feld', href: '#/reisen/' + x.id }, bild(s, x), h('span', { class: 'reise-worte' }, h('strong', {}, x.titel), h('span', {}, [R().zeitraum(x), x.gemacht ? 'schön war’s' : R().wann(x, heute), n ? (n === 1 ? 'ein Tag geplant' : n + ' Tage geplant') : ''].filter(Boolean).join(' · ')))); };

  function render(el) {
    const s = app().state, heute = app().heute(), id = decodeURIComponent((location.hash.match(/^#\/?reisen\/([^?]+)/) || [])[1] || ''), r = id && KU.stuecke.finde(s, id);
    if (r) return planer(el, s, r);
    const g = R().geordnet(s, heute), ideen = R().ausZielen(s);
    el.append(h('div', {}, ui().kopf('Reisen', h('button', { class: 'knopf haupt', onclick: () => fenster() }, '＋ Reise')),
      h('div', { class: 'reise-felder' }, g.kommend.map(feld), ideen.map(x => h('button', { class: 'reise-feld leer', onclick: () => fenster(x) }, bild(s, x), h('span', { class: 'reise-worte' }, h('strong', {}, x.titel), h('span', {}, 'aus deinen Jahreszielen, jetzt planen'))))),
      !g.kommend.length && !ideen.length ? h('div', { class: 'karte' }, h('p', { class: 'leise' }, 'Leg eine Reise an. Sie bekommt ein Bild, Tagespläne und ein Budget.')) : null,
      g.vergangen.length ? [h('h3', { class: 'reise-frueher' }, 'Schon erlebt'), h('div', { class: 'reise-felder frueher' }, g.vergangen.map(feld))] : null));
  }

  root.KU.uiReisen = { render, feld };
})(typeof globalThis !== 'undefined' ? globalThis : this);
