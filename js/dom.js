// Kleine Helfer für die Oberfläche: Elemente bauen, Fenster öffnen/schließen, kurze Meldungen.
(function (root) {
  // h('div', {class: 'x', onclick: fn}, 'Text', kind, [kinder]) – null/false-Kinder werden übersprungen
  function h(tag, attrs, ...kinder) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (k === 'html') el.innerHTML = v;
      else if (k === 'style' && typeof v === 'object') { for (const [p, w] of Object.entries(v)) { if (p.startsWith('--')) el.style.setProperty(p, w); else el.style[p] = w; } }
      else el.setAttribute(k, v === true ? '' : v);
    }
    const anhaengen = k => {
      if (k == null || k === false) return;
      if (Array.isArray(k)) k.forEach(anhaengen);
      else el.appendChild(k instanceof Node ? k : document.createTextNode(String(k)));
    };
    kinder.forEach(anhaengen);
    return el;
  }

  // Farbe eines Bereichs als Stil für Karten: helle Fläche, kräftige Schrift
  const farbStil = farbe => ({ background: 'var(--' + farbe + '-soft)', color: 'var(--' + farbe + ')' });

  let fenster = null, getippt = false;
  // Neben das Fenster getippt: ist schon etwas eingetragen, bleibt es offen. Fenster, die sofort wirken (data-sofort), gehen immer zu
  function daneben() {
    if (getippt && !fenster.querySelector('[data-sofort]')) return melde('Noch nicht gespeichert. Schließen geht mit dem ✕.');
    schliesse();
  }
  function oeffne(inhalt, titel) {
    schliesse();
    fenster = h('div', { class: 'fenster-hg', onclick: e => { if (e.target === fenster) daneben(); }, oninput: () => { getippt = true; } },
      h('div', { class: 'fenster', role: 'dialog', 'aria-modal': 'true', 'aria-label': titel || '' },
        h('div', { class: 'fenster-kopf' }, titel ? h('h2', {}, titel) : h('span'), h('button', { type: 'button', class: 'fenster-zu', 'aria-label': 'Schließen', onclick: schliesse }, '✕')), inhalt));
    getippt = false;
    document.body.appendChild(fenster);
    const feld = fenster.querySelector('input, textarea, select');
    if (feld && !fenster.querySelector('[data-ruhig]')) setTimeout(() => feld.focus(), 30);
    return fenster;
  }
  function schliesse() { if (fenster) { fenster.remove(); fenster = null; } }

  if (typeof document !== 'undefined') document.addEventListener('keydown', e => { if (e.key === 'Escape' && fenster) daneben(); });

  let meldungZeit = null;
  // knopf: [Aufschrift, was er tut], etwa „Rückgängig“; dann bleibt die Meldung länger stehen
  function melde(text, knopf) {
    let el = document.getElementById('meldung');
    if (!el) { el = h('div', { id: 'meldung', role: 'status' }); document.body.appendChild(el); }
    el.replaceChildren(text, ...(knopf ? [h('button', { onclick: () => { el.classList.remove('sichtbar'); knopf[1](); } }, knopf[0])] : []));
    el.classList.add('sichtbar');
    clearTimeout(meldungZeit);
    meldungZeit = setTimeout(() => el.classList.remove('sichtbar'), knopf ? 6000 : 2600);
  }

  // Feld für eine Uhrzeit. Am PC und Surface ein einziges Textfeld: das eingebaute besteht aus Stunde und Minute,
  // und beim Sprung dazwischen schließt Windows die Bildschirmtastatur. Am Handy und iPad bleibt die Uhr des Geräts.
  // Angenommen wird nur, was noch eine Uhrzeit werden kann; verlassen steht dort immer 'HH:MM' oder nichts.
  function uhrFeld(wert, attrs) {
    if (/Android|iPhone|iPad/i.test(navigator.userAgent)) return h('input', Object.assign({ type: 'time', value: wert || '' }, attrs));
    const aus = root.KU.zeit.uhrzeitAus;
    let vorher = wert || '';
    const el = h('input', Object.assign({ type: 'text', inputmode: 'numeric', autocomplete: 'off', placeholder: 'z. B. 1830', value: vorher }, attrs));
    el.addEventListener('input', () => {
      const t = el.value.trim();
      if (aus(t) === null) el.value = vorher;
      else if (/^(\d{4}|\d{1,2}[:.]\d{2})$/.test(t)) el.value = aus(t);
      vorher = el.value;
    });
    el.addEventListener('focus', () => el.select());
    el.addEventListener('blur', () => { el.value = vorher = aus(el.value) || ''; });
    return el;
  }

  // Liegt die Bildschirmtastatur über der Seite, rückt das Fenster darüber und das Feld in die Mitte
  const sicht = root.visualViewport;
  if (sicht) sicht.addEventListener('resize', () => {
    const hoch = sicht.scale > 1.05 ? 0 : Math.max(0, Math.round(root.innerHeight - sicht.height));
    document.documentElement.style.setProperty('--tastatur', (hoch > 80 ? hoch : 0) + 'px');
    const a = document.activeElement;
    if (hoch > 80 && fenster && fenster.contains(a) && a.matches('input, textarea')) a.scrollIntoView({ block: 'center' });
  });

  // Fragt eine Zahl ab (z. B. „Wie viele km?“); fertig(zahl) nur bei gültiger Eingabe
  function frageZahl(frage, fertig) {
    const feld = h('input', { type: 'number', inputmode: 'decimal', min: '0', step: 'any' });
    const fehler = h('div', { class: 'fehler' });
    const ok = () => {
      const n = Number(String(feld.value).replace(',', '.'));
      if (!feld.value || !(n >= 0)) { fehler.textContent = 'Bitte eine Zahl eingeben.'; return; }
      schliesse(); fertig(n);
    };
    feld.addEventListener('keydown', e => { if (e.key === 'Enter') ok(); });
    oeffne([feld, fehler, h('div', { class: 'reihe-knoepfe' },
      h('button', { class: 'knopf', onclick: schliesse }, 'Abbrechen'),
      h('button', { class: 'knopf haupt', onclick: ok }, 'Fertig'))], frage);
  }

  const MIKRO = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" style="fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>';
  const api = { MIKRO, h, farbStil, oeffne, schliesse, melde, uhrFeld, frageZahl };
  root.KU = root.KU || {};
  root.KU.dom = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
