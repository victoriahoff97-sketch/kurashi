// Sicherung: Tageskopien auf dem Gerät und das Zurückholen eines früheren Standes.
// Die Kopien liegen in IndexedDB (localStorage ist zu knapp): 'liste' {id, art: 'tag' | 'vor', tag, am, eintraege, groesse, fotos}, 'inhalt' id → Text,
// 'bilder' Schlüssel → Foto. Eigene Fotos liegen so nur einmal da, in den Kopien steht ihr Schlüssel.
// Gesichert wird nur der Zustand der App; Schlüssel und Anmeldung liegen woanders und kommen nie hinein.
// Zurückholen ist eine neue Änderung: was abweicht, bekommt eine Zeit nach allem Bekannten und setzt sich so beim Abgleich durch.
// Später Hinzugekommenes wird als gelöscht markiert. Tage und Einstellungen beginnen neu (neuanfang, siehe abgleich.js).
(function (root) {
  const inNode = typeof module !== 'undefined' && module.exports;
  const mod = n => (inNode ? require('./' + n + '.js') : root.KU[n]);
  const kopie = x => JSON.parse(JSON.stringify(x));

  const LISTEN = ['eintraege', 'erledigt', 'ziele', 'stuecke'], KARTEN = ['tage', 'monate'];
  const TAGE = 7, WOCHEN = 5, VORHER = 5, MINDESTENS = 3, GRENZE = 25e6; // Zeichen insgesamt, Fotos eingerechnet
  const GEHEIM = /^(token|api_?token|api_?key|passwor[dt]|authorization)$/i;

  // --- Was gesichert wird ---
  function rein(state) {
    const s = { version: 1 };
    for (const k of [...LISTEN, ...KARTEN, 'einstellungen']) if (state[k]) s[k] = state[k];
    return JSON.parse(JSON.stringify(s, (k, v) => (GEHEIM.test(k) ? undefined : v)));
  }
  // Ein leeres Gerät (noch nicht angemeldet, Speicher unlesbar) ist keine Kopie wert
  const lohnt = s => !!(s.einstellungen.bereiche || []).length || ['erledigt', 'ziele', 'stuecke'].some(k => (s[k] || []).length) || s.eintraege.some(e => !e.id.startsWith('start-'));

  function ohneFotos(state) {
    const stand = rein(state), fotos = {};
    for (const x of stand.stuecke || []) if (x.art === 'bild' && x.daten) {
      x.foto = x.id + '.' + x.daten.length;
      fotos[x.foto] = x.daten;
      delete x.daten;
    }
    return { stand, fotos };
  }
  // Fehlt ein Foto in der Ablage, bleibt es, wie es jetzt ist
  function mitFotos(stand, fotos, state) {
    const s = kopie(stand);
    s.stuecke = s.stuecke && s.stuecke.map(x => {
      if (!x.foto) return x;
      const jetzt = (state.stuecke || []).find(y => y.id === x.id), daten = fotos[x.foto] || (jetzt && jetzt.daten);
      if (!daten) return jetzt;
      const y = Object.assign({}, x, { daten });
      delete y.foto;
      return y;
    }).filter(Boolean);
    return s;
  }

  // --- Was sich ändert ---
  // Gleich ist, was bis auf die Zeit gleich ist; die Reihenfolge der Felder ändert sich auf dem Weg durch das Konto
  const NEBENBEI = ['geaendert', 'neuanfang', 'zurueck'];
  const sortiert = x => (Array.isArray(x) ? x.map(sortiert) : x && typeof x === 'object' ? Object.fromEntries(Object.keys(x).sort().map(k => [k, sortiert(x[k])])) : x);
  const text = x => { const y = Object.assign({}, x); NEBENBEI.forEach(k => delete y[k]); return JSON.stringify(sortiert(y)); };
  const da = (k, x) => !!x && (k === 'eintraege' || k === 'ziele' ? x.aktiv !== false : !x.geloescht);
  const FEST = /^start-(skincare|keine-suessigkeiten|grundordnung|schritte)$/; // legt fest.js von selbst an, keine spätere Eingabe

  const LEER = { tage: { reihe: [], extra: [], miniTag: false, festgelegt: null, stimmung: null, ort: null }, monate: { thema: null, ziele: [] } };
  // Alles, was abweicht: [{k, id, jetzt, dann}]; dann fehlt = kam erst später dazu
  function abweichend(state, stand) {
    const aus = [];
    for (const k of LISTEN) {
      if (!stand[k]) continue; // kennt die Kopie noch nicht
      const jetzt = new Map((state[k] || []).map(x => [x.id, x])), dann = new Map(stand[k].map(x => [x.id, x]));
      for (const [id, x] of dann) {
        const y = jetzt.get(id);
        if (y ? text(x) !== text(y) && (da(k, x) || da(k, y)) : da(k, x)) aus.push({ k, id, jetzt: y, dann: x });
      }
      for (const [id, y] of jetzt) if (!dann.has(id) && da(k, y) && !(k === 'eintraege' && FEST.test(id))) aus.push({ k, id, jetzt: y });
    }
    for (const k of KARTEN) {
      if (!stand[k]) continue;
      for (const id of new Set([...Object.keys(state[k]), ...Object.keys(stand[k])])) {
        const y = state[k][id], x = stand[k][id];
        if (text(Object.assign({}, LEER[k], x)) !== text(Object.assign({}, LEER[k], y))) aus.push({ k, id, jetzt: y, dann: x });
      }
    }
    if (text(state.einstellungen) !== text(stand.einstellungen)) aus.push({ k: 'einstellungen', id: 'haupt', jetzt: state.einstellungen, dann: stand.einstellungen });
    return aus;
  }

  // zurueck: der letzte echte Neuanfang des Tages (wanikani.js), neuanfang trägt jetzt die Zeit des Zurückholens
  const echterNeuanfang = t => (!t ? 0 : t.zurueck !== undefined ? t.zurueck : t.neuanfang || 0);

  function zurueck(state, stand, jetzt) {
    const s = kopie(state), ms = Math.max(jetzt.getTime(), mod('abgleich').kennzahl(state).letzte + 1);
    for (const a of abweichend(state, stand)) {
      const dann = a.dann && kopie(a.dann);
      if (LISTEN.includes(a.k)) {
        s[a.k] = s[a.k] || [];
        const i = s[a.k].findIndex(x => x.id === a.id);
        const neu = Object.assign(dann || Object.assign({}, s[a.k][i], a.k === 'eintraege' || a.k === 'ziele' ? { aktiv: false } : { geloescht: true }), { geaendert: ms });
        if (i < 0) s[a.k].push(neu); else s[a.k][i] = neu;
      } else if (a.k === 'tage') s.tage[a.id] = Object.assign(dann || kopie(LEER.tage), { neuanfang: ms, zurueck: Math.max(echterNeuanfang(a.jetzt), echterNeuanfang(a.dann)), geaendert: ms });
      else if (a.k === 'monate') s.monate[a.id] = Object.assign(dann || kopie(LEER.monate), { geaendert: ms });
      else {
        // Der letzte Neuanfang bleibt vermerkt (startdaten.js liest sonst alles noch einmal ein), dahinter die Zeit des Zurückholens
        const seit = [a.jetzt, dann].map(x => (x.neuanfang || '').split('~')[0]).sort().pop() || '0000-00-00';
        // Ganz ohne Bereiche gälte das Gerät beim Abgleich als neu
        if (!(dann.bereiche || []).length) dann.bereiche = kopie(a.jetzt.bereiche || []);
        s.einstellungen = Object.assign(dann, { neuanfang: seit + '~' + ms, geaendert: ms });
      }
    }
    return s;
  }

  // Für die Rückfrage: kommt zurück, verschwindet, steht wieder wie damals
  function unterschied(state, stand) {
    const u = { zurueck: 0, weg: 0, anders: 0, hakenZurueck: 0, hakenWeg: 0, tage: 0, einstellungen: false, gesamt: 0 };
    const zaehle = (x, y) => { if (x && !y) u.zurueck++; else if (y && !x) u.weg++; else u.anders++; };
    for (const a of abweichend(state, stand)) {
      const x = da(a.k, a.dann), y = da(a.k, a.jetzt);
      u.gesamt++;
      if (a.k === 'erledigt') { if (x && !y) u.hakenZurueck++; else if (y && !x) u.hakenWeg++; else u.anders++; }
      else if (LISTEN.includes(a.k)) zaehle(x, y);
      else if (a.k === 'tage') u.tage++;
      else if (a.k === 'einstellungen') u.einstellungen = true;
      else {
        const m = z => new Map(((z && z.ziele) || []).map(g => [g.id, g])), alt = m(a.dann), neu = m(a.jetzt);
        for (const id of new Set([...alt.keys(), ...neu.keys()])) if (!alt.has(id) || !neu.has(id) || text(alt.get(id)) !== text(neu.get(id))) zaehle(alt.has(id), neu.has(id));
      }
    }
    return u;
  }

  const mz = (n, eins, viele) => n + ' ' + (n === 1 ? eins : viele);
  // [] = der Stand ist genau wie jetzt
  function saetze(u) {
    const paar = (hin, her, eins, viele) => {
      if (!hin && !her) return null;
      const a = hin && mz(hin, eins + ' kommt', viele + ' kommen') + ' zurück';
      if (!her) return a + '.';
      return (a ? a + ', ' + mz(her, 'neuerer verschwindet', 'neuere verschwinden') : mz(her, 'neuerer ' + eins + ' verschwindet', 'neuere ' + viele + ' verschwinden')) + '.';
    };
    const l = [
      paar(u.zurueck, u.weg, 'Eintrag', 'Einträge'),
      u.anders && mz(u.anders, 'Eintrag steht', 'Einträge stehen') + ' wieder wie damals.',
      paar(u.hakenZurueck, u.hakenWeg, 'Haken', 'Haken'),
      u.tage && (u.tage === 1 ? '1 Tag sieht' : u.tage + ' Tage sehen') + ' wieder aus wie damals.',
      u.einstellungen && 'Auch die Einstellungen sind wieder wie damals.',
    ].filter(Boolean);
    return l.length || !u.gesamt ? l : ['Es ändern sich nur Kleinigkeiten.'];
  }

  // --- Aufräumen --- die letzten Tage, dann je Woche die früheste Kopie, dazu die letzten vor einem Zurückholen
  function ueberzaehlig(liste, grenze = GRENZE) {
    const neu = [...liste].sort((a, b) => b.am - a.am), tage = neu.filter(x => x.art === 'tag');
    const wochen = new Map();
    for (const x of tage.slice(TAGE)) wochen.set(mod('zeit').montag(x.tag), x);
    const bleibt = new Set([...tage.slice(0, TAGE), ...[...wochen.values()].slice(0, WOCHEN), ...neu.filter(x => x.art === 'vor').slice(0, VORHER)]);
    const gross = l => l.reduce((n, x) => n + x.groesse, 0) + [...new Set(l.flatMap(x => x.fotos))].reduce((n, f) => n + Number(f.split('.').pop()), 0);
    const rest = neu.filter(x => bleibt.has(x));
    while (rest.length > MINDESTENS && gross(rest) > grenze) rest.pop();
    return liste.filter(x => !rest.includes(x)).map(x => x.id);
  }

  // --- Ablage in IndexedDB ---
  const warte = req => new Promise((ok, nein) => { req.onsuccess = () => ok(req.result); req.onerror = () => nein(req.error); });
  function ablage(idb = root.indexedDB) {
    let offen = null;
    const db = () => offen || (offen = new Promise((ok, nein) => {
      const r = idb.open('kurashi-sicherung', 1);
      r.onupgradeneeded = () => { r.result.createObjectStore('liste', { keyPath: 'id' }); r.result.createObjectStore('inhalt'); r.result.createObjectStore('bilder'); };
      r.onsuccess = () => { r.result.onversionchange = r.result.onclose = () => { r.result.close(); offen = null; }; ok(r.result); };
      r.onerror = () => nein(r.error);
      r.onblocked = () => nein(new Error('belegt'));
    }).catch(e => { offen = null; throw e; }));
    // Alles oder nichts: erst wenn der ganze Vorgang steht, gilt er
    async function vorgang(art, fn) {
      const tx = (await db()).transaction(['liste', 'inhalt', 'bilder'], art);
      const fertig = new Promise((ok, nein) => { tx.oncomplete = ok; tx.onabort = tx.onerror = () => nein(tx.error || new Error('abgebrochen')); });
      fertig.catch(() => {});
      const erg = await fn(n => tx.objectStore(n));
      await fertig;
      return erg;
    }

    const liste = async () => (await vorgang('readonly', o => warte(o('liste').getAll()))).sort((a, b) => b.am - a.am);

    async function schreibe(kopf, inhalt, fotos, grenze) {
      return vorgang('readwrite', async o => {
        const alle = [...(await warte(o('liste').getAll())).filter(x => x.id !== kopf.id), kopf], weg = ueberzaehlig(alle, grenze).filter(id => id !== kopf.id);
        for (const id of weg) { o('liste').delete(id); o('inhalt').delete(id); }
        const gebraucht = new Set(alle.filter(x => !weg.includes(x.id)).flatMap(x => x.fotos)), liegen = await warte(o('bilder').getAllKeys());
        for (const f of liegen) if (!gebraucht.has(f)) o('bilder').delete(f);
        for (const [f, daten] of Object.entries(fotos)) if (gebraucht.has(f) && !liegen.includes(f)) o('bilder').put(daten, f);
        o('liste').put(kopf);
        o('inhalt').put(inhalt, kopf.id);
        return kopf;
      });
    }

    async function ablegen(state, art, tag, jetzt) {
      const { stand, fotos } = ohneFotos(state), inhalt = JSON.stringify(stand), am = jetzt.getTime();
      const kopf = { id: art === 'tag' ? 'tag-' + tag : 'vor-' + am, art, tag, am, groesse: inhalt.length, fotos: Object.keys(fotos),
        eintraege: stand.eintraege.filter(x => da('eintraege', x)).length + (stand.stuecke || []).filter(x => da('stuecke', x)).length };
      // Kein Platz: noch einmal, nur mit den neuesten Kopien
      try { return await schreibe(kopf, inhalt, fotos); } catch (e) {
        if (!e || e.name !== 'QuotaExceededError') throw e;
        return schreibe(kopf, inhalt, fotos, 0);
      }
    }

    // Eine Kopie je Tag; leere Stände bleiben draußen
    async function taeglich(state, tag, jetzt) {
      if (!lohnt(state) || (await liste()).some(x => x.id === 'tag-' + tag)) return null;
      return ablegen(state, 'tag', tag, jetzt);
    }

    const holen = (id, state) => vorgang('readonly', async o => {
      const inhalt = await warte(o('inhalt').get(id));
      if (!inhalt) throw new Error('fehlt');
      const stand = JSON.parse(inhalt), fotos = {};
      for (const x of stand.stuecke || []) if (x.foto) fotos[x.foto] = await warte(o('bilder').get(x.foto));
      return mitFotos(stand, fotos, state);
    });

    return { liste, taeglich, holen, vorher: (state, tag, jetzt) => ablegen(state, 'vor', tag, jetzt) };
  }

  // --- Datei --- mit den Fotos, damit sie allein genügt
  const alsDatei = (state, jetzt) => JSON.stringify({ kurashi: 'sicherung', version: 1, am: jetzt.toISOString(), stand: rein(state) });
  function ausDatei(inhalt) {
    let d;
    try { d = JSON.parse(inhalt); } catch (e) { d = null; }
    if (!d || d.kurashi !== 'sicherung' || !d.stand) throw new Error('Das ist keine Sicherung von Kurashi.');
    if (d.version !== 1 || d.stand.version !== 1) throw new Error('Diese Datei kommt aus einer neueren Fassung. Lade Kurashi zuerst neu.');
    const s = d.stand, objekt = x => !!x && typeof x === 'object' && !Array.isArray(x);
    const ganz = objekt(s.einstellungen) && Array.isArray(s.einstellungen.bereiche) && Array.isArray(s.eintraege) && Array.isArray(s.erledigt)
      && LISTEN.every(k => !s[k] || (Array.isArray(s[k]) && s[k].every(x => objekt(x) && typeof x.id === 'string' && /^[^/]+$/.test(x.id))))
      && Object.entries({ tage: /^\d{4}-\d\d-\d\d$/, monate: /^\d{4}-\d\d$/ }).every(([k, m]) => !s[k] || (objekt(s[k]) && Object.entries(s[k]).every(([id, x]) => m.test(id) && objekt(x))));
    if (!ganz) throw new Error('Die Datei ist beschädigt.');
    if (!lohnt(s)) throw new Error('In dieser Datei steht noch nichts.');
    return { stand: rein(s), am: new Date(d.am) };
  }

  const api = { rein, lohnt, ohneFotos, mitFotos, zurueck, unterschied, saetze, ueberzaehlig, ablage, alsDatei, ausDatei };
  root.KU = root.KU || {};
  root.KU.sicherung = api;
  if (inNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
