// Ansichten für weniger auf einmal: Winterplan einrichten, volle Tage markieren, Kopf leeren am Abend.
(function (root) {
  const KU = root.KU;
  const { h, oeffne, schliesse, melde } = KU.dom;
  const app = () => KU.app;
  const kurzTag = t => KU.turnus.KURZ[KU.zeit.wochentag(t)] + ' ' + Number(t.slice(8)) + '.' + Number(t.slice(5, 7)) + '.';

  // Beim ersten Einrichten vorgewählt (Schlüssel aus den Startdaten)
  const KERN = ['training', 'paarabend', 'lernschlange'];
  const NEU = [
    { suche: /ordnung/i, bereich: /haushalt/i, felder: { titel: 'Grundordnung · 10 Min', kurz: 'Grundordnung', mini: '5 Min: alles Herumliegende in einen Korb' } },
    { suche: /hautpflege|skincare/i, bereich: /pflege|beauty/i, felder: { titel: 'Hautpflege am Abend', kurz: 'Hautpflege', mini: 'Nur reinigen und eincremen' } },
  ];
  const STUFEN = [[0, 'ruht'], [1, 'bleibt'], [2, 'auch an vollen Tagen']];

  // Eine Zeile mit drei Knöpfen; gibt {el, wert()} zurück
  function stufenZeile(titel, start, neu) {
    let wert = start;
    const knoepfe = STUFEN.map(([v, t]) => h('button', { type: 'button', class: 'wahl-chip', 'aria-pressed': String(v === wert), onclick: () => {
      wert = v; knoepfe.forEach((k, i) => k.setAttribute('aria-pressed', String(STUFEN[i][0] === v)));
    } }, neu && v === 0 ? 'nein' : t));
    return { el: h('div', { class: 'stufen-zeile' }, h('div', { class: 'stufen-titel' }, titel, neu ? h('span', { class: 'leise' }, ' · neu') : null), h('div', { class: 'wahl-chips', role: 'group', 'aria-label': titel }, knoepfe)), wert: () => wert };
  }

  function einrichten() {
    const s = app().state;
    const heute = app().heute();
    const alt = s.einstellungen.winterplan;
    const da = KU.ruhe.waehlbar(s);
    const zeilen = da.map(e => ({ e, z: stufenZeile(e.kurz || e.titel.split(':')[0], e.vollTag ? 2 : (alt ? alt.kern.includes(e.id) : KERN.includes(e.schluessel)) ? 1 : 0) }));
    const neue = NEU.filter(n => !s.eintraege.some(e => e.aktiv && n.suche.test(e.titel))).map(n => ({ n, z: stufenZeile(n.felder.kurz, alt ? 0 : 2, true) }));
    const bis = h('input', { type: 'date', min: heute, value: alt && alt.bis >= heute ? alt.bis : KU.ruhe.vorschlagBis(heute) });
    const karten = h('input', { type: 'number', inputmode: 'numeric', min: '1', max: '15', value: alt ? alt.karten : KU.ruhe.KARTEN });
    const fehler = h('div', { class: 'fehler', 'aria-live': 'polite' });
    const start = () => {
      if (!bis.value || bis.value < heute) { fehler.textContent = 'Bitte ein Datum wählen, das noch kommt.'; return; }
      const j = app().jetzt();
      const n = Math.max(1, Math.min(15, Math.round(Number(karten.value)) || KU.ruhe.KARTEN));
      schliesse();
      app().aendern(st => {
        const kern = zeilen.filter(x => x.z.wert()).map(x => x.e.id);
        for (const { e, z } of zeilen) if (!!e.vollTag !== (z.wert() === 2)) st = KU.daten.eintragSpeichern(st, { id: e.id, vollTag: z.wert() === 2 }, j).state;
        for (const { n: x, z } of neue) {
          if (!z.wert()) continue;
          const b = st.einstellungen.bereiche.find(y => x.bereich.test(y.name));
          const r = KU.daten.eintragSpeichern(st, Object.assign({ art: 'gewohnheit', proWoche: 7, bereich: b ? b.id : null, vollTag: z.wert() === 2 }, x.felder), j);
          st = r.state; kern.push(r.id);
        }
        st = KU.ruhe.planSetzen(st, { von: alt && alt.bis >= heute ? alt.von : heute, bis: bis.value, karten: n, kern }, j);
        return KU.reihe.neuBauen(st, heute, j);
      });
      melde('Winterplan läuft bis ' + KU.zeit.datumLang(bis.value) + '.');
    };
    oeffne([h('p', { class: 'leise' }, 'Wenige Karten am Tag, der Rest macht Pause. Termine, Geburtstage und was „immer dabei“ ist, laufen weiter. Über „Mehr?“ kommst du jederzeit an alles.'),
      h('div', { class: 'feld-reihe' }, h('label', { class: 'feld' }, h('span', {}, 'Bis'), bis), h('label', { class: 'feld' }, h('span', {}, 'Karten pro Tag'), karten)),
      neue.map(x => x.z.el), zeilen.map(x => x.z.el), fehler,
      h('div', { class: 'reihe-knoepfe' }, h('button', { class: 'knopf', onclick: schliesse }, 'Abbrechen'), h('button', { class: 'knopf haupt', onclick: start }, alt ? 'Speichern' : 'Winterplan starten'))], 'Winterplan');
  }

  function beenden() {
    app().aendern(s => KU.reihe.neuBauen(KU.ruhe.planSetzen(s, null, app().jetzt()), app().heute(), app().jetzt()));
    melde('Alles läuft wieder normal.');
  }

  // Heute-Seite: einmal anbieten
  function angebot() {
    if (!KU.ruhe.anbieten(app().state, app().heute())) return null;
    return h('div', { class: 'karte planen' }, h('h3', {}, 'Ruhiger durch den Winter'),
      h('p', { class: 'leise' }, 'Bis Ende Februar nur wenige Karten am Tag. Du wählst, was bleibt, alles andere macht Pause.'),
      h('div', { class: 'reihe-knoepfe' },
        h('button', { class: 'link', onclick: () => app().aendern(s => KU.ruhe.planSetzen(s, null, app().jetzt())) }, 'Nein danke'),
        h('button', { class: 'knopf haupt', onclick: einrichten }, 'Einrichten')));
  }

  // Heute-Seite, ganz unten: was gerade Pause hat
  function ruhtZeile(tag) {
    const p = KU.ruhe.plan(app().state, tag);
    if (!p) return null;
    const n = KU.ruhe.ruhende(app().state, tag).length;
    return h('p', { class: 'ruht-zeile' }, h('button', { class: 'link', onclick: einrichten }, (n ? n + (n === 1 ? ' Sache ruht' : ' Sachen ruhen') : 'Winterplan') + ' bis ' + KU.zeit.datumLang(p.bis)));
  }

  // Einstellungen
  function karteEinstellungen() {
    const p = app().state.einstellungen.winterplan;
    const laeuft = p && p.bis >= app().heute();
    return h('div', { class: 'karte' }, h('h3', {}, 'Weniger auf einmal'),
      h('p', { class: 'leise' }, laeuft ? 'Winterplan bis ' + KU.zeit.datumLang(p.bis) + ', ' + p.karten + ' Karten am Tag.' : 'Winterplan: für eine Weile nur wenige Karten am Tag. Volle Tage: nur zwei Kleinigkeiten.'),
      h('div', { class: 'wahl-chips' },
        h('button', { class: 'knopf', onclick: einrichten }, laeuft ? 'Winterplan ändern' : 'Winterplan einrichten'),
        laeuft ? h('button', { class: 'knopf', onclick: beenden }, 'Beenden') : null,
        h('button', { class: 'knopf', onclick: volleTage }, 'Volle Tage')));
  }

  // --- Volle Tage: die nächsten zwei Wochen, je Tag antippen, was ansteht ---
  function volleTage() {
    const heute = app().heute();
    const tage = Array.from({ length: 14 }, (_, i) => KU.zeit.plusTage(heute, i));
    const zeile = t => {
      const an = new Set((app().state.tage[t] || {}).voll || []);
      const el = h('div', { class: 'voll-zeile' + (an.size ? ' an' : '') }, h('span', { class: 'plan-tag' }, t === heute ? 'Heute' : kurzTag(t)),
        h('div', { class: 'wahl-chips', role: 'group', 'aria-label': kurzTag(t) }, KU.ruhe.VOLL_ARTEN.map(([id, name]) => h('button', { type: 'button', class: 'wahl-chip', 'aria-pressed': String(an.has(id)), onclick: ev => {
          an.has(id) ? an.delete(id) : an.add(id);
          ev.currentTarget.setAttribute('aria-pressed', String(an.has(id)));
          el.classList.toggle('an', an.size > 0);
          app().aendern(s => KU.ruhe.vollSetzen(s, t, [...an], app().jetzt()));
        } }, name))));
      return el;
    };
    oeffne([h('p', { class: 'leise' }, 'Tippe an, was ansteht. An diesen Tagen wird deine Reihe von selbst klein.'), tage.map(zeile),
      h('div', { class: 'reihe-knoepfe' }, h('button', { class: 'knopf haupt', onclick: schliesse }, 'Fertig'))], 'Volle Tage');
  }

  const vollNamen = tag => ((app().state.tage[tag] || {}).voll || []).map(id => (KU.ruhe.VOLL_ARTEN.find(a => a[0] === id) || [])[1]).filter(Boolean).join(', ');

  // --- Kopf leeren: alles Kreisende ablegen, eins davon für morgen nach vorn ---
  function kopfLeeren(tag) {
    const s = app().state;
    const liste = KU.ruhe.heuteAbgelegt(s, tag);
    const vorn = KU.ruhe.zuerst(s, KU.zeit.plusTage(tag, 1));
    const feld = h('input', { type: 'text', placeholder: 'Was kreist noch?', 'aria-label': 'Was kreist noch?', enterkeyhint: 'done' });
    const dazu = () => { const v = feld.value.trim(); if (!v) return feld.focus(); KU.uiEintrag.schnell(v); const n = document.querySelector('.kopf-leeren .sammel-neu input'); if (n) n.focus(); };
    feld.addEventListener('keydown', ev => { if (ev.key === 'Enter') dazu(); });
    const zeile = e => {
      const an = e.id === vorn;
      const schritt = an ? h('input', { type: 'text', class: 'erster-schritt', value: e.ersterSchritt || '', placeholder: 'Erster kleiner Schritt (wenn du magst)', 'aria-label': 'Erster kleiner Schritt',
        onchange: ev => app().aendern(st => KU.ruhe.morgenZuerst(st, e.id, ev.target.value.trim(), app().jetzt())) }) : null;
      return h('div', { class: 'kopf-zeile' }, h('div', { class: 'plan-zeile' },
        h('button', { class: 'plan-titel', title: 'Bearbeiten', onclick: () => KU.uiEintrag.formular(e) }, e.titel),
        h('button', { class: 'wahl-chip', 'aria-pressed': String(an), onclick: () => app().aendern(st => KU.ruhe.morgenZuerst(st, an ? null : e.id, undefined, app().jetzt())) }, 'morgen zuerst')), schritt);
    };
    return h('div', { class: 'karte kopf-leeren' }, h('h3', {}, 'Kopf leeren', h('a', { class: 'link', href: '#/aufgaben' }, 'alles Abgelegte ›')),
      h('div', { class: 'sammel-neu' }, feld,
        h('button', { class: 'knopf rund', 'aria-label': 'Einsprechen', onclick: () => KU.uiEintrag.sprechen(), html: KU.dom.MIKRO }),
        h('button', { class: 'knopf rund haupt', 'aria-label': 'Ablegen', onclick: dazu }, '＋')),
      liste.map(zeile),
      h('p', { class: 'leise' }, liste.length ? 'Ist abgelegt. Du musst es dir nicht merken.' : 'Schreib oder sprich es ein, dann musst du es dir nicht mehr merken.'));
  }

  root.KU.uiRuhe = { angebot, einrichten, ruhtZeile, karteEinstellungen, volleTage, vollNamen, kopfLeeren };
})(typeof globalThis !== 'undefined' ? globalThis : this);
