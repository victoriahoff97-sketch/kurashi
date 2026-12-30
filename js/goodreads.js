// Abgleich mit Goodreads über die öffentlichen Widgets, ohne Konto und Schlüssel. Hier steht nur, was gefragt, was davon geglaubt und was daraus wird;
// geholt wird in ui-goodreads.js. Es kommt nur etwas dazu oder in leere Felder, nie etwas anderes an die Stelle von Eigenem.
// Am Buch: grId = Nummer des Buchs in den eigenen Goodreads-Regalen, wenn es von dort kommt oder selbst zugeordnet wurde
(function (root) {
  const inNode = typeof module !== 'undefined' && module.exports;
  const mod = n => (inNode ? require('./' + n + '.js') : root.KU[n]);
  const REGALE = ['read', 'currently-reading', 'to-read'];
  const HOECHSTENS = 300, OHNE_ANHALT = 10, LUECKE = 25;
  const BILDER = /^https:\/\/(i|images|s)\.gr-assets\.com\/|^https:\/\/(m\.media-amazon|images-na\.ssl-images-amazon)\.com\//;

  // Profil-Link oder nur die Zahl; ohne Zahl (goodreads.com/name) geht es nicht
  function profilNummer(text) {
    const t = String(text || '').trim(), m = /^(\d{1,12})$/.exec(t) || /^(?:https?:\/\/)?(?:[a-z]+\.)?goodreads\.com\/(?:[a-z-]+\/)?(?:user\/show|review\/list)\/(\d{1,12})(?![\d])/i.exec(t);
    return m ? m[1] : null;
  }

  function adressen(nummer) {
    if (!/^\d{1,12}$/.test(nummer)) throw new Error('nummer');
    const basis = 'https://www.goodreads.com/review/', gitter = (regal, i) => basis + 'grid_widget/' + nummer + '?' + new URLSearchParams({ cover_size: 'medium', num_books: '200', order: 'd', shelf: regal, sort: regal === 'read' ? 'date_read' : 'date_added', widget_id: String(i + 1) });
    // Dieses hier kennt nur Gelesenes, bringt dafür Autor und eigene Sterne mit
    return [...REGALE.map(gitter), basis + 'custom_widget/' + nummer + '?' + new URLSearchParams({ num_books: '200', order: 'd', shelf: 'read', show_author: '1', show_rating: '1', show_title: '1', sort: 'date_read', widget_id: '4' })];
  }

  // Läuft im abgeschotteten Rahmen, nachdem die vier Skripte ihre Kästen gefüllt haben. Muss für sich allein stehen
  function auslesen(marke, regale, ziel) {
    const nr = a => ((a && /\/review\/show\/(\d+)/.exec(a.getAttribute('href') || '')) || [])[1] || '';
    const text = e => (e ? e.textContent.trim() : '');
    const listen = {}, stand = {};
    regale.forEach((r, i) => {
      const k = document.getElementById('gr_grid_widget_' + (i + 1));
      stand[r] = k.querySelector('.gr_grid_container') ? 'da' : text(k) ? 'fremd' : 'stumm';
      listen[r] = [...k.querySelectorAll('.gr_grid_book_container a[title]')].map(a => ({ id: nr(a), titel: a.getAttribute('title'), bild: (a.querySelector('img') || { getAttribute: () => '' }).getAttribute('src') || '' }));
    });
    const WERT = { active: 1, '75pct': 0.75, '50pct': 0.5, '25pct': 0.25 };
    const sterne = [...document.querySelectorAll('#gr_custom_widget_4 [class^="gr_custom_each_container"]')].map(b => ({
      id: nr(b.querySelector('a')), autor: text(b.querySelector('[class^="gr_custom_author"] a')),
      sterne: [...b.querySelectorAll('[class^="gr_custom_rating"] img')].reduce((n, x) => n + (WERT[(/star_(\w+)\.png/.exec(x.getAttribute('src')) || [])[1]] || 0), 0) }));
    parent.postMessage({ art: 'kurashi-goodreads', marke, stand, listen, sterne }, ziel);
  }

  // Die Seite im Rahmen: nur Skripte von dieser einen Stelle bei Goodreads, keine Bilder, keine weiteren Verbindungen
  function rahmenSeite(nummer, marke, ziel) {
    if (!/^[a-z0-9]{8,64}$/i.test(marke)) throw new Error('marke');
    const js = x => JSON.stringify(x).replace(/</g, '\\u003c');
    return '<!DOCTYPE html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'nonce-' + marke + '\' https://www.goodreads.com/review/">' +
      '<div id="gr_grid_widget_1"></div><div id="gr_grid_widget_2"></div><div id="gr_grid_widget_3"></div><div id="gr_custom_widget_4"></div>' +
      adressen(nummer).map(a => '<script src="' + a.replace(/&/g, '&amp;') + '"></script>').join('') +
      '<script nonce="' + marke + '">(' + auslesen + ')(' + [marke, REGALE, ziel].map(js).join(',') + ')</script>';
  }

  const kurz = (x, n) => (typeof x === 'string' ? x.replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n) : '');
  const cover = x => (typeof x === 'string' && x.length < 500 && BILDER.test(x) && !/nophoto/.test(x) ? x.replace(/\._S[XY]\d+_\./, '._SX300_.') : '');
  // Was aus dem Rahmen kommt, ist fremd: nur die erwartete Form zählt. null = nicht für uns; {fehler} = 'stumm' oder 'profil'; sonst {read: [{id, titel, bild, autor, sterne}], …}
  function pruefen(d, marke) {
    if (!d || typeof d !== 'object' || d.art !== 'kurashi-goodreads' || d.marke !== marke || !d.listen || !d.stand) return null;
    if (REGALE.some(r => d.stand[r] === 'fremd')) return { fehler: 'profil' };
    if (REGALE.some(r => d.stand[r] !== 'da' || !Array.isArray(d.listen[r]))) return { fehler: 'stumm' };
    const dazu = new Map(), aus = {};
    for (const x of (Array.isArray(d.sterne) ? d.sterne : []).slice(0, HOECHSTENS)) {
      const n = x && x.sterne;
      if (x && /^\d{1,15}$/.test(x.id)) dazu.set(x.id, { autor: kurz(x.autor, 120), sterne: typeof n === 'number' && n > 0 && n <= 5 && n * 4 % 1 === 0 ? n : null });
    }
    for (const r of REGALE) {
      const da = new Set();
      aus[r] = d.listen[r].slice(0, HOECHSTENS).filter(x => x && typeof x.id === 'string' && /^\d{1,15}$/.test(x.id) && kurz(x.titel, 300) && !da.has(x.id) && da.add(x.id))
        .map(x => Object.assign({ id: x.id, titel: kurz(x.titel, 300), bild: cover(x.bild), autor: '', sterne: null }, dazu.get(x.id)));
    }
    return aus;
  }

  // Reihe und Band stehen bei Goodreads in Klammern hinter dem Titel
  const ohneReihe = t => t.replace(/(\S)\s+[(（][^()（）]*[)）]\s*$/, '$1').trim() || t;
  const kern = t => String(t || '').normalize('NFKC').toLowerCase().replace(/ß/g, 'ss').replace(/['’`´]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').replace(/(^| )(and|und)(?= |$)/g, ' ').replace(/ +/g, ' ').trim(); // „&“ und „and“ sind gleich
  const reihe = t => { const m = /\(([^()#]+?),?\s*#(\d+)\)\s*$/.exec(t); return m ? kern(m[1] + ' ' + m[2]) : null; };
  const erster = t => { const m = /\(([^()#]+?),?\s*#1\)\s*$/.exec(t); return m ? kern(m[1]) : null; };
  const vorne = t => kern(String(t || '').split(/:\s|\s[-–—]\s/)[0]);
  const zahlen = k => (k.match(/\d+/g) || []).join(' ');
  const nachname = a => kern(String(a || '').split(/[,&]/)[0]).split(' ').pop();
  function vertippt(a, b) { // höchstens ein Zeichen anders
    if (a.length < 8 || Math.abs(a.length - b.length) > 1) return false;
    let i = 0, j = 0;
    while (i < a.length && a[i] === b[i]) i++;
    while (j < Math.min(a.length, b.length) - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++;
    return Math.max(a.length, b.length) - i - j <= 1;
  }

  // 2 = dasselbe Buch, 1 = vielleicht, 0 = ein anderes
  function gleich(zeile, b) {
    if (b.grId === zeile.id || b.id === 'gr-r' + zeile.id) return 2;
    if (b.grId) return 0;
    const titel = ohneReihe(zeile.titel), a = kern(titel), k = kern(b.titel), von = nachname(zeile.autor), vonB = nachname(b.autor);
    const fremd = von && vonB && von !== vonB;
    if (a && (a === k || a === kern(ohneReihe(b.titel)) || kern(zeile.titel) === k)) return fremd ? 1 : 2;
    if (!a || !k || fremd) return 0;
    // „Silo 3: Exit“ ist „Exit (Silo, #3)“
    const band = reihe(zeile.titel);
    if (band && kern(band + ' ' + a) === k) return 2;
    if (band && (band === k || band === vorne(b.titel) || erster(zeile.titel) === k)) return 1;
    if (vorne(titel) === vorne(b.titel) && vorne(titel).length > 3) return 1;
    const [klein, gross] = a.length < k.length ? [a, k] : [k, a];
    return (klein.length > 5 && gross.startsWith(klein + ' ')) || (zahlen(a) === zahlen(k) && vertippt(a, k)) ? 1 : 0;
  }

  const VORRANG = { read: ['gelesen', 'laeuft', 'stapel', 'abgebrochen'], 'currently-reading': ['laeuft', 'stapel', 'gelesen', 'abgebrochen'], 'to-read': ['laeuft', 'stapel', 'gelesen', 'abgebrochen'] };
  const volleTage = b => b.stand === 'gelesen' && /^\d{4}-\d{2}-\d{2}$/.test(b.fertig || '');

  // Was der Abgleich vorschlägt. antworten: {Nummer: true | false} auf „Ist das dasselbe Buch?“
  // {ergaenzen: [{buch, felder}], fraglich, laeuft, wunsch: [{zeile, buch}], gelesen: [{zeile, buch, nach, vor}]}; nach/vor = Lesedaten der Nachbarn im Goodreads-Regal
  function plan(state, daten, heute, antworten = {}) {
    const alle = mod('stuecke').liste(state, 'buch'), weg = (state.stuecke || []).filter(x => x.art === 'buch' && x.geloescht);
    const aus = { ergaenzen: [], fraglich: [], laeuft: [], wunsch: [], gelesen: [] };
    const paare = {}, vergeben = new Set();
    const beste = (r, l) => [...l].sort((a, b) => VORRANG[r].indexOf(a.stand) - VORRANG[r].indexOf(b.stand))[0] || null;
    // Erst das Sichere: was zugeordnet ist, steht für ein „vielleicht“ nicht mehr zur Wahl
    for (const r of REGALE) paare[r] = daten[r].map(zeile => {
      const sicher = alle.filter(b => gleich(zeile, b) === 2);
      sicher.forEach(b => vergeben.add(b.id));
      return { zeile, buch: beste(r, sicher), selbst: false };
    });
    for (const r of REGALE) for (const p of paare[r]) if (!p.buch && antworten[p.zeile.id] !== false) {
      const b = beste(r, alle.filter(x => !vergeben.has(x.id) && gleich(p.zeile, x) === 1));
      if (b && antworten[p.zeile.id]) { p.buch = b; p.selbst = true; vergeben.add(b.id); } else p.vielleicht = b;
    }

    // Gelesen heißt dort „irgendwann“, ohne Datum. Neu ist, was zwischen den Büchern des letzten Jahres steht; Älteres bleibt in Ruhe.
    // Als Anhalt zählt ein Buch nur, wenn sein Datum in die Reihe passt und nicht weit hinten steht: ohne Lesedatum rutscht es dort ans Ende
    const lese = paare.read, ab = mod('zeit').plusTage(heute, -365), anhalt = [];
    lese.forEach((p, i) => {
      const davor = anhalt[anhalt.length - 1] || { i: 0, tag: '9999' };
      if (p.buch && volleTage(p.buch) && p.buch.fertig >= ab && p.buch.fertig <= davor.tag && i - davor.i <= LUECKE) anhalt.push({ i, tag: p.buch.fertig });
    });
    const grenze = anhalt.length ? anhalt[anhalt.length - 1].i : Math.min(OHNE_ANHALT, lese.length);
    const nach = i => (anhalt.find(x => x.i > i) || {}).tag || null, vor = i => (anhalt.filter(x => x.i < i).pop() || {}).tag || null;
    // Hier Gelöschtes soll nicht jedes Mal wieder auftauchen
    const geloescht = (zeile, stand) => weg.some(b => b.stand === stand && gleich(zeile, b) === 2);

    const dran = {
      read: (p, i) => i < grenze && (p.buch ? ['stapel', 'laeuft'].includes(p.buch.stand) : !geloescht(p.zeile, 'gelesen')) && 'gelesen',
      'currently-reading': p => (p.buch ? p.buch.stand === 'stapel' : !geloescht(p.zeile, 'laeuft')) && 'laeuft',
      'to-read': p => !p.buch && !geloescht(p.zeile, 'stapel') && !schonDa.has(kern(ohneReihe(p.zeile.titel))) && 'wunsch',
    };
    const schonDa = new Set([...daten.read, ...daten['currently-reading']].map(z => kern(ohneReihe(z.titel))));
    for (const r of REGALE) paare[r].forEach((p, i) => {
      const { zeile, buch } = p, wohin = dran[r](p, i);
      if (buch) {
        const felder = {};
        if (p.selbst) felder.grId = zeile.id;
        if (!buch.autor && zeile.autor) felder.autor = zeile.autor;
        if (!buch.sterne && zeile.sterne && buch.stand === 'gelesen' && r === 'read') felder.sterne = zeile.sterne;
        if (!buch.cover && zeile.bild && !buch.hoeren) felder.cover = zeile.bild;
        if (Object.keys(felder).length && !aus.ergaenzen.some(x => x.buch.id === buch.id)) aus.ergaenzen.push({ buch, felder });
      }
      if (!wohin) return;
      if (p.vielleicht) aus.fraglich.push({ zeile, buch: p.vielleicht });
      else aus[wohin].push(wohin === 'gelesen' ? { zeile, buch, nach: nach(i), vor: vor(i) } : { zeile, buch });
    });
    return aus;
  }

  const gueltig = (tag, heute) => /^\d{4}-\d{2}-\d{2}$/.test(tag || '') && tag <= heute;
  const neuesBuch = (zeile, stand) => ({ id: 'gr-r' + zeile.id, art: 'buch', titel: ohneReihe(zeile.titel), autor: zeile.autor, seiten: null, seite: 0, stand, plan: null, hoeren: false,
    sprache: /[\u3040-\u30ff]/.test(zeile.titel) ? 'JA' : '', fertig: null, sterne: null, cover: zeile.bild || null, grId: zeile.id });

  // wahl: {laeuft: [Nummern], wunsch: [Nummern], gelesen: {Nummer: Tag}}. Rechnet mit dem Stand von jetzt, falls inzwischen etwas dazukam
  function anwenden(state, daten, antworten, wahl, jetzt) {
    const heute = mod('zeit').tagUndStunde(jetzt).tag, p = plan(state, daten, heute, antworten), S = mod('stuecke');
    let s = state, neu = 0, ergaenzt = 0;
    const setze = f => { s = S.speichern(s, f, jetzt).state; };
    for (const x of p.ergaenzen) { setze(Object.assign({ id: x.buch.id }, x.felder)); ergaenzt++; }
    for (const [liste, stand] of [['laeuft', 'laeuft'], ['wunsch', 'stapel']]) for (const { zeile, buch } of p[liste]) {
      if (!(wahl[liste] || []).includes(zeile.id)) continue;
      setze(buch ? { id: buch.id, stand } : neuesBuch(zeile, stand));
      neu++;
    }
    // Älteste zuerst, wie sie gelesen wurden
    for (const { zeile, buch } of [...p.gelesen].reverse()) {
      const tag = (wahl.gelesen || {})[zeile.id];
      if (!gueltig(tag, heute)) continue;
      if (!buch) setze(neuesBuch(zeile, 'laeuft'));
      s = mod('buecher').fertig(s, buch ? buch.id : 'gr-r' + zeile.id, { tag, sterne: (buch && buch.sterne) || zeile.sterne }, jetzt);
      neu++;
    }
    return { state: s, neu, ergaenzt };
  }

  const api = { REGALE, profilNummer, adressen, rahmenSeite, pruefen, ohneReihe, gleich, plan, anwenden };
  root.KU = root.KU || {};
  root.KU.goodreads = api;
  if (inNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
