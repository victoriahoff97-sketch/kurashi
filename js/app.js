// Der App-Kern: hält den Zustand, speichert ihn (Gerät + Wolke), wechselt die Ansichten und merkt den Tageswechsel.
(function (root) {
  const KU = root.KU;
  const SCHLUESSEL = 'kurashi-stand';
  let state = null;
  let letzterTag = null;
  let zeitVersatz = 0; // nur für Tests in der Vorschau: KU.app.zeitSetzen(new Date(...))

  const jetzt = () => {
    const fest = KU.ablage.festeZeit(location.search);
    return fest || new Date(Date.now() + zeitVersatz);
  };
  const heute = () => KU.zeit.tagUndStunde(jetzt()).tag;

  function laden() {
    try {
      const text = KU.ablage.ort().getItem(SCHLUESSEL);
      const s = text ? JSON.parse(text) : null;
      return s && s.version === 1 ? s : KU.daten.leer();
    } catch (e) {
      return KU.daten.leer();
    }
  }

  function widgetSchreiben() {
    if (KU.widgetdaten && KU.ablage.istAndroid() && root.Huelle.widgetDatei) {
      try { root.Huelle.widgetDatei(JSON.stringify(KU.widgetdaten.baue(state, jetzt()))); } catch (e) { /* Widget zeigt den alten Stand */ }
    }
  }

  function speichern() {
    try { KU.ablage.ort().setItem(SCHLUESSEL, JSON.stringify(state)); } catch (e) { KU.dom.melde('Speichern auf dem Gerät klappt gerade nicht.'); }
    widgetSchreiben();
    if (KU.wolke && KU.wolke.vormerken) KU.wolke.vormerken();
  }

  // Fest Hinterlegtes: Sporttage, Skincare, „Keine Süßigkeiten“ (fest.js)
  const gepflegt = s => KU.fest.pflegen(s, jetzt());

  // fn: state -> state. Wendet an, speichert, zeichnet neu.
  function aendern(fn) {
    state = gepflegt(fn(state));
    speichern();
    zeichnen();
  }

  // Ohne neu zu zeichnen: für Nachgeladenes im Hintergrund, damit niemandem beim Tippen das Feld verschwindet
  function still(fn) {
    state = fn(state);
    speichern();
  }

  // Von der Wolke: Zustand ersetzen ohne erneutes Hochladen
  function ersetzen(neu) {
    state = gepflegt(neu);
    try { KU.ablage.ort().setItem(SCHLUESSEL, JSON.stringify(state)); } catch (e) { /* bleibt im Speicher */ }
    widgetSchreiben();
    ruhigZeichnen();
  }

  const ANSICHTEN = { heute: 'uiHeute', woche: 'uiWochenplan', monat: 'uiMonat', jahr: 'uiJahr', aufgaben: 'uiPlan', eintraege: 'uiEintrag', abend: 'uiAbend', sport: 'uiSport', weg: 'uiWeg', projekte: 'uiProjekte', reisen: 'uiReisen', training: 'uiTraining', buecher: 'uiBuecher', filme: 'uiFilme', erleben: 'uiErleben', haushalt: 'uiHaushalt', anmelden: 'uiAnmelden' };
  function ansicht(hash = location.hash) {
    const name = (hash.replace(/^#\/?/, '').split(/[?/]/)[0]) || 'heute';
    return ANSICHTEN[name] ? name : 'heute';
  }

  function zeichnen() {
    const name = ansicht();
    const el = document.getElementById('ansicht');
    el.innerHTML = '';
    const modul = KU[ANSICHTEN[name]];
    if (modul && modul.render) modul.render(el);
    // Auf Heute steht der Hinweis bei den Karten (ui-heute.js)
    if (['monat', 'jahr', 'aufgaben', 'eintraege'].includes(name)) { const hin = KU.uiAnmelden.hinweis() || KU.uiAnmelden.warnung(); if (hin) el.prepend(hin); }
    document.querySelectorAll('nav.unten a').forEach(a => a.classList.toggle('aktiv', a.dataset.ziel === KU.uiSeiten.reiter(name)));
    document.body.dataset.seite = name;
    // Der Teich nimmt das Licht der Tageszeit an und hat für jede geschaffte Gewohnheit einen Koi
    KU.uiTeich.stand(KU.uiHeute.gewohnheitenFertig(), KU.zeit.tagUndStunde(jetzt()).stunde);
    if (KU.wolke && KU.wolke.eingerichtet && KU.wolke.eingerichtet() && name !== 'anmelden') {
      const st = KU.wolke.status();
      if (st !== 'verbunden' && !document.getElementById('kopf-status')) el.prepend(KU.dom.h('a', { id: 'kopf-status', href: '#/anmelden' }, st === 'offline' ? 'offline – gleicht später ab' : st === 'fehler' ? 'Abgleich gestört' : st === 'wartet' ? 'wird noch übertragen' : 'nicht verbunden'));
    }
  }

  // Ein zufälliger Name für dieses Gerät, nur zum Zählen der Gläser (wasser.js)
  function geraet() {
    try {
      const o = KU.ablage.ort();
      let id = o.getItem('kurashi-geraet');
      if (!id) { id = KU.daten.neueId(); o.setItem('kurashi-geraet', id); }
      return id;
    } catch (e) { return KU.daten.neueId(); }
  }

  // Dunkel oder hell: gilt nur für dieses Gerät, deshalb nicht im Zustand
  const AUSSEHEN = 'kurashi-aussehen';
  function aussehen() {
    try { return KU.ablage.ort().getItem(AUSSEHEN) === 'hell' ? 'hell' : 'dunkel'; } catch (e) { return 'dunkel'; }
  }
  function aussehenZeigen() {
    document.documentElement.dataset.aussehen = aussehen();
    const m = document.querySelector('meta[name="theme-color"]');
    if (m) m.content = aussehen() === 'hell' ? '#e9f1ea' : '#0b211f';
  }
  function aussehenSetzen(art) {
    try { KU.ablage.ort().setItem(AUSSEHEN, art); } catch (e) { KU.dom.melde('Speichern auf dem Gerät klappt gerade nicht.'); }
    aussehenZeigen();
    KU.uiTeich.neu();
    zeichnen();
  }

  // Widget-Aktionen (Android) anwenden, dann erst bestätigen
  function aktionenUebernehmen() {
    if (!KU.widgetdaten) return;
    const aktionen = KU.ablage.aktionenLesen();
    if (!aktionen.length) return;
    state = KU.widgetdaten.anwenden(state, aktionen, jetzt());
    speichern();
    KU.ablage.aktionenLeeren(aktionen.length);
  }

  // Beim Tippen auf der Seite nicht neu zeichnen, sonst verschwinden Feld und Tastatur; nachgeholt, sobald das Feld verlassen ist.
  // Kurz danach erst, damit der Tipp auf einen Knopf noch ankommt
  let nachher = false;
  const tippt = () => { const a = document.activeElement; return !!a && a.matches('#ansicht textarea, #ansicht input:not([type="checkbox"]):not([type="radio"]):not([type="file"])'); };
  function ruhigZeichnen() {
    if (!tippt()) return zeichnen();
    if (nachher) return;
    nachher = true;
    document.activeElement.addEventListener('blur', () => setTimeout(() => { nachher = false; ruhigZeichnen(); }, 400), { once: true });
  }

  // Wo man auf welcher Seite war: Zurück führt an dieselbe Stelle, ein Tipp auf den Reiter nach oben
  const stellen = new Map();
  let hierher = location.hash, zurueckLauf = false, platz = 0;
  const nummer = () => (root.navigation && root.navigation.currentEntry ? root.navigation.currentEntry.index : 0);
  function zurueckZu(ziel) { zurueckLauf = true; location.hash = ziel; }
  function seiteGewechselt() {
    const jetztPlatz = nummer(), rueck = zurueckLauf || jetztPlatz < platz;
    // Zurück-Taste im Browser bei offenem Fenster: nur das Fenster schließen, die Seite bleibt
    if (jetztPlatz < platz && !zurueckLauf && document.querySelector('.fenster-hg')) {
      KU.dom.schliesse();
      history.pushState(null, '', hierher || '#/heute');
      platz = nummer();
      return;
    }
    KU.dom.schliesse();
    stellen.set(ansicht(hierher), root.scrollY); // noch steht die alte Seite da
    hierher = location.hash; platz = jetztPlatz; zurueckLauf = false;
    zeichnen();
    root.scrollTo(0, rueck ? stellen.get(ansicht()) || 0 : 0);
  }

  function auffrischen() {
    aktionenUebernehmen();
    if (KU.wolke && KU.wolke.aufwecken) KU.wolke.aufwecken();
    const t = heute();
    if (t !== letzterTag) { letzterTag = t; zeichnen(); return; }
    ruhigZeichnen();
  }

  // Zurück-Taste der Android-Hülle: offenes Fenster schließen, von Filme oder Büchern zu „Jahr“, sonst zur Heute-Seite; true = erledigt
  function zurueck() {
    if (KU.uiAtem.offen()) { KU.uiAtem.schliessen(); return true; }
    if (document.querySelector('.fenster-hg')) { KU.dom.schliesse(); return true; }
    const oben = location.hash.match(/^(#\/?\w+)\/./);
    if (oben) { location.hash = oben[1]; return true; }
    if (ansicht() !== 'heute') { const r = KU.uiSeiten.reiter(ansicht()); zurueckZu(r === 'jahr' && ansicht() !== 'jahr' ? '#/jahr' : '#/heute'); return true; }
    return false;
  }

  function start() {
    KU.wasser.geraetSetzen(geraet());
    state = gepflegt(laden());
    letzterTag = heute();
    aussehenZeigen();
    KU.uiTeilen.ausSuche();
    KU.uiTeich.start();
    aktionenUebernehmen();
    // Surface gedreht oder Fenster schmal gezogen: Heute hat dann eine Spalte statt zwei
    root.matchMedia('(min-width: 900px)').addEventListener('change', () => { if (['heute', 'jahr'].includes(ansicht())) zeichnen(); });
    platz = nummer();
    if (history.scrollRestoration) history.scrollRestoration = 'manual';
    root.addEventListener('hashchange', seiteGewechselt);
    document.addEventListener('click', e => {
      const a = e.target.closest && e.target.closest('a[href^="#/"]');
      if (!a) return;
      if (a.classList.contains('zurueck-link')) zurueckLauf = a.getAttribute('href') !== location.hash;
      else if (a.getAttribute('href') === location.hash) root.scrollTo({ top: 0, behavior: root.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) auffrischen(); });
    // Neuer Tag oder nächster Block (mittags, abends): neu zeichnen
    const dran = () => KU.tagesplan.jetztDran(state, KU.zeit.tagUndStunde(jetzt()).stunde, heute());
    let letzterBlock = dran();
    setInterval(() => { if (heute() !== letzterTag || dran() !== letzterBlock) { letzterTag = heute(); letzterBlock = dran(); ruhigZeichnen(); } }, 60000);
    zeichnen();
    if (KU.wolke && KU.wolke.start) KU.wolke.start(ersetzen);
    KU.fassung.start();
  }

  // Nur zum Ausprobieren in der Vorschau (Konsole): ausgedachte Einträge, keine echten Namen.
  function beispiel() {
    aendern(s => {
      s = KU.daten.kopie(s);
      s.einstellungen.bereiche = [
        { id: 'ges', name: 'Gesundheit', farbe: 'matcha' }, { id: 'jp', name: 'Japanisch', farbe: 'fuji' },
        { id: 'les', name: 'Lesen', farbe: 'yamabuki' }, { id: 'men', name: 'Menschen', farbe: 'momo' },
        { id: 'hau', name: 'Zuhause', farbe: 'sora' }, { id: 'rei', name: 'Reisen', farbe: 'ai' },
      ];
      const j = jetzt();
      const z = KU.daten.zielSpeichern(s, { titel: '500 km laufen', bereich: 'ges', mass: { art: 'zahl', ziel: 500, einheit: 'km' } }, j);
      s = z.state;
      const r = KU.daten.zielSpeichern(s, { titel: 'Reise planen', bereich: 'rei', mass: { art: 'schritte', ziel: 3, einheit: '' } }, j);
      s = r.state;
      const liste = [
        { art: 'gewohnheit', titel: 'Hüftübungen · 10 Min', bereich: 'ges', proWoche: 5, mini: '5 Kniebeugen', imTracker: true },
        { art: 'gewohnheit', titel: 'Laufen', bereich: 'ges', proWoche: 3, zielId: z.id, menge: 'km', mini: '10 Min gehen', imTracker: true },
        { art: 'gewohnheit', titel: 'Lernschlange', bereich: 'jp', proWoche: 7, link: 'https://example.org/', imTracker: true },
        { art: 'gewohnheit', titel: '30 Seiten lesen', bereich: 'les', proWoche: 7, mini: '1 Seite', imTracker: true },
        { art: 'gewohnheit', titel: 'Biomüll raus', bereich: 'hau', alleTage: 3 },
        { art: 'mensch', titel: 'Freundin A schreiben', bereich: 'men', alleTage: 21 },
        { art: 'gewohnheit', titel: 'Paarabend', bereich: 'men', proWoche: 1, imTracker: true },
        { art: 'aufgabe', titel: 'Versicherung kündigen', bereich: 'hau', termin: KU.zeit.plusTage(heute(), 3) },
        { art: 'aufgabe', titel: 'Arzt anrufen', bereich: 'ges', frosch: true, ersterSchritt: 'Nummer ins Handy tippen' },
        { art: 'schritt', titel: 'Reise: beste Reisezeit · 15 Min', bereich: 'rei', zielId: r.id },
        { art: 'gewohnheit', titel: 'Vorhänge waschen', bereich: 'hau', alleTage: 365 },
      ];
      for (const f of liste) s = KU.daten.eintragSpeichern(s, f, j).state;
      return s;
    });
  }

  root.KU.app = { zurueck,
    get state() { return state; }, aussehen, aussehenSetzen, aendern, still, ersetzen, jetzt, heute, zeichnen, ruhig: ruhigZeichnen, auffrischen, start, beispiel,
    zeitSetzen: d => { zeitVersatz = d.getTime() - Date.now(); auffrischen(); },
  };
  document.addEventListener('DOMContentLoaded', start);
})(typeof globalThis !== 'undefined' ? globalThis : this);
