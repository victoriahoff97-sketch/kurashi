// Buchcover: Suche in zwei öffentlichen Bücherkatalogen (Apple Books, Open Library), ohne Konto und ohne Schlüssel. Hinaus geht nur Titel und Autor.
// Hier steht nur, wonach gesucht und was davon genommen wird; geholt wird in ui-cover.js. Treffer: {titel, autor, bild, text, genau}
// Am Buch: cover = Bildadresse, eigenes Bild als data:, 'ohne' = gestalteter Einband gewünscht, '' = nichts gefunden, sonst noch nicht gesucht. anderesBild = das Cover der anderen Fassung (Buch oder Hörbuch)
(function (root) {
  const inNode = typeof module !== 'undefined' && module.exports;
  const mod = n => (inNode ? require('./' + n + '.js') : root.KU[n]);

  // Kurznamen und Reihen, die unter ihrem Titel nicht oder falsch zu finden sind
  const HINWEISE = {
    'the poppy war 2': 'Im Zeichen der Mohnblume Die Kaiserin', 'the poppy war 3': 'Im Zeichen der Mohnblume Die Erlöserin', 'im zeichen der mohnblume': 'Im Zeichen der Mohnblume Die Schamanin',
    'weitseher 3': 'Der Erbe der Schatten Robin Hobb', 'die nebelgeborenen': 'Kinder des Nebels Brandon Sanderson', 'stoneblind': 'Stone Blind Natalie Haynes',
    'die thronfolgerin': 'Das Kloster des geheimen Baumes Die Thronfolgerin', 'die drachenreiterin': 'Das Kloster des geheimen Baumes Die Drachenreiterin',
    'das reich der sieben höfe 1': 'Dornen und Rosen Das Reich der sieben Höfe', 'belladonna': 'Belladonna Adalyn Grace', 'hooked': 'Hooked Emily McIntire', 'the familiar': 'The Familiar Leigh Bardugo', 'stars of chaos 1': 'Stars of Chaos Sha Po Lang Vol. 1',
  };
  const flach = t => String(t || '').toLowerCase().replace(/ß/g, 'ss').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/['’`]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  const worte = t => flach(t).split(' ').filter(Boolean);
  const NEBENBEI = /lekt[uü]rehilfe|rezension|zusammenfassung|unterrichts|interpretation|summary|study guide|sammelband|collection set|boxed? ?set|bundle|leseprobe|erl[aä]uterung|trilog|utg[aå]va|edizione|édition|edici[oó]n/i;

  const frage = b => HINWEISE[String(b.titel).toLowerCase().trim()] || [b.titel.replace(/\s*\(.*?\)\s*/g, ' ').trim(), String(b.autor || '').split(/[,&]/)[0].trim()].filter(Boolean).join(' ');
  const QUELLEN = {
    apple: {
      adresse: (b, text, n = 12) => 'https://itunes.apple.com/search?' + new URLSearchParams({ term: text || frage(b), country: 'de', media: b.hoeren ? 'audiobook' : 'ebook', limit: String(n) }),
      treffer: j => (j.results || []).filter(r => r.artworkUrl100).map(r => ({ titel: r.trackName || r.collectionName || '', autor: r.artistName || '', text: r.description || '',
        bild: r.artworkUrl100.replace(/\/\d+x\d+(bb)?(-\d+)?\.(jpg|png|webp)$/, '/400x400bb.jpg') })),
    },
    openlibrary: {
      adresse: (b, text, n = 12) => 'https://openlibrary.org/search.json?' + new URLSearchParams({ q: text || frage(b), limit: String(n), fields: 'title,author_name,cover_i' }),
      treffer: j => (j.docs || []).filter(r => r.cover_i).map(r => ({ titel: r.title || '', autor: (r.author_name || [])[0] || '', text: '', genau: true, bild: 'https://covers.openlibrary.org/b/id/' + r.cover_i + '-L.jpg' })),
    },
  };

  function istDeutsch(text) {
    const w = String(text || '').toLowerCase().replace(/<[^>]*>/g, ' ').split(/[^a-zäöüß]+/), n = l => w.filter(x => l.includes(x)).length;
    const de = n(['und', 'der', 'die', 'das', 'ist', 'nicht', 'ein', 'eine', 'mit', 'sich']), en = n(['and', 'the', 'is', 'of', 'to', 'a', 'with', 'her', 'his', 'that']);
    return de + en < 4 ? null : de > en;
  }

  // Der beste Treffer oder null: lieber ein gestalteter Einband als ein fremdes Cover
  function waehle(b, treffer) {
    const hinweis = HINWEISE[String(b.titel).toLowerCase().trim()], titel = worte(b.titel), such = worte(hinweis || b.titel), autor = worte(String(b.autor || '').split(/[,&]/)[0]).pop();
    let bester = null, wert = 0;
    treffer.forEach((r, i) => {
      if (!r.bild || NEBENBEI.test(r.titel)) return;
      const name = worte(r.titel), von = worte(r.autor), da = new Set([...name, ...von]);
      if (!such.every(w => da.has(w)) || !name.some(w => titel.includes(w) || such.includes(w))) return;
      if (r.genau && !autor && !hinweis && flach(r.titel) !== flach(b.titel)) return; // ohne Autor dort nur bei gleichem Titel
      if (autor && !von.some(w => w.slice(0, 5) === autor.slice(0, 5))) return;
      let p = 10 - i * 0.4 - Math.max(0, name.length - titel.length) * 0.25;
      if (flach(r.titel) === flach(b.titel)) p += 2;
      const de = istDeutsch(r.text);
      if (de !== null && b.sprache) p += de === (b.sprache !== 'EN') ? 5 : -3;
      if (p > wert) { wert = p; bester = r; }
    });
    return bester;
  }

  const gesucht = b => b.cover != null;
  const istBild = b => /^(https:|data:image\/)/.test(b.cover || '');
  // Das Gefundene ans Buch; ein fehlender Autor kommt gleich mit. Hat inzwischen jemand selbst gewählt, bleibt das stehen
  function merken(state, id, treffer, jetzt) {
    const b = mod('stuecke').finde(state, id);
    if (!b || gesucht(b)) return state;
    const f = { id, cover: treffer ? treffer.bild : '' };
    if (treffer && !b.autor) f.autor = treffer.autor.split(/\s*[,&]\s*/)[0];
    return mod('stuecke').speichern(state, f, jetzt).state;
  }

  const api = { QUELLEN, frage, istDeutsch, waehle, gesucht, istBild, merken };
  root.KU = root.KU || {};
  root.KU.cover = api;
  if (inNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
