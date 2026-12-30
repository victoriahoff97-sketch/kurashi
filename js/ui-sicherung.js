// Karte „Sicherung“ in den Einstellungen und die Tageskopie im Hintergrund (sicherung.js). Klappt etwas nicht, merkt die App nichts davon.
(function (root) {
  const KU = root.KU;
  const { h, melde, oeffne, schliesse } = KU.dom;
  const app = () => KU.app;
  const SOFORT = 4; // so viele Stände stehen gleich da, die älteren zum Aufklappen

  let lager = null;
  const ort = () => lager || (lager = KU.sicherung.ablage());

  // --- Von selbst --- eine Kopie je Tag; vorher bekommt der Abgleich etwas Zeit
  let fertigFuer = null, gewartet = 0;
  async function taeglich() {
    try {
      if (KU.ablage.festeZeit(root.location.search) || fertigFuer === app().heute()) return;
      const w = KU.wolke;
      if (w && w.eingerichtet() && (!w.geklaert() || (w.angemeldet() && !w.geladen())) && gewartet++ < 3) { setTimeout(taeglich, 10000); return; }
      const tag = app().heute(), s = app().state;
      if (!KU.sicherung.lohnt(s)) return;
      await ort().taeglich(s, tag, app().jetzt());
      fertigFuer = tag;
      gewartet = 0;
    } catch (e) { /* beim nächsten Mal wieder */ }
  }
  document.addEventListener('DOMContentLoaded', () => setTimeout(taeglich, 4000));
  document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(taeglich, 4000); });
  setInterval(taeglich, 10 * 60000);

  // --- Zurückholen ---
  const zwei = n => String(n).padStart(2, '0');
  function wann(d) {
    const t = d.getFullYear() + '-' + zwei(d.getMonth() + 1) + '-' + zwei(d.getDate()), j = app().jetzt();
    const her = KU.zeit.abstand(t, j.getFullYear() + '-' + zwei(j.getMonth() + 1) + '-' + zwei(j.getDate()));
    return (her === 0 ? 'Heute' : her === 1 ? 'Gestern' : KU.zeit.wochentagName(t).slice(0, 2) + ', ' + KU.zeit.datumLang(t)) + ', ' + d.getHours() + ':' + zwei(d.getMinutes());
  }

  // Erst den jetzigen Stand sichern, dann ersetzen. Kommt dazwischen etwas aus dem Konto, noch einmal sichern
  async function anwenden(stand, erfolg) {
    let kopf, vorher;
    try {
      do { vorher = app().state; kopf = await ort().vorher(vorher, app().heute(), app().jetzt()); } while (vorher !== app().state);
    } catch (e) { melde('Der jetzige Stand ließ sich nicht sichern. Es bleibt alles, wie es ist.'); return; }
    const alt = KU.sicherung.rein(vorher);
    app().aendern(s => KU.sicherung.zurueck(s, stand, app().jetzt()));
    melde(erfolg, ['Rückgängig', () => anwenden(alt, 'Alles wieder wie vorher.')]);
    return kopf;
  }

  function fragen(stand, titel) {
    const w = KU.wolke, saetze = KU.sicherung.saetze(KU.sicherung.unterschied(app().state, stand));
    if (!saetze.length) return melde('Dieser Stand ist genau wie jetzt.');
    oeffne([h('p', {}, 'Stand: ' + titel), h('ul', { class: 'sich-folgen' }, saetze.map(t => h('li', {}, t))),
      h('p', { class: 'leise' }, 'Der jetzige Stand wird vorher gesichert.' + (w && w.angemeldet() ? ' Das Zurückholen gilt für alle deine Geräte.' : '')),
      h('div', { class: 'reihe-knoepfe' }, h('button', { class: 'knopf', onclick: schliesse }, 'Abbrechen'),
        h('button', { class: 'knopf haupt', onclick: () => { schliesse(); anwenden(stand, 'Zurückgeholt.'); } }, 'Zurückholen'))], 'Stand zurückholen?');
  }

  // Solange das Konto noch lädt, stünde das Neueste daraus nicht in der Rückfrage
  function bereit() {
    const w = KU.wolke;
    if (!w || !w.eingerichtet() || (w.geklaert() && !w.angemeldet()) || w.geladen() || w.status() === 'fehler') return true;
    melde('Der Abgleich ist noch nicht fertig. Versuch es gleich noch einmal.');
    return false;
  }

  async function holen(k) {
    if (!bereit()) return;
    try { fragen(await ort().holen(k.id, app().state), wann(new Date(k.am))); } catch (e) { melde('Dieser Stand ließ sich nicht lesen.'); }
  }

  // --- Datei --- in der Android-App über den Speichern-Dialog der Hülle; kennt sie den nicht, gibt es keinen Knopf
  const kannSpeichern = () => !root.Huelle || typeof root.Huelle.speichernUnter === 'function';
  function alsDatei() {
    const name = 'Kurashi-Sicherung-' + app().heute() + '.json';
    try {
      const inhalt = KU.sicherung.alsDatei(app().state, app().jetzt());
      if (root.Huelle) { root.Huelle.speichernUnter(name, inhalt); return; }
      const url = URL.createObjectURL(new Blob([inhalt], { type: 'application/json' })), a = h('a', { href: url, download: name });
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (e) { melde('Speichern hat nicht geklappt.'); }
  }
  function ausDatei() {
    const wahl = h('input', { type: 'file', accept: '.json,application/json', hidden: true, 'aria-label': 'Sicherung auswählen' });
    wahl.addEventListener('change', async () => {
      const datei = wahl.files && wahl.files[0];
      wahl.value = '';
      if (!datei) return;
      let d;
      try { d = KU.sicherung.ausDatei(await datei.text()); } catch (e) { melde(e.message); return; }
      fragen(d.stand, isNaN(d.am) ? 'aus der Datei' : wann(d.am));
    });
    return [wahl, h('button', { class: 'knopf', onclick: () => { if (bereit()) wahl.click(); } }, 'Aus Datei zurückholen')];
  }

  // --- Karte ---
  let gezeigt = null, altesAuf = false; // zuletzt gelesene Liste: beim Neuzeichnen springt nichts
  function zeile(k) {
    const t = wann(new Date(k.am));
    return h('div', { class: 'sich-zeile' }, h('div', {}, h('div', {}, t), h('div', { class: 'leise' }, (k.art === 'vor' ? 'Vor dem Zurückholen · ' : '') + (k.eintraege === 1 ? '1 Eintrag' : k.eintraege + ' Einträge'))),
      h('button', { class: 'knopf klein', 'aria-label': 'Zurückholen: ' + t, onclick: () => holen(k) }, 'Zurückholen'));
  }
  function fuellen(el) {
    if (!gezeigt) return;
    const alt = gezeigt.slice(SOFORT);
    el.replaceChildren(...(gezeigt.length ? gezeigt.slice(0, SOFORT).map(zeile) : [h('p', { class: 'leise' }, 'Der erste Stand kommt gleich von selbst.')]),
      ...(alt.length ? [h('details', { class: 'sich-alt', open: altesAuf, ontoggle: ev => { altesAuf = ev.target.open; } }, h('summary', {}, 'Ältere Stände'), alt.map(zeile))] : []));
  }

  function karte() {
    const liste = h('div', { class: 'sich-liste' });
    fuellen(liste);
    lesen().then(l => { gezeigt = l; fuellen(liste); }).catch(() => { liste.replaceChildren(h('p', { class: 'leise' }, 'Auf diesem Gerät klappt das gerade nicht.' + (kannSpeichern() ? ' Speichere ab und zu eine Datei.' : ''))); });
    return h('div', { class: 'karte sich-karte' }, h('h3', {}, 'Sicherung'),
      h('p', {}, 'Kurashi hebt jeden Tag einen Stand auf diesem Gerät auf. Du musst nichts tun.'),
      liste, h('div', { class: 'sich-knoepfe' }, kannSpeichern() ? h('button', { class: 'knopf', onclick: alsDatei }, 'Als Datei speichern') : null, ausDatei()));
  }
  const lesen = async () => ort().liste();

  root.KU.uiSicherung = { karte };
})(typeof globalThis !== 'undefined' ? globalThis : this);
