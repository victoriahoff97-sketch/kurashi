// Bücher: was gerade läuft, der Leseplan, der Stapel und das Regal des Jahres.
// {art: 'buch', titel, autor, stand: 'stapel' | 'laeuft' | 'gelesen' | 'abgebrochen', hoeren, seite, seiten, sprache, plan: 'JJJJ-MM' | null, fertig: Tag oder nur 'JJJJ', sterne, notiz}
(function (root) {
  const inNode = typeof module !== 'undefined' && module.exports;
  const mod = n => (inNode ? require('./' + n + '.js') : root.KU[n]);

  function geordnet(state, jahr) {
    const alle = mod('stuecke').liste(state, 'buch');
    const nach = f => (a, b) => (f(a) < f(b) ? -1 : f(a) > f(b) ? 1 : 0);
    const gelesen = alle.filter(b => b.stand === 'gelesen').sort(nach(b => (b.fertig || '').padEnd(10) + String(b.folge || 0).padStart(4, '0')));
    return {
      laeuft: alle.filter(b => b.stand === 'laeuft').sort(nach(b => (b.hoeren ? '1' : '0') + b.titel)),
      plan: alle.filter(b => b.stand === 'stapel' && b.plan).sort(nach(b => b.plan + String(b.folge || 0).padStart(4, '0'))),
      stapel: alle.filter(b => b.stand === 'stapel' && !b.plan).sort(nach(b => b.titel.toLowerCase())),
      regal: gelesen.filter(b => (b.fertig || '').slice(0, 4) === jahr),
      jahre: [...new Set(gelesen.map(b => (b.fertig || '').slice(0, 4)).filter(Boolean))].sort().reverse(),
    };
  }

  // Der Leseplan ab dem ersten Monat, in dem noch etwas offen ist; Gelesenes bleibt in seinem Monat stehen
  function planMonate(state, monat) {
    const alle = mod('stuecke').liste(state, 'buch').filter(b => b.plan && b.stand !== 'abgebrochen');
    const nr = b => ({ gelesen: 0, laeuft: 1 }[b.stand] ?? 2) * 10000 + (b.folge || 0);
    return [...new Set(alle.map(b => b.plan))].sort().map(m => ({ monat: m, buecher: alle.filter(b => b.plan === m).sort((a, b) => nr(a) - nr(b)) }))
      .filter(x => x.monat === monat || x.buecher.some(b => b.stand !== 'gelesen'));
  }

  // Wie im echten Regal: alles Gedruckte aus dem Leseplan in Lesereihenfolge, Hörbücher haben keinen Rücken
  // jahr: 'JJJJ' zeigt nur dieses, ohne steht alles da
  function ruecken(state, jahr) {
    const alle = mod('stuecke').liste(state, 'buch').filter(b => b.plan && (!jahr || b.plan.slice(0, 4) === jahr) && !b.hoeren && b.stand !== 'abgebrochen');
    return alle.sort((a, b) => (a.plan < b.plan ? -1 : a.plan > b.plan ? 1 : (a.folge || 0) - (b.folge || 0))).map((b, i, l) => ({ buch: b, monat: i && l[i - 1].plan === b.plan ? null : b.plan }));
  }

  // Im Dezember geht der Blick schon ins neue Jahr
  const planJahr = heute => String(Number(heute.slice(0, 4)) + (heute.slice(5, 7) === '12' ? 1 : 0));
  const planJahre = (state, heute) => [...new Set(ruecken(state).map(x => x.buch.plan.slice(0, 4)))].filter(j => j >= planJahr(heute));

  const anteil = b => (b.seiten ? Math.min(1, (b.seite || 0) / b.seiten) : 0);

  // Weitergelesen: hakt „Lesen“ für heute gleich mit ab
  function seite(state, id, n, jetzt) {
    const b = mod('stuecke').finde(state, id);
    if (!b) return state;
    const neu = Math.max(0, b.seiten ? Math.min(b.seiten, Math.round(n)) : Math.round(n));
    let s = mod('stuecke').speichern(state, { id, seite: neu, stand: 'laeuft' }, jetzt).state;
    const lesen = s.eintraege.find(e => e.aktiv && e.schluessel === 'lesen'), tag = mod('zeit').tagUndStunde(jetzt).tag;
    if (lesen && !b.hoeren && neu > (b.seite || 0) && !mod('rhythmus').heuteErledigt(s, lesen.id, tag)) s = mod('daten').erledigen(s, lesen.id, jetzt);
    return s;
  }

  // Das Jahresziel zählt Tage mit Haken: ist der Tag schon belegt, rückt das zweite Buch auf den Tag davor
  function zaehlen(s, tag, jetzt) {
    const z = s.eintraege.find(e => e.aktiv && e.zaehler && e.schluessel === 'buch-fertig');
    if (!z) return { s, zaehltAm: null };
    let t = tag;
    for (let i = 0; i < 14 && mod('rhythmus').heuteErledigt(s, z.id, t); i++) t = mod('zeit').plusTage(t, -1);
    return { s: mod('daten').erledigen(s, z.id, jetzt, { tag: t }), zaehltAm: t };
  }
  function entzaehlen(s, b, jetzt) {
    const z = s.eintraege.find(e => e.zaehler && e.schluessel === 'buch-fertig');
    return z && b.zaehltAm ? mod('daten').rueckgaengig(s, z.id, b.zaehltAm, jetzt) : s;
  }

  function fertig(state, id, { tag, sterne = null, notiz }, jetzt) {
    const b = mod('stuecke').finde(state, id);
    const r = tag.length < 10 || (b.stand === 'gelesen' && b.zaehltAm) ? { s: state, zaehltAm: b.zaehltAm || null } : zaehlen(state, tag, jetzt);
    return mod('stuecke').speichern(r.s, Object.assign({ id, stand: 'gelesen', fertig: tag, sterne, zaehltAm: r.zaehltAm }, notiz === undefined ? {} : { notiz }), jetzt).state;
  }
  function stellen(state, id, stand, jetzt) {
    const b = mod('stuecke').finde(state, id);
    return mod('stuecke').speichern(entzaehlen(state, b, jetzt), { id, stand, zaehltAm: null }, jetzt).state;
  }
  const loeschen = (state, id, jetzt) => mod('stuecke').loeschen(entzaehlen(state, mod('stuecke').finde(state, id), jetzt), id, jetzt);

  // --- Leseplan der Lesereise --- gelesen wird nur Text, ausgeführt wird davon nichts
  function lesereiseLesen(html) {
    const texte = s => { try { return JSON.parse('[' + s + ']'); } catch (e) { return null; } };
    const von = html.indexOf('const PLAN'), bis = html.indexOf('\n];', von);
    if (von < 0 || bis < 0) throw new Error('plan');
    const monate = [];
    for (const m of html.slice(von, bis).matchAll(/\{key:"(\d{4}-\d{2})"|\b([RA])\(((?:"(?:[^"\\]|\\.)*"\s*,?\s*)+)\)/g)) {
      if (m[1]) { monate.push({ key: m[1], liste: [] }); continue; }
      const t = texte(m[3].replace(/,\s*$/, ''));
      if (t && monate.length && !/^frei/.test(t[0])) monate[monate.length - 1].liste.push(m[2] === 'R' ? { id: t[0], titel: t[1], sprache: t[2] || '', notiz: t[3] || '', hoeren: false } : { id: t[0], titel: t[1], sprache: '', notiz: t[2] || '', hoeren: true });
    }
    const seiten = {}, p = html.match(/const PAGES=\{([^}]*)\}/);
    if (p) for (const m of p[1].matchAll(/(?:"([^"]+)"|(\w+)):(\d+)/g)) seiten[m[1] || m[2]] = Number(m[3]);
    let stand = {};
    const s = html.match(/const SEED=(\{.*\});/);
    if (s) try { stand = JSON.parse(s[1]); } catch (e) { /* dann ohne Stand */ }
    return { monate, seiten, stand };
  }

  // Neues kommt dazu; was in Kurashi schon weiter ist (läuft, gelesen), bleibt unangetastet
  function lesereiseUebernehmen(state, plan, eigenerStand, jetzt) {
    const stand = eigenerStand && typeof eigenerStand === 'object' ? eigenerStand : plan.stand, done = stand.done || {};
    let s = state, neu = 0, folge = 0;
    const schon = new Set();
    for (const m of plan.monate) for (const b of m.liste) {
      folge++;
      if (schon.has(b.id)) continue;
      schon.add(b.id);
      const id = 'lr-' + b.id, da = (s.stuecke || []).find(x => x.id === id);
      if (da && (da.geloescht || da.stand !== 'stapel')) continue;
      const laeuft = [stand.read, stand.audio].find(x => x && x.id === b.id);
      const felder = { id, art: 'buch', titel: b.titel, hoeren: b.hoeren, sprache: b.sprache, plan: m.key, folge, seiten: laeuft && laeuft.total ? laeuft.total : b.hoeren ? 100 : plan.seiten[b.id] || null, stand: 'stapel' };
      if (!da) { felder.notiz = b.notiz; neu++; }
      if (done[b.id]) Object.assign(felder, { stand: 'gelesen', fertig: done[b.id].at, sterne: done[b.id].stars || null });
      else if (laeuft) Object.assign(felder, { stand: 'laeuft', seite: laeuft.page || laeuft.pct || 0 });
      s = mod('stuecke').speichern(s, felder, jetzt).state;
    }
    return { state: s, neu };
  }

  // Von selbst: was fehlt, kommt dazu. Der Zeitstempel ist mit Absicht alt und überall gleich, damit jede eigene Änderung auf einem anderen Gerät gewinnt.
  // Verschiebt sich etwas in der Lesereise, rückt es nur mit, wenn du es hier nicht selbst umgelegt hast
  const GRUND = Date.UTC(2026, 11, 27);
  function leseplanVonSelbst(state, plan) {
    const frisch = lesereiseUebernehmen(mod('daten').leer(), plan, null, new Date(GRUND)).state.stuecke, ort = b => b.plan + '|' + b.folge;
    const eigene = new Set(mod('stuecke').liste(state, 'buch').filter(b => !/^lr-/.test(b.id)).map(b => kern(b.titel)));
    const neu = [], anders = new Map();
    for (const b of frisch) {
      const da = (state.stuecke || []).find(x => x.id === b.id);
      if (!da) { if (!eigene.has(kern(b.titel))) neu.push(Object.assign({}, b, { ausPlan: ort(b) })); }
      else if (!da.geloescht && da.stand === 'stapel' && da.ausPlan === ort(da) && da.ausPlan !== ort(b)) anders.set(b.id, { plan: b.plan, folge: b.folge, ausPlan: ort(b), geaendert: da.geaendert + 1 });
    }
    if (!neu.length && !anders.size) return state;
    const s = mod('daten').kopie(state);
    s.stuecke = [...(s.stuecke || []).map(x => (anders.has(x.id) ? Object.assign(x, anders.get(x.id)) : x)), ...neu];
    return s;
  }

  // --- Goodreads --- „My Books › Import/Export“ liefert eine CSV-Datei
  function csv(text) {
    const zeilen = [[]];
    let feld = '', zitat = false;
    const t = String(text).replace(/^\uFEFF/, '');
    for (let i = 0; i < t.length; i++) {
      const c = t[i];
      if (zitat) { if (c === '"' && t[i + 1] === '"') { feld += '"'; i++; } else if (c === '"') zitat = false; else feld += c; }
      else if (c === '"') zitat = true;
      else if (c === ',') { zeilen[zeilen.length - 1].push(feld); feld = ''; }
      else if (c === '\n') { zeilen[zeilen.length - 1].push(feld.replace(/\r$/, '')); feld = ''; zeilen.push([]); }
      else feld += c;
    }
    zeilen[zeilen.length - 1].push(feld);
    return zeilen.filter(z => z.length > 1);
  }
  const kern = t => String(t).toLowerCase().replace(/\s*[(:].*$/, '').replace(/[^a-z0-9äöüß]+/g, ' ').trim();
  function goodreads(state, text, jetzt) {
    const [kopf, ...rest] = csv(text);
    if (!kopf || !kopf.includes('Title') || !kopf.includes('Exclusive Shelf')) throw new Error('csv');
    const nr = Object.fromEntries(kopf.map((k, i) => [k, i]));
    let s = state, neu = 0;
    const da = new Set(mod('stuecke').liste(state, 'buch').map(b => kern(b.titel))), ids = new Set((state.stuecke || []).map(x => x.id));
    for (const z of rest) {
      const w = k => String(z[nr[k]] || '').trim(), id = 'gr-' + w('Book Id');
      if (!w('Title') || ids.has(id) || da.has(kern(w('Title')))) continue;
      const tag = (w('Date Read') || '').replace(/\//g, '-'), regal = w('Exclusive Shelf');
      const stand = { read: 'gelesen', 'currently-reading': 'laeuft', 'to-read': 'stapel' }[regal];
      if (!stand || (stand === 'gelesen' && !tag)) continue; // ohne Lesedatum gehört es in kein Jahr
      s = mod('stuecke').speichern(s, { id, art: 'buch', titel: w('Title'), autor: w('Author'), seiten: Number(w('Number of Pages')) || null, seite: 0, stand, plan: null, hoeren: false, sprache: '', fertig: stand === 'gelesen' ? tag : null, sterne: Number(w('My Rating')) || null }, jetzt).state;
      ids.add(id); neu++;
    }
    return { state: s, neu };
  }

  const api = { geordnet, planMonate, planJahr, planJahre, leseplanVonSelbst, ruecken, anteil, seite, fertig, stellen, loeschen, lesereiseLesen, lesereiseUebernehmen, goodreads };
  root.KU = root.KU || {};
  root.KU.buecher = api;
  if (inNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
