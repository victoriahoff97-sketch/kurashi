// Bewerbungen: Reiter auf der Aufgaben-Seite und eine kurze Karte auf der Heute-Seite.
(function (root) {
  const KU = root.KU;
  const { h, oeffne, schliesse, melde } = KU.dom;
  const app = () => KU.app;
  const B = () => KU.bewerbung;
  const HEUTE_HOECHSTENS = 2;

  const kurzTag = t => KU.turnus.KURZ[KU.zeit.wochentag(t)] + ' ' + Number(t.slice(8)) + '.' + Number(t.slice(5, 7)) + '.';
  const tun = fn => app().aendern(s => fn(s, app().jetzt()));
  const terminText = g => (g ? 'Gespräch ' + kurzTag(g.termin) + (g.uhrzeit ? ', ' + g.uhrzeit + ' Uhr' : '') : null);

  function wegLeiste(z, tippbar) {
    return h('div', { class: 'weg-leiste', role: tippbar ? 'group' : 'img', 'aria-label': 'Weg der Bewerbung, gerade: ' + B().STUFEN[z.stufe].name }, B().STUFEN.map((st, i) => {
      const klasse = 'weg-stufe' + (i === z.stufe ? ' jetzt' : '') + ((z.geschafft || {})[st.id] ? ' fertig' : '');
      return tippbar
        ? h('button', { class: klasse, 'aria-current': i === z.stufe ? 'step' : null, onclick: () => tun((s, j) => B().zuStufe(s, z.id, i, j)) }, st.name)
        : h('span', { class: klasse }, st.name);
    }));
  }

  const haken = e => h('button', { class: 'kreis-knopf klein', 'aria-label': 'Erledigt: ' + e.titel, onclick: () => { KU.uiHeute.haken(e, app().heute()); if (!e.frosch) melde('✓ ' + e.titel); } });
  const weiterText = z => 'Weiter: ' + B().STUFEN[z.stufe + 1].name;

  // --- Heute-Seite ---
  function kurz() {
    const s = app().state;
    const liste = B().offene(s);
    if (!liste.length) return null;
    // Wer ein Gespräch vor sich hat, steht oben, dann wer am weitesten ist
    const rang = z => { const g = B().gespraech(s, z.id); return g && g.termin >= app().heute() ? g.termin : '9' + (9 - z.stufe); };
    const zeigen = liste.slice().sort((a, b) => (rang(a) < rang(b) ? -1 : rang(a) > rang(b) ? 1 : 0)).slice(0, HEUTE_HOECHSTENS);
    const zu = () => KU.uiPlan.zeige('bewerbung');
    return h('div', { class: 'karte weg-karte' }, h('h3', {}, liste.length === 1 ? 'Bewerbung' : 'Bewerbungen', h('a', { class: 'link', href: '#/aufgaben', onclick: zu }, liste.length > zeigen.length ? 'alle ' + liste.length + ' ›' : 'mehr ›')),
      zeigen.map(z => {
        const e = B().naechster(s, z.id);
        const g = terminText(B().gespraech(s, z.id));
        return h('div', { class: 'weg-block' }, h('div', { class: 'weg-titel' }, z.titel, g ? h('small', {}, g) : null), wegLeiste(z, false),
          e ? h('div', { class: 'plan-zeile' }, haken(e), h('span', { class: 'plan-titel' }, e.titel))
            : h('a', { class: 'link', href: '#/aufgaben', onclick: zu }, z.stufe === B().LETZTE ? 'Kurz zurückblicken ›' : 'Alles geschafft. ' + weiterText(z) + ' ›'));
      }));
  }

  // --- Fenster ---
  function bearbeiten(z) {
    const titel = h('input', { type: 'text', value: z.titel });
    const link = h('input', { type: 'url', value: z.link || '', placeholder: 'https://…' });
    const fehler = h('div', { class: 'fehler', 'aria-live': 'polite' });
    const ok = () => {
      if (!titel.value.trim()) { fehler.textContent = 'Bitte einen Namen eingeben.'; return; }
      const l = link.value.trim();
      if (l && !/^https?:\/\//i.test(l)) { fehler.textContent = 'Der Link muss mit https:// anfangen.'; return; }
      schliesse();
      tun((s, j) => B().notieren(B().umbenennen(s, z.id, titel.value.trim(), j), z.id, { link: l || null }, j));
    };
    const weg = () => { schliesse(); tun((s, j) => B().entfernen(s, z.id, j)); melde('Entfernt'); };
    oeffne([h('label', { class: 'feld' }, h('span', {}, 'Stelle'), titel), h('label', { class: 'feld' }, h('span', {}, 'Link zur Anzeige (optional)'), link), fehler,
      h('div', { class: 'reihe-knoepfe' }, h('button', { class: 'link', onclick: weg }, 'Entfernen'), h('button', { class: 'knopf', onclick: schliesse }, 'Abbrechen'), h('button', { class: 'knopf haupt', onclick: ok }, 'Speichern'))], 'Bewerbung');
  }

  function terminFenster(z) {
    const g = B().gespraech(app().state, z.id);
    const tag = h('input', { type: 'date', value: g ? g.termin : '' });
    const uhr = h('input', { type: 'time', value: (g && g.uhrzeit) || '' });
    const fehler = h('div', { class: 'fehler', 'aria-live': 'polite' });
    const ok = () => { if (!tag.value) { fehler.textContent = 'Bitte den Tag wählen.'; return; } schliesse(); tun((s, j) => B().gespraechAm(s, z.id, tag.value, uhr.value, j)); };
    oeffne([h('div', { class: 'feld-reihe' }, h('label', { class: 'feld' }, h('span', {}, 'Tag'), tag), h('label', { class: 'feld' }, h('span', {}, 'Uhrzeit (optional)'), uhr)), fehler,
      h('p', { class: 'leise' }, 'Steht dann bei deinen Terminen und erinnert dich am Tag vorher.'),
      h('div', { class: 'reihe-knoepfe' }, g ? h('button', { class: 'link', onclick: () => { schliesse(); tun((s, j) => B().gespraechAm(s, z.id, null, null, j)); } }, 'Entfernen') : null,
        h('button', { class: 'knopf', onclick: schliesse }, 'Abbrechen'), h('button', { class: 'knopf haupt', onclick: ok }, 'Speichern'))], 'Gespräch');
  }

  function schrittFenster(z) {
    const f = h('input', { type: 'text', placeholder: 'z. B. Zeugnisse einscannen' });
    const ok = () => { const t = f.value.trim(); if (!t) return f.focus(); schliesse(); tun((s, j) => B().schrittDazu(s, z.id, t, j)); };
    f.addEventListener('keydown', ev => { if (ev.key === 'Enter') ok(); });
    oeffne([f, h('div', { class: 'reihe-knoepfe' }, h('button', { class: 'knopf', onclick: schliesse }, 'Abbrechen'), h('button', { class: 'knopf haupt', onclick: ok }, 'Dazu'))], 'Eigener Schritt');
  }

  function rueckblickFenster(z) {
    const gut = h('textarea', { rows: '2', placeholder: 'Auch Kleines zählt' }, z.gut || '');
    const mit = h('textarea', { rows: '2', placeholder: 'Steht beim nächsten Vorbereiten für dich bereit' }, z.mitnehmen || '');
    let ausgang = z.ausgang || 'offen';
    const chips = B().AUSGANG.map(([w, t]) => h('button', { type: 'button', class: 'wahl-chip', 'aria-pressed': String(w === ausgang), onclick: () => { ausgang = w; chips.forEach((c, i) => c.setAttribute('aria-pressed', String(B().AUSGANG[i][0] === w))); } }, t));
    const felder = () => ({ gut: gut.value.trim(), mitnehmen: mit.value.trim(), ausgang });
    const speichern = () => { const f = felder(); schliesse(); tun((s, j) => B().notieren(s, z.id, f, j)); };
    const zu = () => { const f = felder(); schliesse(); tun((s, j) => B().abschliessen(s, z.id, f, j)); melde('Abgeschlossen. Was du gelernt hast, bleibt.'); };
    oeffne([h('label', { class: 'feld' }, h('span', {}, 'Was lief gut?'), gut), h('label', { class: 'feld' }, h('span', {}, 'Was nimmst du fürs nächste Mal mit?'), mit),
      h('div', { class: 'feld' }, h('span', {}, 'Wie ging es aus?'), h('div', { class: 'wahl-chips' }, chips)),
      h('div', { class: 'reihe-knoepfe' }, h('button', { class: 'knopf', onclick: speichern }, 'Speichern'), h('button', { class: 'knopf haupt', onclick: zu }, 'Abschließen'))], 'Rückblick');
  }

  // --- Reiter „Bewerbung“ ---
  function karte(z) {
    const s = app().state;
    const schritte = B().schritte(s, z.id);
    const letzte = z.stufe === B().LETZTE;
    const fertig = schritte.every(x => x.fertig);
    const g = B().gespraech(s, z.id);
    const tipps = B().STUFEN[z.stufe].id === 'vorbereiten' ? B().mitgenommen(s, z.id) : [];
    const stufe = B().STUFEN[z.stufe].id;
    return h('div', { class: 'karte weg-karte' },
      h('h3', {}, h('button', { class: 'plan-titel', title: 'Bearbeiten', onclick: () => bearbeiten(z) }, z.titel), z.link ? h('a', { class: 'link', href: z.link, target: '_blank', rel: 'noopener' }, 'Anzeige ↗') : null),
      wegLeiste(z, true),
      schritte.map(({ eintrag: e, fertig: f }) => h('div', { class: 'plan-zeile' + (f ? ' fertig' : '') },
        f ? h('button', { class: 'kreis-knopf klein an', 'aria-label': 'Doch nicht erledigt: ' + e.titel, onclick: () => tun((st, j) => KU.daten.rueckgaengig(st, e.id, KU.rhythmus.letzte(st, e.id), j)) }, '✓') : haken(e),
        h('button', { class: 'plan-titel', title: 'Bearbeiten', onclick: () => KU.uiEintrag.formular(e) }, e.titel))),
      tipps.length ? h('div', { class: 'hinweis' }, h('strong', {}, 'Das wolltest du mitnehmen:'), tipps.slice(0, 3).map(t => h('div', {}, '· ' + t.text))) : null,
      letzte && z.ausgang === 'absage' ? h('p', { class: 'leise' }, 'Schade. Was du dafür geschafft hast, zählt trotzdem.') : null,
      h('div', { class: 'weg-links' },
        letzte ? null : h('button', { class: 'link', onclick: () => schrittFenster(z) }, '＋ Schritt'),
        z.stufe >= 1 && !letzte ? h('button', { class: 'link', onclick: () => terminFenster(z) }, g ? terminText(g) : '＋ Gesprächstermin') : null,
        z.stufe >= 1 && !letzte ? h('button', { class: 'link', onclick: () => tun((st, j) => B().absage(st, z.id, j)) }, 'Absage bekommen') : null,
        stufe === 'stelle' ? h('button', { class: 'link', onclick: () => { tun((st, j) => B().abschliessen(st, z.id, { ausgang: 'passt' }, j)); melde('Beiseitegelegt. Auch das ist eine Entscheidung.'); } }, 'Passt nicht zu mir') : null),
      h('div', { class: 'reihe-knoepfe' }, letzte
        ? h('button', { class: 'knopf haupt', onclick: () => rueckblickFenster(z) }, 'Kurzer Rückblick')
        : h('button', { class: 'knopf' + (fertig ? ' haupt' : ''), onclick: () => tun((st, j) => B().weiter(st, z.id, j)) }, weiterText(z))));
  }

  function seite(el) {
    const s = app().state;
    const feld = h('input', { type: 'text', placeholder: 'Welche Stelle interessiert dich?', 'aria-label': 'Neue Stelle', enterkeyhint: 'done' });
    const dazu = () => { const t = feld.value.trim(); if (!t) return feld.focus(); tun((st, j) => B().neu(st, { titel: t }, j).state); };
    feld.addEventListener('keydown', ev => { if (ev.key === 'Enter') dazu(); });
    el.append(h('div', { class: 'sammel-neu' }, feld, h('button', { class: 'knopf rund haupt', 'aria-label': 'Stelle anlegen', onclick: dazu }, '＋')));
    const n = B().bilanz(s);
    if (n.stellen) {
      const kachel = (zahl, text) => h('div', { class: 'weg-zahl' }, h('strong', {}, zahl), h('span', { class: 'leise' }, text));
      el.append(h('div', { class: 'karte weg-bilanz' }, kachel(n.stellen, n.stellen === 1 ? 'Stelle angesehen' : 'Stellen angesehen'), kachel(n.geschrieben, n.geschrieben === 1 ? 'Bewerbung geschrieben' : 'Bewerbungen geschrieben'), kachel(n.gespraeche, n.gespraeche === 1 ? 'Gespräch geführt' : 'Gespräche geführt')));
    }
    const offene = B().offene(s);
    offene.forEach(z => el.append(karte(z)));
    if (!offene.length) el.append(h('div', { class: 'karte' }, h('p', { class: 'leise' }, 'Trag eine Stelle ein, die dich interessiert. Danach geht es in kleinen Schritten weiter, immer nur einer auf einmal.')));
    const fertige = B().fertige(s);
    if (fertige.length) {
      el.append(h('details', { class: 'karte mehr-felder' }, h('summary', {}, fertige.length + ' abgeschlossen'), fertige.map(z => h('div', { class: 'plan-zeile' },
        h('div', { class: 'plan-titel' }, z.titel, h('small', {}, [(B().AUSGANG.find(a => a[0] === z.ausgang) || [])[1], z.gut ? 'Gut: ' + z.gut : null, z.mitnehmen ? 'Mitnehmen: ' + z.mitnehmen : null].filter(Boolean).join(' · '))),
        h('button', { class: 'link', onclick: () => tun((st, j) => B().oeffnen(st, z.id, j)) }, 'wieder öffnen')))));
    }
  }

  root.KU.uiBewerbung = { kurz, seite };
})(typeof globalThis !== 'undefined' ? globalThis : this);
