// Cover zeigen, im Hintergrund nachholen und selbst aussuchen. Ohne Bild bekommt ein Buch einen gestalteten Einband.
(function (root) {
  const KU = root.KU;
  const { h, oeffne, schliesse, melde } = KU.dom;
  const C = () => KU.cover;
  const FARBEN = ['matcha', 'daidai', 'ai', 'budo', 'yamabuki', 'sora', 'murasaki', 'cha', 'sakura'];
  const PAUSE = 3300, SPERRE = 10 * 60000; // Apple erlaubt rund 20 Anfragen in der Minute
  const formen = new Map(), vorlaeufig = new Map(), versucht = new Set();
  let schlange = [], laeuft = false, appleAb = 0;
  // Vorläufiges bleibt nur auf diesem Gerät, damit es beim nächsten Öffnen gleich da ist
  const MERK = 'kurashi-cover';
  try { for (const [id, url] of Object.entries(JSON.parse(KU.ablage.ort().getItem(MERK)) || {})) vorlaeufig.set(id, url); } catch (e) { /* dann neu suchen */ }
  function vorlaeufigMerken(id, url) {
    if (url) vorlaeufig.set(id, url); else if (!vorlaeufig.delete(id)) return;
    try { KU.ablage.ort().setItem(MERK, JSON.stringify(Object.fromEntries(vorlaeufig))); } catch (e) { /* dann beim nächsten Mal wieder */ }
  }
  const warte = ms => new Promise(r => setTimeout(r, ms));

  function einband(b) {
    const zahl = [...b.titel].reduce((n, c) => (n * 31 + c.codePointAt(0)) % 9973, 7), laengstes = Math.max(...b.titel.split(/\s+/).map(w => w.length));
    return h('span', { class: 'einband muster' + zahl % 3, style: { '--f': 'var(--' + FARBEN[zahl % FARBEN.length] + ')', '--gr': Math.min(16, 132 / Math.max(6, laengstes), 62 / Math.sqrt(b.titel.length)) + 'cqw' } }, h('b', {}, b.titel), b.autor ? h('i', {}, b.autor) : null);
  }

  // Das Bild behält sein eigenes Format. Ein Hörbuch ist eine CD: kleine quadratische Hülle, dahinter schaut die Scheibe hervor
  function cover(b, klasse = '') {
    const huelle = b.hoeren ? h('span', { class: 'huelle' }, einband(b)) : null;
    const el = h('span', { class: 'cover ' + (huelle ? 'cd ' : '') + klasse, 'data-cover': b.id }, huelle ? [h('span', { class: 'scheibe' }), huelle] : einband(b));
    const url = C().istBild(b) ? b.cover : C().gesucht(b) ? null : vorlaeufig.get(b.id);
    if (!url) return el;
    if (!formen.has(url)) el.classList.add('kommt'); else if (!huelle) el.style.aspectRatio = formen.get(url);
    const img = h('img', { alt: '', referrerpolicy: 'no-referrer', decoding: 'async', onload: () => {
      const f = Math.min(1.1, Math.max(0.55, img.naturalWidth / img.naturalHeight || 0.667));
      formen.set(url, f); if (!huelle) el.style.aspectRatio = f; el.classList.remove('kommt');
    }, onerror: () => img.remove() });
    img.src = url;
    (huelle || el).append(img);
    return el;
  }

  // Gelesen oder gehört umgestellt: Buch und Hörbuch haben eigene Cover, sie tauschen den Platz (anderesBild).
  // Wird das Cover zum Hörbuch erst gesucht, bleibt so lange das vom Buch auf der Hülle
  function umstellen(alt, hoeren) {
    const b = KU.stuecke.finde(KU.app.state, alt.id) || alt; // inzwischen kann ein Cover dazugekommen sein
    const f = { hoeren, seiten: hoeren ? 100 : null, seite: hoeren && b.seiten ? Math.min(100, Math.round((b.seite || 0) / b.seiten * 100)) : 0 };
    if (b.cover === 'ohne' || /^data:/.test(b.cover || '')) return f;
    vorlaeufigMerken(b.id, hoeren && C().istBild(b) ? b.cover : null);
    versucht.delete(b.id);
    return Object.assign(f, { cover: b.anderesBild || null, anderesBild: C().istBild(b) ? b.cover : null });
  }

  async function suche(quelle, b, text) {
    const q = C().QUELLEN[quelle], a = await fetch(q.adresse(b, text), { referrerPolicy: 'no-referrer', credentials: 'omit' });
    if (!a.ok) throw new Error(String(a.status));
    return q.treffer(await a.json());
  }
  const apple = async (b, text) => {
    if (Date.now() < appleAb) return null;
    try { return await suche('apple', b, text); } catch (e) { appleAb = Date.now() + SPERRE; return null; }
  };
  const openlibrary = async (b, text) => { try { return await suche('openlibrary', b, text); } catch (e) { return null; } };

  // Sammelschuber und Schnappschüsse sind breiter als ein Buch: dann lieber der nächste Treffer
  const passt = (b, url) => new Promise(ok => {
    const img = new Image();
    img.referrerPolicy = 'no-referrer';
    img.onload = () => { const f = img.naturalWidth / img.naturalHeight; ok(img.naturalWidth > 80 && f > 0.5 && f < (b.hoeren ? 1.1 : 0.85)); };
    img.onerror = () => ok(false);
    img.src = url;
  });
  async function bester(b, liste) {
    let rest = liste || [];
    for (let i = 0; i < 4; i++) {
      const t = C().waehle(b, rest);
      if (!t || await passt(b, t.bild)) return t;
      rest = rest.filter(x => x !== t);
    }
    return null;
  }

  // Neues Bild überall einsetzen, wo das Buch gerade zu sehen ist
  function tauschen(b) {
    document.querySelectorAll('[data-cover="' + b.id + '"]').forEach(el => el.replaceWith(cover(b, el.className.replace(/^cover ?|\bcd ?| ?kommt/g, ''))));
    document.querySelectorAll('[data-ruecken="' + b.id + '"]').forEach(el => el.replaceWith(ruecken(b)));
  }

  async function hole(b) {
    const eins = await apple(b), w = await bester(b, eins);
    if (!eins && vorlaeufig.has(b.id)) return versucht.add(b.id); // da steht schon etwas, und Besseres gibt es gerade nicht
    const zwei = w ? null : await openlibrary(b), treffer = w || await bester(b, zwei) || (eins && vorlaeufig.has(b.id) ? { bild: vorlaeufig.get(b.id), autor: '' } : null);
    // Endgültig erst, wenn der erste Katalog geantwortet hat: nur er kennt die deutschen Ausgaben gut
    if (eins && (treffer || zwei)) { KU.app.still(st => C().merken(st, b.id, treffer, KU.app.jetzt())); vorlaeufigMerken(b.id, null); }
    else if (treffer) vorlaeufigMerken(b.id, treffer.bild);
    versucht.add(b.id);
    const neu = KU.stuecke.finde(KU.app.state, b.id);
    if (neu && treffer) tauschen(neu);
  }

  const offen = () => schlange.map(id => KU.stuecke.finde(KU.app.state, id)).filter(b => b && !C().gesucht(b) && !versucht.has(b.id));
  function status() {
    const el = document.getElementById('cover-status'), n = offen().length;
    if (el) el.textContent = laeuft && n ? 'Die Cover kommen nach und nach, noch ' + n + '.' : '';
  }
  // Der offene Katalog hat kein enges Limit: damit steht schnell überall ein Bild, das genaue kommt danach
  async function vorab() {
    const ohne = offen().filter(b => !vorlaeufig.has(b.id));
    const einer = async () => {
      for (let b = ohne.shift(); b && navigator.onLine; b = ohne.shift()) {
        const t = await bester(b, await openlibrary(b));
        const neu = t && !vorlaeufig.has(b.id) && KU.stuecke.finde(KU.app.state, b.id);
        if (!neu || C().gesucht(neu)) continue;
        vorlaeufigMerken(b.id, t.bild);
        tauschen(neu);
      }
    };
    await Promise.all([einer(), einer(), einer()]);
  }

  // Beginnt auf der Bücherseite und läuft weiter, solange die App offen ist
  async function nachholen(buecher) {
    schlange = buecher.map(b => b.id);
    if (laeuft) return status();
    laeuft = true;
    await warte(400);
    vorab();
    while (!document.hidden && navigator.onLine) {
      const b = offen()[0];
      if (!b) break;
      status();
      await hole(b);
      if (offen().length) await warte(Date.now() < appleAb ? 1200 : PAUSE);
    }
    laeuft = false;
    status();
  }

  // Filme und Serien: das Plakat holt sich jeder von Hand eingetragene Titel einmal selbst
  const filmMarke = f => [f.id, f.titel, f.jahr].join('|');
  let filmeLaufen = false;
  async function filmeNachholen() {
    if (filmeLaufen) return;
    filmeLaufen = true;
    for (;;) {
      const f = !document.hidden && navigator.onLine && KU.stuecke.liste(KU.app.state, 'film').find(x => !C().gesucht(x) && !versucht.has(filmMarke(x)));
      if (!f) break;
      versucht.add(filmMarke(f));
      const [wiki, tv] = await Promise.all([KU.uiTeilen.filmsuche(f.titel), KU.uiTeilen.seriensuche(f.titel)]), t = KU.teilen.plakat(f, wiki) || KU.teilen.plakat(f, tv);
      const da = KU.stuecke.finde(KU.app.state, f.id);
      if (!da || C().gesucht(da) || filmMarke(da) !== filmMarke(f) || (!t && (!wiki || !tv))) continue; // ohne Antwort beim nächsten Mal wieder
      KU.app.still(st => KU.stuecke.speichern(st, Object.assign({ id: f.id, cover: t ? t.cover : '' }, t && !f.jahr && t.jahr ? { jahr: t.jahr } : {}), KU.app.jetzt()).state);
      if (t) tauschen(KU.stuecke.finde(KU.app.state, f.id));
      await warte(500);
    }
    filmeLaufen = false;
  }

  // Eigenes Foto klein genug für den Abgleich
  async function verkleinern(datei, breite = 360, hoehe = 540, guete = 0.82) {
    const bild = await createImageBitmap(datei), f = Math.min(1, breite / bild.width, hoehe / bild.height);
    const c = h('canvas', {});
    c.width = Math.round(bild.width * f); c.height = Math.round(bild.height * f);
    c.getContext('2d').drawImage(bild, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', guete);
  }

  function waehlen(b) {
    const film = b.art === 'film', plakate = l => l && l.filter(t => t.cover).map(t => ({ titel: t.titel, autor: t.jahr ? String(t.jahr) : '', bild: t.cover }));
    const nimm = wert => { schliesse(); KU.app.aendern(st => KU.stuecke.speichern(st, { id: b.id, cover: wert }, KU.app.jetzt()).state); };
    const text = h('input', { type: 'search', value: film ? b.titel : C().frage(b), 'aria-label': 'Suchen nach', enterkeyhint: 'search' }), raster = h('div', { class: 'cover-wahl', 'aria-live': 'polite' });
    const los = async () => {
      raster.textContent = 'Ich sehe nach …';
      const [eins, zwei] = await Promise.all(film ? [KU.uiTeilen.filmsuche(text.value).then(plakate), KU.uiTeilen.seriensuche(text.value).then(plakate)] : [apple(b, text.value), openlibrary(b, text.value)]), alle = [...(eins || []), ...(zwei || [])].slice(0, 18);
      raster.innerHTML = '';
      if (!alle.length) raster.append(h('p', { class: 'leise' }, eins || zwei ? film ? 'Dazu gibt es kein Bild. Oft hilft der englische Titel.' : 'Dazu gibt es kein Bild. Oft hilft nur der Titel oder der Titel mit Autor.' : 'Die Kataloge antworten gerade nicht. Versuch es später noch einmal.'));
      raster.append(...alle.map(t => h('button', { type: 'button', 'aria-label': t.titel + (t.autor ? ' von ' + t.autor : ''), title: t.titel, onclick: () => nimm(t.bild) }, cover({ id: 'wahl', titel: t.titel || b.titel, autor: t.autor, cover: t.bild, hoeren: b.hoeren }))));
    };
    text.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); los(); } });
    const datei = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: async () => {
      if (!datei.files[0]) return;
      try { nimm(await verkleinern(datei.files[0])); } catch (e) { melde('Dieses Bild lässt sich nicht öffnen.'); }
    } });
    oeffne([h('div', { class: 'cover-suche', 'data-ruhig': true }, text, h('button', { class: 'knopf', type: 'button', onclick: los }, 'Suchen')), raster, datei,
      h('div', { class: 'buch-wege' }, h('button', { class: 'knopf', type: 'button', onclick: () => datei.click() }, 'Eigenes Foto'), h('button', { class: 'knopf', type: 'button', onclick: () => nimm('ohne') }, 'Schlichter Einband')),
      h('div', { class: 'reihe-knoepfe' }, h('button', { class: 'knopf', onclick: schliesse }, 'Abbrechen'))], film ? 'Plakat aussuchen' : 'Cover aussuchen');
    los();
  }

  // Buchrücken: die Farben kommen vom linken Rand des Covers, so sieht er dem echten ähnlich
  function ruecken(b) {
    const zahl = [...b.titel].reduce((n, c) => (n * 31 + c.codePointAt(0)) % 9973, 7), url = C().istBild(b) ? b.cover : C().gesucht(b) ? null : vorlaeufig.get(b.id);
    const breite = Math.max(25, Math.min(50, 14 + (b.seiten || 380) / 17)), hoehe = 150 + zahl % 5 * 8, gross = Math.max(10, Math.min(15, hoehe * 1.75 / b.titel.length, breite * .5));
    return h('span', { class: 'ruecken' + (b.sprache === 'EN' ? ' en' : ''), 'data-ruecken': b.id, style: { '--f': 'var(--' + FARBEN[zahl % FARBEN.length] + ')', '--b': breite + 'px', '--h': hoehe + 'px', '--gr': gross + 'px' } },
      url ? h('i', { style: { backgroundImage: 'url("' + url.replace(/["\\\n]/g, '') + '")' } }) : null, h('b', {}, b.titel));
  }

  root.KU.uiCover = { ruecken, verkleinern, cover, umstellen, nachholen, filmeNachholen, waehlen, vorlaeufig };
})(typeof globalThis !== 'undefined' ? globalThis : this);
