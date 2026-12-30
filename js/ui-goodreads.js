// Bücher › Goodreads: einmal das Profil angeben, dann auf Knopfdruck abgleichen. Vor dem Übernehmen steht alles zum Ansehen da.
(function (root) {
  const KU = root.KU;
  const { h, oeffne, schliesse, melde } = KU.dom;
  const app = () => KU.app;
  const ui = () => KU.uiSeiten;
  const G = () => KU.goodreads;
  const PROFIL = 'kurashi-goodreads'; // die Profilnummer bleibt auf diesem Gerät
  const IM_NETZ = 'https://victoriahoff97-sketch.github.io/kurashi/#/buecher';
  const GEDULD = 25000;
  const profil = () => { try { return G().profilNummer(KU.ablage.ort().getItem(PROFIL)); } catch (e) { return null; } };
  const tagText = t => Number(t.slice(8, 10)) + '. ' + KU.zeit.monatName(t) + (t.slice(0, 4) === app().heute().slice(0, 4) ? '' : ' ' + t.slice(0, 4));

  // Goodreads liefert nur Skripte. Sie laufen in einem Rahmen ohne eigene Herkunft: von dort aus sind weder diese Seite noch ihre Daten zu erreichen
  function holen(nummer) {
    return new Promise((ok, nein) => {
      const marke = [...crypto.getRandomValues(new Uint8Array(16))].map(n => n.toString(16).padStart(2, '0')).join('');
      const rahmen = h('iframe', { sandbox: 'allow-scripts', referrerpolicy: 'no-referrer', hidden: true, title: 'Goodreads', 'aria-hidden': 'true' });
      const ende = (fn, x) => { clearTimeout(uhr); root.removeEventListener('message', hoeren); rahmen.remove(); fn(x); };
      const hoeren = e => {
        if (e.source !== rahmen.contentWindow || e.origin !== 'null') return;
        const d = G().pruefen(e.data, marke);
        if (d) ende(d.fehler ? nein : ok, d.fehler ? new Error(d.fehler) : d);
      };
      const uhr = setTimeout(() => ende(nein, new Error('stumm')), GEDULD);
      root.addEventListener('message', hoeren);
      rahmen.srcdoc = G().rahmenSeite(nummer, marke, location.origin);
      document.body.append(rahmen);
    });
  }

  function start() {
    // In der Android-App käme fremder Code an die Brücke zum Gerät (window.Huelle gibt es dort in jedem Rahmen): dort bleibt es aus
    if (KU.ablage.istAndroid()) {
      return oeffne([h('p', {}, 'Der Abgleich läuft im Browser. Was du dort übernimmst, kommt über dein Konto von selbst hierher.'),
        h('div', { class: 'reihe-knoepfe' }, h('button', { class: 'knopf', type: 'button', onclick: schliesse }, 'Schließen'), h('a', { class: 'knopf haupt', href: IM_NETZ, onclick: schliesse }, 'Im Browser öffnen'))], 'Goodreads');
    }
    const da = profil(), feld = h('input', { type: 'text', value: da || '', placeholder: 'https://www.goodreads.com/user/show/…', autocapitalize: 'off', autocomplete: 'off', spellcheck: 'false' });
    const fehler = h('div', { class: 'fehler', 'aria-live': 'polite' }), knopf = h('button', { class: 'knopf haupt', type: 'button' }, 'Mit Goodreads abgleichen');
    const los = async () => {
      const nummer = G().profilNummer(feld.value);
      if (!nummer) { fehler.textContent = 'In dem Link fehlt die Zahl. Sie steht in der Adresse deines Profils nach „user/show/“.'; return; }
      try { KU.ablage.ort().setItem(PROFIL, nummer); } catch (e) { /* dann beim nächsten Mal noch einmal */ }
      fehler.textContent = '';
      knopf.disabled = true;
      knopf.textContent = 'Schaut nach …';
      try {
        const daten = await holen(nummer);
        if (knopf.isConnected) zeigen(daten);
      } catch (e) {
        fehler.textContent = e.message === 'profil' ? 'Zu dieser Zahl zeigt Goodreads keine Bücher. Stimmt der Link, und ist dein Profil öffentlich?' : 'Goodreads antwortet gerade nicht. Versuch es später noch einmal.';
        knopf.disabled = false;
        knopf.textContent = 'Mit Goodreads abgleichen';
      }
    };
    knopf.addEventListener('click', los);
    feld.addEventListener('keydown', e => { if (e.key === 'Enter' && !knopf.disabled) los(); });
    oeffne([h('p', { class: 'leise', 'data-ruhig': !!da }, 'Schaut, was in deinen Regalen neu ist. Du siehst alles, bevor es übernommen wird.'), ui().feld('Link zu deinem Profil', feld), fehler,
      h('div', { class: 'reihe-knoepfe' }, h('button', { class: 'knopf', type: 'button', onclick: schliesse }, 'Schließen'), knopf)], 'Goodreads');
  }

  function zeigen(daten) {
    const antworten = {}, tage = {}, laeuftNicht = new Set(), wunsch = new Set();
    let wunschAuf = false;
    const blatt = h('div', { class: 'gr-blatt' });
    const mitBild = (z, ...text) => [z.bild ? h('img', { src: z.bild, alt: '', referrerpolicy: 'no-referrer', loading: 'lazy' }) : h('span', { class: 'gr-ohne' }), h('span', { class: 'gr-text' }, h('b', {}, G().ohneReihe(z.titel)), text)];
    const zusatz = z => [z.autor, z.sterne ? '★ ' + String(z.sterne).replace('.', ',') : null].filter(Boolean).join(' · ');
    const klein = t => (t ? h('small', {}, t) : null);
    const haken = (z, an, wechsel, ...text) => h('label', { class: 'gr-zeile' }, h('input', { type: 'checkbox', checked: an, onchange: e => wechsel(e.target.checked) }), mitBild(z, ...text));
    const wann = x => (x.nach && x.vor ? 'zwischen ' + tagText(x.nach) + ' und ' + tagText(x.vor) : x.nach ? 'nach dem ' + tagText(x.nach) : x.vor ? 'vor dem ' + tagText(x.vor) : '');
    const uebernehmen = p => {
      let r = null;
      const wahl = { laeuft: p.laeuft.map(x => x.zeile.id).filter(id => !laeuftNicht.has(id)), wunsch: [...wunsch], gelesen: tage };
      schliesse();
      app().aendern(st => { r = G().anwenden(st, daten, antworten, wahl, app().jetzt()); return r.state; });
      melde([r.neu ? r.neu + (r.neu === 1 ? ' Buch' : ' Bücher') + ' übernommen' : null, r.ergaenzt ? r.ergaenzt + ' ergänzt' : null].filter(Boolean).join(', ') || 'Nichts geändert');
    };
    const zeichnen = () => {
      const p = G().plan(app().state, daten, app().heute(), antworten), teil = (titel, ...rest) => h('section', {}, h('h4', {}, titel), rest);
      if (!Object.values(p).some(l => l.length)) return blatt.replaceChildren(h('p', {}, 'Alles schon da.'), h('div', { class: 'reihe-knoepfe' }, h('button', { class: 'knopf haupt', type: 'button', onclick: schliesse }, 'Gut')));
      const alle = p.wunsch.length > 0 && p.wunsch.every(x => wunsch.has(x.zeile.id));
      blatt.replaceChildren(...[
        p.fraglich.length ? teil('Ist das dasselbe Buch?', p.fraglich.map(({ zeile, buch }) => h('div', { class: 'gr-zeile gr-frage' }, mitBild(zeile, klein('bei dir: ' + buch.titel)),
          ui().chips([[true, 'Ja'], [false, 'Nein']], () => false, w => { antworten[zeile.id] = w; zeichnen(); })))) : null,
        p.laeuft.length ? teil('Gerade dabei', p.laeuft.map(({ zeile, buch }) => haken(zeile, !laeuftNicht.has(zeile.id), an => laeuftNicht[an ? 'delete' : 'add'](zeile.id), klein(buch ? 'steht bei dir noch ungelesen' : zusatz(zeile))))) : null,
        p.gelesen.length ? teil('Ausgelesen', h('p', { class: 'leise' }, 'Goodreads verrät den Tag nicht. Mit einem Datum kommt das Buch ins Regal, ohne bleibt alles, wie es ist.'), p.gelesen.map(x => h('label', { class: 'gr-zeile gr-fertig' }, mitBild(x.zeile, klein(zusatz(x.zeile)), klein(wann(x))),
          h('input', { type: 'date', max: app().heute(), value: tage[x.zeile.id] || '', 'aria-label': 'Fertig am', onchange: e => { tage[x.zeile.id] = e.target.value; } })))) : null,
        p.wunsch.length ? h('details', { open: wunschAuf, ontoggle: e => { wunschAuf = e.target.open; } }, h('summary', {}, p.wunsch.length === 1 ? 'Ein Buch auf der Wunschliste' : p.wunsch.length + ' Bücher auf der Wunschliste'),
          h('p', { class: 'leise' }, 'Was du ankreuzt, kommt zu „Ungelesen“.'), p.wunsch.length > 1 ? h('button', { class: 'link', type: 'button', onclick: () => { p.wunsch.forEach(x => wunsch[alle ? 'delete' : 'add'](x.zeile.id)); zeichnen(); } }, alle ? 'Keins ankreuzen' : 'Alle ankreuzen') : null,
          p.wunsch.map(({ zeile }) => haken(zeile, wunsch.has(zeile.id), an => { wunsch[an ? 'add' : 'delete'](zeile.id); }))) : null,
        p.ergaenzen.length ? h('p', { class: 'leise' }, (p.ergaenzen.length === 1 ? 'Bei einem Buch' : 'Bei ' + p.ergaenzen.length + ' Büchern') + ' kommen fehlende Angaben dazu, etwa Cover, Autor oder Sterne.') : null,
        ui().knoepfe('Übernehmen', () => uebernehmen(p)),
      ].filter(Boolean));
    };
    zeichnen();
    oeffne([h('div', { 'data-ruhig': true }), blatt], 'Neu bei Goodreads');
  }

  root.KU.uiGoodreads = { start };
})(typeof globalThis !== 'undefined' ? globalThis : this);
