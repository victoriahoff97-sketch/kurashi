// Von Instagram an Kurashi geteilt: den Beitrag erkennen, seinen Text lesen und mögliche Filmtitel vorschlagen.
// Dazu die Filmsuche in der Wikipedia (ohne Konto; hinaus geht nur der Titel). Geholt wird in ui-teilen.js.
(function (root) {
  const inNode = typeof module !== 'undefined' && module.exports;

  function beitrag(text) {
    const m = /https?:\/\/(?:www\.)?instagram\.com\/(?:[\w.]+\/)?(reels?|p|tv)\/([\w-]{5,40})/i.exec(String(text || ''));
    return m ? { code: m[2], quelle: 'https://www.instagram.com/' + (m[1].toLowerCase() === 'p' ? 'p' : 'reel') + '/' + m[2] + '/' } : null;
  }
  const codeVon = quelle => (beitrag(quelle) || {}).code || null;

  const ZEICHEN = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
  const klartext = html => String(html).replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]*>/g, '').replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (g, k) => {
    if (k[0] !== '#') return ZEICHEN[k.toLowerCase()] || g;
    const n = /^#x/i.test(k) ? parseInt(k.slice(2), 16) : Number(k.slice(1));
    return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : '';
  });
  // Die öffentliche Einbettung eines Beitrags: Beschriftung und Vorschaubild; leer, wenn Instagram nichts zeigt
  function lies(html) {
    const t = String(html || ''), i = t.indexOf('class="Caption"'), b = /<img[^>]*class="EmbeddedMediaImage"[^>]*>/.exec(t), src = b && /\ssrc="([^"]+)"/.exec(b[0]);
    let text = '';
    if (i >= 0) {
      const e = t.indexOf('class="CaptionComments"', i), stueck = t.slice(t.indexOf('>', i) + 1, e > 0 ? t.lastIndexOf('<', e) : i + 20000);
      text = klartext(stueck.replace(/<a[^>]*class="CaptionUsername"[\s\S]*?<\/a>/, '')).replace(/[ \t]+\n/g, '\n').replace(/\n(?:[•.\-_⠀\s]*\n)+/g, '\n\n').trim();
    }
    return { text, bild: src ? klartext(src[1]) : null };
  }

  const ohneZier = z => z.replace(/#[^\s#]+/g, ' ').replace(/[\p{Extended_Pictographic}\u200d\ufe0f]/gu, ' ').replace(/\s+/g, ' ').trim();
  // Was im Text nach einem Titel aussieht: „Titel“, Titel (2024), Film: Titel, GROSSGESCHRIEBENES
  function vorschlaege(text) {
    const gut = [], dazu = t => {
      const x = ohneZier(t).replace(/^[\s\-–:,.·|\d)]*(?=\p{L})|[\s\-–:,.·|!]+$/gu, '').trim();
      if (x.length > 1 && x.length < 70 && x.split(' ').length <= 10 && !gut.some(g => g.toLowerCase() === x.toLowerCase())) gut.push(x);
    };
    const t = String(text || '');
    for (const m of t.matchAll(/(?:^|[\n.!?:,–|]|\p{Extended_Pictographic})[ \t\ufe0f]*([^\n.!?:,()|]{2,60}?)\s*\((?:19|20)\d\d\)/gu)) dazu(m[1]);
    for (const m of t.matchAll(/(?:🎬|🎥|🎞\ufe0f?|📽\ufe0f?|📺|🍿|\b(?:movie|film|title|titel|serie|series|anime|drama|show)(?: name)?\s*:)\s*:?\s*([^\n:(|]{2,60})/giu)) dazu(m[1]);
    for (const m of t.matchAll(/[„“”"«『「]([^„“”"«»『』「」\n]{2,60})[“”"»』」]/g)) dazu(m[1]);
    for (const m of t.matchAll(/(?:^|[^\p{L}#@])((?:\p{Lu}[\p{Lu}\d'’&:-]*)(?: [\p{Lu}\d][\p{Lu}\d'’&:-]*)+)(?![\p{Ll}])/gu)) if (m[1].length > 5) dazu(m[1]);
    return gut.slice(0, 5);
  }

  const flach = t => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const nackt = t => String(t).replace(/\s*\([^)]*\)$/, '');
  const adresse = (sprache, f) => 'https://' + sprache + '.wikipedia.org/w/api.php?' + new URLSearchParams(Object.assign({ action: 'query', format: 'json', formatversion: '2', origin: '*', redirects: '1', prop: 'description|pageimages|langlinks', lllang: sprache === 'de' ? 'en' : 'de', lllimit: 'max', piprop: 'thumbnail', pithumbsize: '400', pilimit: '20', pilicense: 'any' }, f));
  const suchadresse = (sprache, titel) => adresse(sprache, { generator: 'search', gsrsearch: titel + (sprache === 'de' ? ' Film' : ' film'), gsrlimit: '8' });
  const titeladresse = (sprache, titel) => adresse(sprache, { titles: titel.join('|') });

  // Nur Filme und Serien, keine Schauspieler, Bücher oder Listen; Beschreibung wie „2024 film by Zoë Kravitz“
  function sorte(d) {
    if (/begriffskl|disambig|topics referred|schauspiel|act(?:or|ress)|director|regisseur|soundtrack|\blist\b|\bliste\b|award|filmpreis|franchise|episode|character|figur|producer|studio|festival|company|filmreihe|film series/i.test(d) || (/manga|novel|roman|book|comic|video game/i.test(d) && !/anime|film|television|adapt/i.test(d))) return null;
    if (/short film|kurzfilm/i.test(d)) return 'kurz';
    if (/\bserie|television|tv series|web series|\banime series|miniseries/i.test(d)) return 'serie';
    return /film/i.test(d) ? 'film' : null;
  }
  function treffer(antwort, sprache) {
    return ((antwort && antwort.query && antwort.query.pages) || []).filter(p => !p.missing).sort((a, b) => (a.index || 0) - (b.index || 0)).map(p => {
      const s = sorte(p.description || ''), jahr = /\b(?:19|20)\d\d\b/.exec(p.description || ''), andere = ((p.langlinks || [])[0] || {}).title;
      const de = sprache === 'de' ? p.title : andere, en = sprache === 'en' ? p.title : andere;
      return s && { titel: nackt(de || en), original: en && nackt(en) !== nackt(de || en) ? nackt(en) : null, en: en || null, jahr: jahr ? Number(jahr[0]) : null, sorte: s, cover: p.thumbnail && !/\.svg\b/i.test(p.thumbnail.source) ? p.thumbnail.source.replace(/\?.*$/, '') : null };
    }).filter(Boolean);
  }
  const gleich = (a, b) => [a.titel, a.original].some(x => x && [b.titel, b.original].some(y => y && flach(x) === flach(y))) && (!a.jahr || !b.jahr || Math.abs(a.jahr - b.jahr) < 2);
  // Beide Wikipedias zusammen: gleiche Titel wie gesucht zuerst, je Film ein Treffer, die Angaben ergänzen sich
  function zusammen(gesucht, ...listen) {
    const alle = [];
    for (const t of listen.flat()) {
      const da = alle.find(x => (x.en && x.en === t.en) || gleich(x, t));
      if (!da) alle.push(Object.assign({}, t)); else for (const k of ['jahr', 'cover', 'en', 'original']) da[k] = da[k] || t[k];
    }
    const w = flach(gesucht), wert = t => ([t.titel, t.original].some(x => x && flach(x) === w) ? 0 : [t.titel, t.original].some(x => x && (flach(x).includes(w) || w.includes(flach(x)))) ? 1 : 2);
    return alle.map((t, i) => [wert(t), i, t]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(x => x[2]).slice(0, 8);
  }

  // Serien mit Plakat aus TVmaze, ohne Konto und ohne Schlüssel
  const serienadresse = titel => 'https://api.tvmaze.com/search/shows?' + new URLSearchParams({ q: titel });
  const serien = antwort => (Array.isArray(antwort) ? antwort : []).map(x => x.show).filter(s => s && s.name)
    .map(s => ({ titel: s.name, original: null, en: null, jahr: Number(String(s.premiered || '').slice(0, 4)) || null, sorte: 'serie', tvmaze: s.id || null, cover: s.image && s.image.medium && s.image.medium.replace(/^http:/, 'https:') || null }));
  // Dieselbe Serie im Verzeichnis: gleicher Titel, passendes Jahr; ohne Jahr die neueste
  const serie = (f, liste) => liste.filter(t => t.tvmaze && gleich(f, t)).sort((a, b) => (b.jahr || 0) - (a.jahr || 0))[0] || null;
  // Das Plakat zu einem selbst eingetragenen Film: nur bei gleichem Titel und passendem Jahr, lieber keins als ein falsches.
  // Ohne Jahr gewinnt der neueste; steht er als Film da und es gibt nur eine Serie dieses Namens, ist sie gemeint
  function plakat(f, liste) {
    const serie = x => x.sorte === 'serie', l = (liste || []).filter(t => t.cover && gleich(f, t)), passt = l.filter(t => serie(t) === serie(f));
    return (passt.length ? passt : l).slice().sort((a, b) => (f.jahr ? Math.abs((a.jahr || 0) - f.jahr) - Math.abs((b.jahr || 0) - f.jahr) : (b.jahr || 0) - (a.jahr || 0)))[0] || null;
  }

  const api = { serienadresse, serien, serie, plakat, beitrag, codeVon, lies, vorschlaege, suchadresse, titeladresse, sorte, treffer, zusammen, gleich };
  root.KU = root.KU || {};
  root.KU.teilen = api;
  if (inNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
