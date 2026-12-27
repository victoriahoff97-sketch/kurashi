// Neue Fassung: die App sieht beim Zurückkommen selbst nach. Ist sie gerade erst geöffnet, lädt sie gleich neu,
// sonst steht oben ein Hinweis, damit mitten im Tippen nichts verschwindet.
(function (root) {
  const KU = root.KU;
  const ABSTAND = 5 * 60000, FRISCH = 12000;
  let gesehen = Date.now(), geprueft = 0, anmeldung = null, wartet = false;

  const laden = () => { if (root.Huelle && root.Huelle.neueFassungLaden) root.Huelle.neueFassungLaden(); else location.reload(); };
  const beschaeftigt = () => !!document.querySelector('.fenster-hg') || KU.uiAtem.offen() || /^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || '');

  function da() {
    if (wartet) return;
    wartet = true;
    if (!beschaeftigt() && Date.now() - gesehen < FRISCH) return laden();
    document.body.append(KU.dom.h('button', { id: 'neue-fassung', onclick: laden }, 'Kurashi hat sich erneuert. ', KU.dom.h('b', {}, 'Laden')));
  }
  function nachsehen(gleich) {
    if (!anmeldung || (!gleich && Date.now() - geprueft < ABSTAND)) return Promise.resolve();
    geprueft = Date.now();
    return anmeldung.update().catch(() => {});
  }

  // Knopf in den Einstellungen
  function selbst() {
    KU.dom.melde('Ich sehe nach …');
    if (root.Huelle && root.Huelle.nachNeuerFassungSehen) return root.Huelle.nachNeuerFassungSehen();
    nachsehen(true).then(() => setTimeout(() => { if (!wartet) KU.dom.melde(anmeldung && anmeldung.installing ? 'Die neue Fassung wird geladen.' : 'Du hast die neueste Fassung.'); }, 1500));
  }
  const geht = () => !!(anmeldung || (root.Huelle && root.Huelle.nachNeuerFassungSehen));

  function start() {
    root.KU_neueFassung = da;
    root.KU_neuesteFassung = () => KU.dom.melde('Du hast die neueste Fassung.');
    document.addEventListener('visibilitychange', () => { if (!document.hidden) { gesehen = Date.now(); nachsehen(); } });
    if (!('serviceWorker' in navigator) || location.protocol !== 'https:' || root.Huelle) return;
    const vorher = !!navigator.serviceWorker.controller; // beim allerersten Mal ist nichts neu
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (vorher) da(); });
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => { anmeldung = r; geprueft = Date.now(); }).catch(() => {});
  }

  root.KU.fassung = { start, da, selbst, geht };
})(typeof globalThis !== 'undefined' ? globalThis : this);
