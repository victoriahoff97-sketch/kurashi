// Schritte und Läufe verbinden (Einstellungen, nur in der Android-App) und beim Öffnen oder Zurückkommen still nachsehen.
// Gelesen wird erst nach „Verbinden“. Was gelesen wurde, liegt nur auf diesem Gerät: nie im Zustand, nie im Abgleich.
(function (root) {
  const KU = root.KU;
  const { h, melde } = KU.dom;
  const G = KU.gesundheit;
  const AN = 'kurashi-gesundheit', STAND = 'kurashi-gesundheit-stand';

  const lies = k => { try { return KU.ablage.ort().getItem(k) || ''; } catch (e) { return ''; } };
  const setze = (k, text) => { try { KU.ablage.ort().setItem(k, text); return true; } catch (e) { return false; } };
  const verbunden = () => lies(AN) === 'an';
  // {am, tag, heute, gestern, laeufe} wie aus gesundheit.js
  const stand = () => { try { return JSON.parse(lies(STAND)) || null; } catch (e) { return null; } };

  // Ältere Hüllen und der Browser kennen das nicht: null
  function rechte() {
    if (!root.Huelle || typeof root.Huelle.gesundheitRechte !== 'function') return null;
    try { return String(root.Huelle.gesundheitRechte()); } catch (e) { return 'geht-nicht'; }
  }
  const darf = was => (rechte() || '').split(',').includes(was);
  const darfLesen = () => darf('schritte') || darf('laeufe');

  // --- Holen: die Antwort kommt als Aufruf ---
  let nr = 0, wartet = null;
  root.KU_gesundheit = (n, daten) => { if (wartet && wartet.nr === n) { const w = wartet; wartet = null; clearTimeout(w.uhr); w.fertig(daten); } };
  const hole = z => new Promise(fertig => {
    const n = ++nr;
    wartet = { nr: n, fertig, uhr: setTimeout(() => root.KU_gesundheit(n, null), 60000) };
    try { root.Huelle.gesundheitHolen(n, z.abGestern, z.abHeute, z.abLaeufe); } catch (e) { root.KU_gesundheit(n, null); }
  });

  // Erst abhaken, wenn da ist, was andere Geräte wissen: sonst käme ein dort zurückgenommener Haken wieder
  function bereit() {
    const w = KU.wolke;
    return !w || !w.eingerichtet() || w.status() === 'fehler' || (w.geklaert() && (!w.angemeldet() || w.geladen()));
  }
  // Wer gerade etwas in ein Feld der Seite tippt, soll es nicht verlieren
  function zeichnen() {
    const f = document.activeElement;
    if (!(f && /^(INPUT|TEXTAREA|SELECT)$/.test(f.tagName) && f.closest('#ansicht'))) KU.app.zeichnen();
  }

  let laeuft = false, wecker = null, versuche = 0, naechstens = 0, fehlt = false; // fehlt: das letzte Lesen hat nicht geklappt
  const spaeter = ms => { clearTimeout(wecker); wecker = setTimeout(nachsehen, ms); };
  async function nachsehen() {
    clearTimeout(wecker); wecker = null;
    if (!verbunden() || laeuft || !darfLesen()) return;
    // Gleich nach der Frage des Handys gilt die Seite kurz noch als verdeckt
    if (document.hidden) { if (versuche++ < 30) spaeter(2000); return; }
    const rest = naechstens - Date.now();
    if (rest > 0 && rest <= G.ABSTAND) return spaeter(rest + 500);
    if (!bereit()) { if (versuche++ < 30) spaeter(2000); return; }
    laeuft = true;
    const vorher = KU.app.state;
    naechstens = Date.now() + G.ABSTAND;
    try {
      const z = G.zeiten(KU.app.jetzt()), antwort = await hole(z);
      if (!verbunden() || KU.app.heute() !== z.heute) { naechstens = 0; return; } // inzwischen getrennt, oder ein neuer Tag
      const neu = G.lesen(antwort, z, KU.app.jetzt(), stand());
      fehlt = !neu;
      if (!neu) { naechstens = Date.now() + 60000; return; }
      setze(STAND, JSON.stringify(neu));
      const r = G.anwenden(KU.app.state, neu, KU.app.jetzt());
      if (r.state !== KU.app.state) { KU.app.still(() => r.state); melde('✓ ' + r.titel.join(', ')); }
    } finally {
      laeuft = false;
      if (KU.app.state !== vorher || /^#\/?eintraege/.test(location.hash)) zeichnen();
      if (verbunden()) spaeter(Math.max(1000, naechstens - Date.now()));
    }
  }

  // --- Einstellungen ---
  let fragt = false;
  function verbinden() {
    if (darf('schritte') && darf('laeufe') && darf('strecke')) return gefragt();
    fragt = true;
    try { root.Huelle.gesundheitFragen(); } catch (e) { fragt = false; melde('Das hat nicht geklappt. Versuch es noch einmal.'); }
  }
  // Nach der Frage des Handys. Wer zweimal abgelehnt hat, wird von Android nicht mehr gefragt: dann hilft nur Health Connect selbst
  let abgelehnt = false;
  function gefragt() {
    fragt = false;
    abgelehnt = !darfLesen();
    if (!abgelehnt) {
      const neu = !verbunden();
      if (!setze(AN, 'an')) return melde('Speichern auf dem Gerät klappt gerade nicht.');
      if (neu) melde('Schritte und Läufe sind verbunden.');
      naechstens = 0; versuche = 0;
      spaeter(300);
    }
    KU.app.zeichnen();
  }
  root.KU_gesundheitGefragt = () => { if (fragt) gefragt(); };

  function trennen() {
    if (!setze(AN, '')) return melde('Das Trennen hat nicht geklappt. Versuch es noch einmal.');
    clearTimeout(wecker);
    setze(STAND, '');
    fehlt = false; naechstens = 0;
    KU.app.zeichnen();
    melde('Schritte und Läufe sind getrennt.');
  }
  const oeffnen = () => { try { root.Huelle.gesundheitOeffnen(); } catch (e) { /* dann von Hand über die Einstellungen */ } };

  const HERKUNFT = 'Die Daten kommen aus Health Connect auf deinem Handy. Huawei braucht dafür eine Zwischen-App wie Health Sync.';
  const tausend = n => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, '.');
  const zwei = n => String(n).padStart(2, '0');
  const link = (text, tun) => h('button', { class: 'link', onclick: tun }, text);

  function inhalt(r) {
    if (r === 'geht-nicht') return h('p', { class: 'leise' }, 'Das geht auf diesem Handy nicht. Es braucht Android 14 oder neuer.');
    if (!verbunden()) return [h('p', { class: 'leise' }, 'Ab 10.000 Schritten kommt der Haken dann von selbst, nach einem Lauf auch der fürs Laufen, mit Kilometern. ' + HERKUNFT),
      abgelehnt ? h('p', { class: 'leise' }, 'Kurashi darf noch nichts lesen. Fragt dein Handy nicht mehr nach, erlaube es ', link('in Health Connect', oeffnen), ' und tippe dann noch einmal auf Verbinden.') : null,
      h('div', { class: 'reihe-knoepfe' }, h('button', { class: 'knopf haupt', onclick: verbinden }, 'Verbinden'))];
    if (!darfLesen()) return [h('p', {}, 'Kurashi darf gerade nichts lesen.'), h('p', { class: 'leise' }, link('In Health Connect erlauben', oeffnen), ' · ', link('Trennen', trennen))];
    const s = stand(), heute = KU.app.heute(), am = s && new Date(s.am), lauf = s && s.laeufe[s.laeufe.length - 1];
    const fehlend = [['schritte', 'Schritte'], ['laeufe', 'Läufe'], ['strecke', 'Kilometer']].filter(([k]) => !darf(k)).map(x => x[1]);
    return [h('p', {}, !s || s.tag !== heute ? (fehlt ? 'Das Lesen klappt gerade nicht.' : 'Ich sehe nach …') : s.heute === null ? 'Heute noch keine Schritte' : 'Heute ' + tausend(s.heute) + (s.heute === 1 ? ' Schritt' : ' Schritte')),
      lauf ? h('p', {}, 'Letzter Lauf: ' + KU.zeit.wochentagName(lauf.tag) + (lauf.km ? ', ' + String(Math.round(lauf.km * 10) / 10).replace('.', ',') + ' km' : '')) : null,
      fehlend.length ? h('p', { class: 'leise' }, 'Noch nicht erlaubt: ' + fehlend.join(', ') + '. ', link('In Health Connect ändern', oeffnen)) : null,
      h('p', { class: 'leise' }, s && s.tag === heute ? 'Stand ' + zwei(am.getHours()) + ':' + zwei(am.getMinutes()) + ' Uhr. ' : '', HERKUNFT + ' ', link('Trennen', trennen))];
  }

  function karte() {
    const r = rechte();
    return r === null ? null : h('div', { class: 'karte wk-karte' }, h('h3', {}, 'Schritte und Läufe'), inhalt(r));
  }

  const zurueck = () => { if (!document.hidden) { versuche = 0; nachsehen(); } };
  if (rechte() !== null) document.addEventListener('DOMContentLoaded', () => {
    document.addEventListener('visibilitychange', zurueck);
    root.addEventListener('focus', zurueck);
    setTimeout(nachsehen, 0);
  });

  root.KU.uiGesundheit = { karte, nachsehen };
})(typeof globalThis !== 'undefined' ? globalThis : this);
