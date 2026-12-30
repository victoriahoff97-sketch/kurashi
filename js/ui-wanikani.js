// WaniKani verbinden (Einstellungen) und beim Öffnen oder Zurückkommen still nachsehen, höchstens alle zehn Minuten.
// Der Zugangsschlüssel liegt nur auf diesem Gerät: nie im Zustand, nie im Abgleich, und er geht nur an API.
(function (root) {
  const KU = root.KU;
  const { h, melde } = KU.dom;
  const API = 'https://api.wanikani.com/v2/';
  const SCHLUESSEL = 'kurashi-wanikani', STAND = 'kurashi-wanikani-stand';
  const W = KU.wanikani;

  const lies = k => { try { return KU.ablage.ort().getItem(k) || ''; } catch (e) { return ''; } };
  // Die Android-Hülle kennt kein removeItem: dort wird der Eintrag geleert
  const setze = (k, text) => { const o = KU.ablage.ort(); if (!text && !root.Huelle) o.removeItem(k); else o.setItem(k, text); };
  const merke = (k, text) => { try { setze(k, text); } catch (e) { /* dann ohne Gedächtnis */ } };
  const schluessel = () => lies(SCHLUESSEL);
  // {am, level, pause, stunden} dazu naechstens (vorher nicht wieder fragen) und abgelehnt (Schlüssel gilt nicht mehr)
  const stand = () => { try { return JSON.parse(lies(STAND)) || {}; } catch (e) { return {}; } };
  const standDazu = f => merke(STAND, JSON.stringify(Object.assign(stand(), f)));

  const fehler = art => Object.assign(new Error('WaniKani: ' + art), { art });
  async function hole(pfad, token) {
    const stopp = new AbortController(), uhr = setTimeout(() => stopp.abort(), 20000);
    try {
      const r = await root.fetch(API + pfad, { headers: { Authorization: 'Bearer ' + token, 'Wanikani-Revision': '20170710' },
        cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error', signal: stopp.signal });
      if (r.status === 401) throw fehler('abgelehnt');
      if (!r.ok) throw fehler('besetzt');
      return await r.json();
    } catch (e) {
      throw e.art ? e : fehler('offline');
    } finally { clearTimeout(uhr); }
  }

  async function grundlage(token) {
    const s = W.lesen(await hole('user', token), await hole('summary', token), KU.app.jetzt());
    if (!s) throw fehler('besetzt');
    return s;
  }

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

  async function uebernehmen(neu, token) {
    const tag = KU.app.heute();
    let fertig = false, klein = false;
    if (W.hakenFehlt(KU.app.state, tag)) {
      const anzahl = W.gemacht(await hole('review_statistics?updated_after=' + encodeURIComponent(W.tagesbeginn(tag).toISOString()), token), tag);
      fertig = W.geschafft(neu, anzahl, KU.app.jetzt());
      klein = !fertig && W.reichtKlein(KU.app.state, anzahl, tag);
    }
    if (schluessel() !== token || KU.app.heute() !== tag) return; // inzwischen getrennt, oder ein neuer Tag
    const r = W.anwenden(KU.app.state, { level: neu.level, fertig, klein }, tag, KU.app.jetzt());
    if (r.state === KU.app.state) return;
    KU.app.still(() => r.state);
    melde(r.schritte.length ? 'WaniKani: ' + r.schritte[r.schritte.length - 1] : klein ? 'WaniKani: Ein bisschen zählt auch.' : 'WaniKani ist für heute geschafft.');
  }

  const bild = s => [s.level, W.offen(s, KU.app.jetzt()), s.abgelehnt].join(); // was davon zu sehen ist
  let laeuft = false, wecker = null, versuche = 0;
  const spaeter = ms => { clearTimeout(wecker); wecker = setTimeout(nachsehen, ms); };
  async function nachsehen() {
    clearTimeout(wecker); wecker = null;
    const token = schluessel(), alt = stand();
    if (!token || alt.abgelehnt || laeuft || document.hidden) return;
    // Zu früh: solange die App offen bleibt, wird es nachgeholt
    const rest = (alt.naechstens || 0) - Date.now();
    if (rest > 0 && rest <= W.ABSTAND) return spaeter(rest + 500);
    if (!bereit()) { if (versuche++ < 30) spaeter(2000); return; }
    laeuft = true;
    const vorher = KU.app.state;
    standDazu({ naechstens: Date.now() + W.ABSTAND });
    try {
      const neu = await grundlage(token);
      if (schluessel() !== token) return;
      standDazu(neu);
      await uebernehmen(neu, token);
    } catch (e) {
      // Still: ohne Netz oder bei zu vielen Anfragen beim nächsten Mal wieder, ein ungültiger Schlüssel steht in den Einstellungen
      if (schluessel() !== token) return;
      if (e.art === 'abgelehnt') standDazu({ abgelehnt: true });
      if (e.art === 'offline') standDazu({ naechstens: Date.now() + 60000 });
    } finally { laeuft = false; }
    if (KU.app.state !== vorher || bild(stand()) !== bild(alt)) zeichnen();
  }

  // --- Einstellungen ---
  const TEXT = { abgelehnt: 'WaniKani kennt diesen Schlüssel nicht. Kopiere ihn noch einmal.', offline: 'Keine Verbindung. Versuch es gleich noch einmal.', besetzt: 'WaniKani antwortet gerade nicht. Versuch es später noch einmal.' };

  function trennen() {
    clearTimeout(wecker);
    try { setze(SCHLUESSEL, ''); } catch (e) { return melde('Das Trennen hat nicht geklappt. Versuch es noch einmal.'); }
    merke(STAND, '');
    KU.app.zeichnen();
    melde('WaniKani ist getrennt.');
  }

  function verbindenTeil(abgelehnt) {
    // Kein Passwortfeld: sonst bietet der Browser an, den Schlüssel in sein Konto zu speichern
    const f = h('input', { type: 'text', class: 'wk-schluessel', placeholder: 'Zugangsschlüssel', 'aria-label': 'Zugangsschlüssel von WaniKani', autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', 'data-lpignore': 'true' });
    const meldung = h('div', { class: 'fehler', 'aria-live': 'polite' }, abgelehnt ? 'Der bisherige Schlüssel gilt nicht mehr. Trag einen neuen ein.' : null);
    const knopf = h('button', { class: 'knopf haupt' }, 'Verbinden');
    const los = async () => {
      const token = f.value.trim();
      if (knopf.disabled) return;
      if (!W.schluesselOk(token)) { meldung.textContent = token ? 'Das sieht nicht nach einem Schlüssel aus. Kopiere ihn ganz.' : 'Trag zuerst den Schlüssel ein.'; return f.focus(); }
      knopf.disabled = true; meldung.textContent = '';
      try {
        const neu = await grundlage(token);
        try { setze(SCHLUESSEL, token); } catch (e) { meldung.textContent = 'Speichern auf dem Gerät klappt gerade nicht.'; return; }
        // Gleich danach das Übernehmen, mit denselben Regeln wie immer
        merke(STAND, JSON.stringify(Object.assign({ naechstens: 0 }, neu)));
        f.value = '';
        melde('WaniKani ist verbunden.');
        KU.app.zeichnen();
        versuche = 0;
        nachsehen();
      } catch (e) { meldung.textContent = TEXT[e.art] || TEXT.besetzt; } finally { knopf.disabled = false; }
    };
    knopf.addEventListener('click', los);
    f.addEventListener('keydown', e => { if (e.key === 'Enter') los(); });
    return [h('p', { class: 'leise' }, 'Dein Level und deine Reviews kommen dann von selbst. Den Schlüssel legst du bei WaniKani unter ',
      h('a', { href: 'https://www.wanikani.com/settings/personal_access_tokens', target: '_blank', rel: 'noopener' }, 'Settings › API Tokens'), ' an, ohne ein Häkchen zu setzen. Er bleibt nur auf diesem Gerät.'),
    f, meldung, h('div', { class: 'reihe-knoepfe' }, abgelehnt ? h('button', { class: 'link', onclick: trennen }, 'Trennen') : null, knopf)];
  }

  function karte() {
    const s = stand(), verbunden = schluessel() && !s.abgelehnt;
    if (!verbunden) return h('div', { class: 'karte wk-karte' }, h('h3', {}, 'WaniKani'), verbindenTeil(!!s.abgelehnt));
    const n = W.offen(s, KU.app.jetzt()), am = s.am && new Date(s.am), zwei = x => String(x).padStart(2, '0');
    return h('div', { class: 'karte wk-karte' }, h('h3', {}, 'WaniKani'),
      h('p', {}, s.level ? 'Level ' + s.level : 'Verbunden', n === null ? '' : n ? ' · ' + zahl(n) : ' · keine Reviews offen'),
      h('p', { class: 'leise' }, am ? 'Stand ' + zwei(am.getHours()) + ':' + zwei(am.getMinutes()) + ' Uhr. ' : '', W.gewohnheit(KU.app.state) ? null : 'Nenne eine Gewohnheit „WaniKani“, dann steht die Zahl auch auf Heute. ',
        h('button', { class: 'link', onclick: trennen }, 'Trennen')));
  }

  const zahl = n => n + (n === 1 ? ' Review' : ' Reviews');

  // Klein neben dem Namen auf Heute, nur bei der einen Gewohnheit und nur, wenn etwas wartet
  function marke(e) {
    if (!schluessel()) return null;
    const g = W.gewohnheit(KU.app.state), n = g && g.id === e.id ? W.offen(stand(), KU.app.jetzt()) : 0;
    return n ? h('span', { class: 'wk-marke' }, zahl(n)) : null;
  }

  // Zurück in der App, auch nur vom Fenster daneben
  const zurueck = () => { if (!document.hidden) { versuche = 0; nachsehen(); } };
  document.addEventListener('DOMContentLoaded', () => {
    document.addEventListener('visibilitychange', zurueck);
    root.addEventListener('focus', zurueck);
    root.addEventListener('online', zurueck);
    setTimeout(nachsehen, 0);
  });

  root.KU.uiWanikani = { karte, marke, nachsehen };
})(typeof globalThis !== 'undefined' ? globalThis : this);
