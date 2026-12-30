// Fenster „Aus Instagram“: ein geteilter Beitrag wird ein Film, ein Restaurant, eine Unternehmung oder ein Rezept.
// Er kommt als #/filme?teilen=… an, aus der Android-App (Haupt.java) oder über das Teilen-Ziel der Web-App (manifest).
(function (root) {
  const KU = root.KU;
  const { h, oeffne, schliesse, melde } = KU.dom;
  const T = () => KU.teilen;
  const app = () => KU.app;
  const ARTEN = [['film', 'Film'], ['essen', 'Essen gehen'], ['ausflug', 'Unternehmen'], ['rezept', 'Rezept']];
  const speichern = f => app().aendern(st => KU.stuecke.speichern(st, f, app().jetzt()).state);
  const filme = () => KU.stuecke.liste(app().state, 'film');

  // Beschriftung und Bild liest die Android-Hülle; im Browser geht das nicht, dann tippt man den Titel ein
  let wartet = null;
  root.KU_beitrag = (code, html) => { if (wartet && wartet.code === code) { const w = wartet; wartet = null; w.fertig(T().lies(html)); } };
  function lesen(code) {
    if (!root.Huelle || typeof root.Huelle.beitragHolen !== 'function') return Promise.resolve({ text: '', bild: null });
    return new Promise(fertig => {
      wartet = { code, fertig };
      setTimeout(() => root.KU_beitrag(code, ''), 15000);
      try { root.Huelle.beitragHolen(code); } catch (e) { root.KU_beitrag(code, ''); }
    });
  }
  async function bildVon(url) {
    if (!url) return null;
    try { const a = await fetch(url, { referrerPolicy: 'no-referrer', credentials: 'omit' }); return a.ok ? await KU.uiCover.verkleinern(await a.blob(), 240, 320, 0.7) : null; } catch (e) { return null; }
  }
  const hole = async (sprache, adresse) => {
    try { const a = await fetch(adresse, { referrerPolicy: 'no-referrer', credentials: 'omit' }); return a.ok ? T().treffer(await a.json(), sprache) : null; } catch (e) { return null; }
  };
  async function filmsuche(titel) {
    const [de, en] = await Promise.all(['de', 'en'].map(s => hole(s, T().suchadresse(s, titel))));
    if (!de && !en) return null;
    // Plakate stehen fast nur in der englischen Wikipedia
    const ohne = (de || []).filter(t => t.en && !t.cover && !(en || []).some(e => e.en === t.en)).map(t => t.en), dazu = ohne.length ? await hole('en', T().titeladresse('en', ohne)) : [];
    return T().zusammen(titel, de || [], en || [], dazu || []);
  }
  async function seriensuche(titel) {
    try { const a = await fetch(T().serienadresse(titel), { referrerPolicy: 'no-referrer', credentials: 'omit' }); return a.ok ? T().serien(await a.json()) : null; } catch (e) { return null; }
  }

  function fenster(geteilt) {
    const b = T().beitrag(geteilt), quelle = b ? b.quelle : null, jahr = KU.filme.planJahr(app().heute());
    let art = 'film', gewaehlt = false, info = { text: '', bild: null }, bild = Promise.resolve(null), lauf = 0;
    const ort = h('div', {}), text = h('div', {});
    const wahl = KU.uiSeiten.wahlFeld(ARTEN, art, false, a => { gewaehlt = true; art = a; zeigen(); });
    const da = b ? [...filme(), ...KU.stuecke.liste(app().state, 'erlebnis')].filter(x => T().codeVon(x.quelle) === b.code) : [];

    const titel = h('input', { type: 'text', 'aria-label': 'Titel', placeholder: 'Titel', enterkeyhint: 'search', oninput: () => { titel.dataset.eigen = '1'; } });
    const wo = h('input', { type: 'text', placeholder: 'z. B. Frankfurt' }), gang = KU.uiSeiten.wahlFeld(KU.erleben.GAENGE, 'herzhaft'), raster = h('div', { class: 'cover-wahl', 'aria-live': 'polite' });
    const setze = t => { titel.value = t; if (art === 'film') suchen(); };

    const vorhanden = t => filme().find(f => T().gleich(f, t));
    function nimm(t, knopf) {
      if (vorhanden(t)) return melde('Steht schon unter „Filme“.');
      speichern({ art: 'film', titel: t.titel, original: t.original || null, jahr: t.jahr || null, sorte: t.sorte || 'film', plan: t.sorte === 'serie' ? null : jahr, gesehen: null, cover: t.cover || null, quelle });
      if (knopf) knopf.replaceWith(treffer(t));
      melde('„' + t.titel + '“ steht unter „Filme“.');
    }
    function treffer(t) {
      const schon = !!vorhanden(t), k = h('button', { type: 'button', class: 'film-treffer', 'aria-label': t.titel + (t.jahr ? ' ' + t.jahr : '') + (schon ? ', steht schon da' : ''), onclick: () => nimm(t, k) },
        h('span', { class: 'plan-bild' }, KU.uiCover.cover({ id: 'treffer', titel: t.titel, cover: t.cover }), schon ? h('span', { class: 'plan-haken' }, '✓') : null), h('span', { class: 'plan-name' }, t.titel), h('small', {}, [t.jahr, t.sorte === 'serie' ? 'Serie' : null].filter(Boolean).join(' · ')));
      return k;
    }
    async function suchen() {
      const q = titel.value.trim(), nr = ++lauf;
      if (!q) { raster.replaceChildren(); return; }
      raster.textContent = 'Ich sehe nach …';
      const l = await filmsuche(q);
      if (nr !== lauf) return;
      raster.replaceChildren(...(l && l.length ? l.map(treffer) : [h('p', { class: 'leise' }, l ? 'Dazu finde ich keinen Film.' : 'Die Suche antwortet gerade nicht.')]),
        h('p', {}, h('button', { type: 'button', class: 'link', onclick: () => nimm({ titel: q }) }, '„' + q + '“ so eintragen')));
    }
    titel.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); if (art === 'film') suchen(); else sichern(); } });

    async function sichern() {
      const f = { art: 'erlebnis', sorte: art, titel: titel.value, wo: art === 'rezept' ? '' : wo.value.trim(), gang: art === 'rezept' ? gang.wert() : null, notiz: '', quelle, gemacht: null };
      if (!f.titel.trim()) { titel.focus(); return melde('Ein Name fehlt noch.'); }
      schliesse();
      f.cover = await bild;
      speichern(f);
      melde('„' + f.titel.trim() + '“ steht unter „Erleben“.');
    }
    function zeigen() {
      if (art === 'film') ort.replaceChildren(h('div', { class: 'cover-suche' }, titel, h('button', { class: 'knopf', type: 'button', onclick: suchen }, 'Suchen')), raster, h('div', { class: 'reihe-knoepfe' }, h('span', { class: 'dehnen' }), h('button', { class: 'knopf', type: 'button', onclick: schliesse }, 'Fertig')));
      else ort.replaceChildren(KU.uiSeiten.feld('Name', titel), art === 'rezept' ? h('div', { class: 'feld' }, gang.el) : KU.uiSeiten.feld('Wo', wo), KU.uiSeiten.knoepfe('Eintragen', sichern));
    }
    function textZeigen() {
      const v = T().vorschlaege(info.text);
      text.replaceChildren(...[v.length > 1 ? h('div', { class: 'wahl-chips teilen-titel' }, v.map(t => h('button', { type: 'button', class: 'wahl-chip', onclick: () => setze(t) }, t))) : null,
        info.text ? h('details', { class: 'mehr-felder', open: !v.length }, h('summary', {}, 'Text des Beitrags'), h('p', { class: 'teilen-text' }, info.text.slice(0, 1500))) : null].filter(Boolean));
      return v;
    }

    zeigen();
    oeffne([da.length ? h('p', { class: 'leise' }, 'Aus diesem Beitrag schon da: ' + da.map(x => x.titel).join(', ')) : null, h('div', { class: 'feld', 'data-ruhig': true }, wahl.el), text, ort], 'Aus Instagram');
    if (!b) { if (geteilt.trim() && !/^https?:/i.test(geteilt.trim())) setze(geteilt.trim().slice(0, 80)); return; }
    if (root.Huelle && root.Huelle.beitragHolen) text.append(h('p', { class: 'leise' }, 'Ich lese den Beitrag …'));
    lesen(b.code).then(i => {
      info = i; bild = bildVon(i.bild);
      const v = textZeigen(), g = KU.erleben.ratenAus(i.text);
      if (g && !gewaehlt && g !== art) { const k = wahl.el.querySelectorAll('.wahl-chip')[ARTEN.findIndex(a => a[0] === g)]; if (k) k.click(); }
      if (v.length && !titel.dataset.eigen) setze(v[0]);
    });
  }

  // Aus der Adresse nehmen, damit Neuzeichnen und Zurück das Fenster nicht noch einmal öffnen
  function ausAdresse() {
    const m = /^#\/filme\?teilen=(.*)$/.exec(location.hash);
    if (!m) return;
    history.replaceState(history.state, '', location.pathname + '#/filme');
    let t = m[1];
    try { t = decodeURIComponent(t); } catch (e) { /* dann, wie es ist */ }
    setTimeout(() => fenster(t), 0);
  }
  // Teilen-Ziel der Web-App: index.html?text=…&url=…
  function ausSuche() {
    const p = new URLSearchParams(location.search), t = ['url', 'text', 'titel'].map(k => p.get('teilen_' + k)).filter(Boolean).join(' ');
    if (t) history.replaceState(null, '', location.pathname + '#/filme?teilen=' + encodeURIComponent(t.slice(0, 2000)));
  }

  root.KU.uiTeilen = { filmsuche, seriensuche, fenster, ausAdresse, ausSuche };
})(typeof globalThis !== 'undefined' ? globalThis : this);
