// Training (#/training): der Plan je Wochentag zum Antippen, daneben Verlauf und Übersicht.
(function (root) {
  const KU = root.KU;
  const { h, oeffne, schliesse, melde } = KU.dom;
  const app = () => KU.app;
  const ui = () => KU.uiSeiten;
  const T = () => KU.training;
  const TAGE = [[1, 'Mo'], [2, 'Di'], [3, 'Mi'], [4, 'Do'], [5, 'Fr'], [6, 'Sa'], [0, 'So']];
  const LANG = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
  const DANACH = { 1: 'ging mir danach besser', 0: 'wie vorher', '-1': 'ging mir danach schlechter' };
  let gewaehlt = null, verlaufOffen = false;

  function neuFenster(tag) {
    const f = h('textarea', { rows: '6', placeholder: 'Beckenheben 3x12 10 kg\nSeitstütz 3x30 Sek\nClamshells 3x15' });
    const tage = ui().wahlFeld(TAGE, T().tage(app().state).includes(tag) ? [tag] : [], true);
    const fehler = h('div', { class: 'fehler', 'aria-live': 'polite' });
    const ok = () => {
      const l = T().lesen(f.value);
      if (!l.length) { fehler.textContent = 'Schreib mindestens eine Übung auf.'; return; }
      const w = tage.wert();
      if (w.length) gewaehlt = w.includes(tag) ? tag : w[0];
      schliesse();
      app().aendern(st => T().anlegen(st, l, w, app().jetzt()));
      melde(l.length === 1 ? '1 Übung gemerkt' : l.length + ' Übungen gemerkt');
    };
    oeffne([h('p', { class: 'leise' }, 'Eine Übung je Zeile. Sätze, Wiederholungen und Gewicht liest die App mit.'), f, h('div', { class: 'feld' }, h('span', {}, 'An welchen Tagen? Ohne Auswahl: immer'), tage.el), fehler, ui().knoepfe('Speichern', ok)], 'Übungen eintragen');
  }

  function uebungFenster(u) {
    const titel = h('input', { type: 'text', value: u.titel });
    const saetze = h('input', { type: 'number', inputmode: 'numeric', min: '1', max: '20', value: u.saetze || 3 });
    const wdh = h('input', { type: 'text', value: u.wdh || '', placeholder: '12 oder 30 Sek' }), gewicht = h('input', { type: 'text', value: u.gewicht || '', placeholder: '10 kg, rotes Band' });
    const tage = ui().wahlFeld(TAGE, u.tage || [], true);
    const ok = () => {
      if (!titel.value.trim()) return titel.focus();
      schliesse();
      app().aendern(st => KU.stuecke.speichern(st, { id: u.id, titel: titel.value, saetze: Math.max(1, Math.min(20, Math.round(Number(saetze.value)) || 1)), wdh: wdh.value.trim(), gewicht: gewicht.value.trim(), tage: tage.wert() }, app().jetzt()).state);
    };
    oeffne([ui().feld('Übung', titel), h('div', { class: 'feld-reihe' }, ui().feld('Sätze', saetze), ui().feld('Wiederholungen', wdh), ui().feld('Gewicht', gewicht)), h('div', { class: 'feld' }, h('span', {}, 'Tage'), tage.el),
      ui().knoepfe('Speichern', ok, h('button', { class: 'link', type: 'button', onclick: () => { schliesse(); app().aendern(st => KU.stuecke.loeschen(st, u.id, app().jetzt())); melde('Übung entfernt'); } }, 'Entfernen'))], 'Übung anpassen');
  }

  function fertigFenster(tag) {
    const e = T().einheit(app().state, tag) || {};
    let gefuehl = e.gefuehl === undefined ? null : e.gefuehl;
    const wahl = h('div', {});
    const zeigen = () => { wahl.innerHTML = ''; wahl.append(KU.uiSport.antwortKnoepfe(gefuehl, w => { gefuehl = gefuehl === w ? null : w; zeigen(); })); };
    zeigen();
    const notiz = h('textarea', { rows: '3', placeholder: 'Was war leicht, was schwer?' }, e.notiz || '');
    const ok = () => { schliesse(); app().aendern(st => T().fertig(st, tag, { gefuehl, notiz: notiz.value }, app().jetzt())); melde('Training notiert'); };
    oeffne([h('p', { class: 'leise' }, 'Wie geht es dir jetzt, verglichen mit vorher?'), wahl, h('div', { class: 'feld', style: { marginTop: '12px' } }, h('span', {}, 'Notiz (wenn du magst)'), notiz), ui().knoepfe('Speichern', ok)], 'Training abschließen');
  }

  function uebungZeile(u, tag, einheit) {
    const n = ((einheit || {}).saetze || {})[u.id] || 0, soll = u.saetze || 1, v = T().vorher(app().state, u.id, tag);
    const anders = v && T().satzText(v) !== T().satzText(u);
    return h('div', { class: 'uebung' + (n >= soll ? ' voll' : '') },
      h('button', { class: 'plan-titel', onclick: () => uebungFenster(u) }, u.titel, h('small', {}, T().satzText(u) + (anders ? ' · zuletzt ' + T().satzText(v) : ''))),
      h('button', { class: 'saetze-punkte', 'aria-label': u.titel + ': ' + n + ' von ' + soll + ' Sätzen, antippen für den nächsten', onclick: () => app().aendern(st => T().satz(st, tag, u, app().jetzt())) },
        Array.from({ length: soll }, (_, i) => h('i', { class: i < n ? 'an' : '' }))));
  }

  function planKarte(s, heute) {
    const tage = T().tage(s), tag = tage.includes(gewaehlt) ? gewaehlt : T().dran(s, heute), liste = T().fuerTag(s, tag), e = T().einheit(s, heute);
    if (!T().uebungen(s).length) return ui().karte('Dein Plan', h('p', { class: 'leise' }, 'Einmal aufgeschrieben, tippst du beim Training nur noch die Sätze an.'), h('button', { class: 'knopf haupt', onclick: () => neuFenster(tag) }, 'Übungen eintragen'));
    const etwas = e && Object.values(e.saetze || {}).some(n => n > 0);
    return ui().karte([tage.length ? LANG[tag] : 'Dein Plan', tage.length && tag === KU.zeit.wochentag(heute) ? h('span', { class: 'leise' }, 'heute') : null],
      tage.length > 1 ? ui().chips(TAGE.filter(([w]) => tage.includes(w)), w => w === tag, w => { gewaehlt = w; app().zeichnen(); }, 'tage-chips') : null,
      liste.map(u => uebungZeile(u, heute, e)),
      h('p', { class: 'leise klein' }, 'Ein Tipp auf die Punkte je geschafftem Satz. Der Name öffnet die Übung.'),
      h('div', { class: 'aktionen' }, h('button', { class: 'knopf' + (etwas || (e && e.fertig) ? ' haupt' : ''), onclick: () => fertigFenster(heute) }, e && e.fertig ? 'Notiz ändern' : 'Training abschließen'), h('button', { class: 'link', onclick: () => neuFenster(tag) }, '＋ Übungen')));
  }

  function verlauf(s) {
    const alle = T().einheiten(s);
    if (!alle.length) return null;
    return ui().karte('Letzte Trainings', alle.slice(0, verlaufOffen ? 40 : 4).map(x => h('div', { class: 'einheit' }, h('strong', {}, KU.zeit.wochentagName(x.tag) + ', ' + KU.zeit.datumLang(x.tag)),
      (x.werte || []).length ? h('div', { class: 'leise' }, x.werte.map(w => w.titel + ' ' + T().satzText(w)).join(' · ')) : null,
      x.gefuehl === null || x.gefuehl === undefined ? null : h('div', { class: 'leise' }, DANACH[x.gefuehl]), x.notiz ? h('div', {}, x.notiz) : null)),
      alle.length > 4 ? h('button', { class: 'link', onclick: () => { verlaufOffen = !verlaufOffen; app().zeichnen(); } }, verlaufOffen ? 'Weniger zeigen' : 'Frühere zeigen') : null);
  }

  function render(el) {
    const s = app().state, rechts = h('div', {});
    KU.uiSport.uebersicht(rechts);
    el.append(ui().kopf('Training'), ui().spalten([planKarte(s, app().heute()), verlauf(s)], [rechts]));
  }

  root.KU.uiTraining = { render };
})(typeof globalThis !== 'undefined' ? globalThis : this);
