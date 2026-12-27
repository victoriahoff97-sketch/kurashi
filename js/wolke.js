// Abgleich über Firebase: anmelden (E-Mail + Passwort), alle Datensätze unter nutzer/{uid}/… laden und beobachten,
// Änderungen gebündelt hochladen. Die einzige Datei, die Firebase kennt. Ohne KU.WOLKE_CONFIG bleibt alles lokal.
(function (root) {
  const KU = root.KU;
  const SDK = ['firebase-app-compat.js', 'firebase-auth-compat.js', 'firebase-firestore-compat.js'].map(f => 'vendor/firebase/' + f);
  const RUHE_MS = 1000;

  let auth = null;
  let db = null;
  let nutzer = null;
  let zustand = 'aus';
  let onFern = () => {};
  let abos = [];
  let bekannt = new Map(); // 'sammlung/id' → geaendert, wie es in der Wolke liegt
  let fernDaten = new Map(); // 'sammlung/id' → Datensatz aus der Wolke
  let geladen = new Set();
  let gesperrt = new Set(); // Sammlungen, die das Konto (noch) nicht annimmt: der übrige Abgleich läuft weiter
  let timer = null;
  let geklaert = false; // weiß die App schon, ob jemand angemeldet ist?
  let bereit = null;

  const schl = d => d.sammlung + '/' + d.id;
  const ladeSkript = src => new Promise((ok, nein) => {
    const s = document.createElement('script');
    s.src = src; s.onload = ok; s.onerror = () => nein(new Error(src));
    document.head.appendChild(s);
  });

  function setze(z) {
    if (z === zustand) return;
    zustand = z;
    if (KU.app && KU.app.zeichnen) KU.app.zeichnen();
  }

  function laden() {
    if (!bereit) {
      bereit = (async () => {
        if (!root.firebase) for (const s of SDK) await ladeSkript(s);
        const fb = root.firebase;
        if (!fb.apps.length) fb.initializeApp(KU.WOLKE_CONFIG);
        auth = fb.auth();
        db = fb.firestore();
        try { await db.enablePersistence({ synchronizeTabs: true }); } catch (e) { /* nur ohne Offline-Speicher */ }
      })();
    }
    return bereit;
  }

  const sammlung = name => db.collection('nutzer').doc(nutzer.uid).collection(name);

  function abmeldenIntern() {
    abos.forEach(f => f());
    abos = []; bekannt = new Map(); fernDaten = new Map(); geladen = new Set(); gesperrt = new Set();
  }

  function zusammen() {
    const fern = KU.abgleich.ausDatensaetzen([...fernDaten.values()]);
    let neu = KU.abgleich.zusammenfuehren(KU.app.state, fern);
    // Neues Gerät: die Reihe von heute entstand hier, bevor die Einträge da waren
    const heute = KU.app.heute();
    if (!KU.app.state.einstellungen.bereiche.length && neu.einstellungen.bereiche.length && !(fern.tage[heute] || {}).festgelegt) neu = KU.reihe.neuBauen(neu, heute, KU.app.jetzt());
    if (JSON.stringify(neu) !== JSON.stringify(KU.app.state)) onFern(neu);
    hochladen();
  }

  function beobachten() {
    const daIst = name => {
      geladen.add(name);
      if (geladen.size === KU.abgleich.SAMMLUNGEN.length) { setze(navigator.onLine ? 'verbunden' : 'offline'); zusammen(); }
    };
    for (const name of KU.abgleich.SAMMLUNGEN) {
      abos.push(sammlung(name).onSnapshot({ includeMetadataChanges: false }, snap => {
        snap.docChanges().forEach(ch => {
          const d = { sammlung: name, id: ch.doc.id };
          if (ch.type === 'removed') { fernDaten.delete(schl(d)); bekannt.delete(schl(d)); return; }
          const daten = ch.doc.data();
          fernDaten.set(schl(d), Object.assign(d, { daten, geaendert: daten.geaendert || 0 }));
          bekannt.set(schl(d), daten.geaendert || 0);
        });
        daIst(name);
      }, () => { if (name === 'stuecke') { gesperrt.add(name); daIst(name); } else setze('fehler'); }));
    }
  }

  async function hochladen() {
    clearTimeout(timer); timer = null;
    if (!nutzer || geladen.size < KU.abgleich.SAMMLUNGEN.length) return;
    const offen = KU.abgleich.datensaetze(KU.app.state).filter(d => !gesperrt.has(d.sammlung) && d.geaendert > (bekannt.has(schl(d)) ? bekannt.get(schl(d)) : -1));
    for (let i = 0; i < offen.length; i += 400) {
      const batch = db.batch();
      for (const d of offen.slice(i, i + 400)) {
        batch.set(sammlung(d.sammlung).doc(d.id), JSON.parse(JSON.stringify(d.daten)));
        bekannt.set(schl(d), d.geaendert);
      }
      // Offline legt Firestore das in seine Warteschlange und schickt es später; Fehler nur bei echten Problemen
      batch.commit().catch(() => setze('fehler'));
    }
  }

  function vormerken() {
    if (!nutzer) return;
    clearTimeout(timer);
    timer = setTimeout(hochladen, RUHE_MS);
  }

  async function start(fn) {
    onFern = fn;
    if (!KU.WOLKE_CONFIG) return;
    root.addEventListener('online', () => { if (nutzer) setze('verbunden'); });
    root.addEventListener('offline', () => { if (nutzer) setze('offline'); });
    // Handy weggelegt, gleich am Tablet weiter: nicht erst die Pause abwarten
    const jetztHoch = () => { if (timer) hochladen(); };
    if (root.document) root.document.addEventListener('visibilitychange', () => { if (root.document.hidden) jetztHoch(); });
    root.addEventListener('pagehide', jetztHoch);
    try { await laden(); } catch (e) { setze('fehler'); return; }
    auth.onAuthStateChanged(u => {
      abmeldenIntern();
      nutzer = u;
      geklaert = true;
      if (u) beobachten(); else setze('aus');
      if (KU.app && KU.app.zeichnen) KU.app.zeichnen();
    });
  }

  async function anmelden(email, passwort) {
    await laden();
    await auth.signInWithEmailAndPassword(email, passwort);
  }

  async function passwortVergessen(email) { await laden(); await auth.sendPasswordResetEmail(email); }

  async function abmelden() { if (auth) await auth.signOut(); }

  KU.wolke = {
    start, anmelden, passwortVergessen, abmelden, vormerken,
    eingerichtet: () => !!KU.WOLKE_CONFIG,
    angemeldet: () => !!nutzer,
    geklaert: () => geklaert,
    geladen: () => !!nutzer && geladen.size === KU.abgleich.SAMMLUNGEN.length,
    email: () => (nutzer ? nutzer.email : null),
    fehlt: () => [...gesperrt], // was das Konto nicht annimmt
    status: () => (KU.WOLKE_CONFIG ? zustand : 'aus'),
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
