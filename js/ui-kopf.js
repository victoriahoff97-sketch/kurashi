// Kopf leeren: ein großes Feld für alles auf einmal, eine Sache pro Zeile. Steht auf der To-do-Seite, im Abendritual
// und hinter dem ＋ auf der Heute-Seite. Was noch nicht abgelegt ist, geht beim Schließen nicht verloren.
(function (root) {
  const KU = root.KU;
  const { h, melde } = KU.dom;
  const app = () => KU.app;
  let entwurf = '';

  function wannText(x) {
    const heute = app().heute();
    if (!x.termin) return 'irgendwann';
    if (x.frist) return KU.zeit.fristText(x.termin, heute);
    const n = KU.zeit.abstand(heute, x.termin);
    const tag = n === 0 ? 'heute' : n === 1 ? 'morgen' : KU.turnus.KURZ[KU.zeit.wochentag(x.termin)] + ' ' + Number(x.termin.slice(8)) + '.' + Number(x.termin.slice(5, 7)) + '.' + (x.termin.slice(0, 4) === heute.slice(0, 4) ? '' : x.termin.slice(0, 4));
    return x.uhrzeit ? 'Termin ' + tag + ', ' + KU.wochenplan.zeitText(x) : tag;
  }

  function meldung(r) {
    if (r.bei.length === 1 && r.anzahl === 1) return 'Liegt jetzt bei „' + r.bei[0] + '“.';
    if (r.anzahl === 1) return r.heute ? 'Steht heute.' : 'Gut aufgehoben im Braindump.';
    if (r.bei.length) return r.anzahl + ' Sachen abgelegt, ' + r.bei.length + ' davon bei Reisen und Projekten.';
    return r.anzahl + ' Sachen im Braindump' + (r.heute ? ', ' + r.heute + (r.heute === 1 ? ' steht heute.' : ' stehen heute.') : '. Dein Kopf ist frei.');
  }
  function ablegen(text, dazu, ziele) {
    let r = null;
    app().aendern(s => { r = KU.kopf.ablegen(s, text, dazu || {}, app().jetzt(), ziele); return r.state; });
    if (r && r.anzahl) melde(meldung(r));
  }

  // dazu: () => Felder für alle, etwa der gewählte Bereich; danach: läuft vor dem Ablegen (Fenster schließen)
  function feld({ dazu, danach, zeilen = 2 } = {}) {
    const f = h('textarea', { rows: zeilen, placeholder: 'Was geht dir durch den Kopf? Ein Gedanke je Zeile.', 'aria-label': 'Was geht dir durch den Kopf? Ein Gedanke je Zeile.' });
    f.value = entwurf;
    const vorschau = h('div', { class: 'kopf-vorschau', 'aria-live': 'polite' });
    const wahl = new Map(); // Zeile → gewählter Platz in der Liste der Orte; die Länge heißt: nirgends dazu
    const lesen = () => KU.kopf.lesen(f.value, app().heute()).map(x => { const orte = KU.kopf.orte(app().state, x, app().heute()); return { x, orte, ziel: orte[wahl.get(x.titel) || 0] || null }; });
    const knopf = h('button', { class: 'knopf haupt', onclick: () => {
      const t = f.value;
      if (!t.trim()) return f.focus();
      const ziele = lesen().map(z => z.ziel);
      entwurf = '';
      f.value = '';
      if (danach) danach();
      ablegen(t, dazu && dazu(), ziele);
    } });
    const hoch = () => { f.style.height = 'auto'; if (f.scrollHeight) f.style.height = f.scrollHeight + 2 + 'px'; };
    const zeigen = () => {
      entwurf = f.value;
      const liste = lesen();
      hoch();
      vorschau.replaceChildren(...liste.map(({ x, orte, ziel }) => h('div', {}, h('span', {}, x.titel),
        orte.length ? h('button', { type: 'button', class: 'kopf-ort' + (ziel ? ' an' : ''), title: 'Antippen zum Ändern', onclick: () => { wahl.set(x.titel, ((wahl.get(x.titel) || 0) + 1) % (orte.length + 1)); zeigen(); } }, ziel ? '→ ' + ziel.name : 'nur To-do') : null,
        ziel && !x.termin ? null : h('span', { class: x.termin ? 'mit-tag' : 'leise' }, wannText(x)))));
      knopf.textContent = liste.length > 1 ? liste.length + ' ablegen' : 'Ablegen';
    };
    f.addEventListener('input', zeigen);
    const gesprochen = t => { entwurf = [entwurf.trimEnd(), t.trim()].filter(Boolean).join('\n'); if (danach) oeffnen(); else app().zeichnen(); };
    zeigen();
    if (entwurf) setTimeout(hoch, 0); // die Höhe steht erst fest, wenn das Feld auf der Seite ist
    return h('div', { class: 'kopf-feld' }, f, vorschau,
      h('div', { class: 'reihe-knoepfe' }, h('button', { class: 'knopf rund', 'aria-label': 'Einsprechen', onclick: () => KU.uiEintrag.sprechen(gesprochen), html: KU.dom.MIKRO }), knopf));
  }

  function oeffnen() {
    KU.dom.oeffne([feld({ danach: KU.dom.schliesse, zeilen: 5 }),
      h('p', { class: 'leise klein' }, 'Ein Tag oder eine Uhrzeit im Text wird erkannt: „Paket Freitag“, „Zahnarzt 14.2. 10:30“, „dringend Rechnung“. Was zu einer Reise oder einem Projekt passt, kommt gleich dorthin.'),
      h('button', { class: 'link', onclick: () => KU.uiEintrag.schnellOeffnen('0') }, 'Lieber einzeln planen')], 'Kopf leeren');
  }

  root.KU.uiKopf = { feld, oeffnen, ablegen };
})(typeof globalThis !== 'undefined' ? globalThis : this);
