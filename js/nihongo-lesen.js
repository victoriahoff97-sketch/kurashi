// Schaut beim Öffnen und Zurückkommen in Nihongo Techō nach, was heute gelernt wurde (nihongo.js hakt ab).
// Geht nur im selben Browser unter derselben Webadresse. In der Android-Hülle bleibt es still, dort kommt der Haken über den Abgleich.
// Es wird nur gelesen: keine Datenbank anlegen, keine Fassung ändern, nie im Weg stehen, wenn Nihongo Techō seine erneuert.
(function (root) {
  const KU = root.KU;
  const NAME = 'nihongo-techo';
  const NACHLAUF = 2500; // so lange bekommt der Abgleich Zeit, einen anderswo zurückgenommenen Haken zu bringen
  const VERSUCHE = 30;
  let laeuft = false;

  const warte = ms => new Promise(ok => setTimeout(ok, ms));

  // → die Einstellungen von Nihongo Techō oder null
  async function lesen() {
    const idb = root.indexedDB;
    if (!idb || typeof idb.databases !== 'function') return null;
    if (!(await idb.databases()).some(d => d.name === NAME)) return null;
    return new Promise(ok => {
      const auf = idb.open(NAME); // ohne Fassung: nimmt die vorhandene
      auf.onupgradeneeded = () => auf.transaction.abort(); // eben erst verschwunden: nichts Leeres hinterlassen
      auf.onerror = ev => { ev.preventDefault(); ok(null); };
      auf.onsuccess = () => {
        const db = auf.result;
        const fertig = wert => { db.close(); ok(wert); };
        db.onversionchange = () => fertig(null);
        try {
          const abfrage = db.transaction('meta', 'readonly').objectStore('meta').get('settings');
          abfrage.onsuccess = () => fertig((abfrage.result || {}).value || null);
          abfrage.onerror = ev => { ev.preventDefault(); fertig(null); };
        } catch (e) { fertig(null); } // anders aufgebaut als gedacht
      };
    });
  }

  // Erst wenn der Stand aus dem Konto da ist, steht fest, was heute schon abgehakt oder zurückgenommen wurde
  function abgeglichen() {
    const w = KU.wolke;
    if (!w || !w.eingerichtet() || w.status() === 'fehler') return true;
    return w.geklaert() && (!w.angemeldet() || w.geladen());
  }

  async function nachsehen() {
    if (laeuft || document.hidden || KU.ablage.istAndroid()) return;
    laeuft = true;
    try {
      const einst = await lesen();
      const offen = () => KU.nihongo.offene(KU.app.state, einst, KU.app.heute()).length > 0;
      if (!einst || !offen()) return;
      for (let i = 0; !abgeglichen(); i++) { if (i >= VERSUCHE) return; await warte(1000); }
      if (KU.wolke && KU.wolke.angemeldet()) await warte(NACHLAUF);
      if (!offen()) return;
      const { state, titel } = KU.nihongo.abhaken(KU.app.state, einst, KU.app.jetzt());
      // Wer gerade tippt, behält sein Feld: dann erscheint der Haken beim nächsten Zeichnen
      const tippt = /^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || '');
      KU.app[tippt ? 'still' : 'aendern'](() => state);
      KU.dom.melde('✓ ' + titel.join(', ') + ' · aus Nihongo Techō');
    } catch (e) { /* dann eben von Hand */ } finally { laeuft = false; }
  }

  KU.nihongoLesen = { lesen, nachsehen };
  if (!root.document) return; // in den Tests ohne Browser
  // Nach app.js geladen, also läuft das hier nach dessen Start
  document.addEventListener('DOMContentLoaded', nachsehen);
  document.addEventListener('visibilitychange', nachsehen);
  root.addEventListener('focus', nachsehen); // beide Apps nebeneinander auf dem Bildschirm
})(typeof globalThis !== 'undefined' ? globalThis : this);
