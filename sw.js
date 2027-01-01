// Service Worker der Web-Fassung: hält die App auf dem Gerät, damit sie ohne Netz startet.
// Version und Dateiliste trägt tools/web.js beim Bauen ein.
const VERSION = '0252f73049';
const CACHE = 'kurashi-' + VERSION;
const DATEIEN = ['./', "index.html", "manifest.webmanifest", "css/app.css", "icons/icon-180.png", "icons/icon-192.png", "icons/icon-512.png", "icons/icon-maskable-512.png", "vendor/firebase/README.txt", "vendor/firebase/firebase-app-compat.js", "vendor/firebase/firebase-auth-compat.js", "vendor/firebase/firebase-firestore-compat.js", "js/abgleich.js", "js/ablage.js", "js/anfang.js", "js/app.js", "js/atem.js", "js/batterie.js", "js/bewerbung.js", "js/buecher.js", "js/cover.js", "js/daten.js", "js/dom.js", "js/erleben.js", "js/fassung.js", "js/feierabend.js", "js/fest.js", "js/filme.js", "js/filtern.js", "js/folge.js", "js/frosch.js", "js/gesundheit.js", "js/goodreads.js", "js/haushalt.js", "js/insta.js", "js/kaesten.js", "js/kleines.js", "js/kopf.js", "js/masse.js", "js/mini.js", "js/monatsziele.js", "js/nihongo-lesen.js", "js/nihongo.js", "js/onleihe.js", "js/packen.js", "js/projekte.js", "js/quartal.js", "js/reihe.js", "js/reisen.js", "js/rhythmus.js", "js/ruhe.js", "js/serien.js", "js/sicherung.js", "js/sport.js", "js/startdaten.js", "js/streaming.js", "js/stuecke.js", "js/tagesart.js", "js/tagesplan.js", "js/teich.js", "js/teilen.js", "js/tracker.js", "js/training.js", "js/treffen.js", "js/turnus.js", "js/ui-abend.js", "js/ui-anmelden.js", "js/ui-ansichten.js", "js/ui-atem.js", "js/ui-bewerbung.js", "js/ui-buecher.js", "js/ui-cover.js", "js/ui-eintrag.js", "js/ui-erleben.js", "js/ui-filme.js", "js/ui-filter.js", "js/ui-frosch.js", "js/ui-gesundheit.js", "js/ui-goodreads.js", "js/ui-haushalt.js", "js/ui-heute.js", "js/ui-jahr.js", "js/ui-kopf.js", "js/ui-liste.js", "js/ui-monat.js", "js/ui-plan.js", "js/ui-projekte.js", "js/ui-quartal.js", "js/ui-reisen.js", "js/ui-ruhe.js", "js/ui-seiten.js", "js/ui-serien.js", "js/ui-sicherung.js", "js/ui-sport.js", "js/ui-startdaten.js", "js/ui-tag.js", "js/ui-teich.js", "js/ui-teilen.js", "js/ui-training.js", "js/ui-wanikani.js", "js/ui-was.js", "js/ui-wasser.js", "js/ui-weg.js", "js/ui-wieder.js", "js/ui-woche.js", "js/ui-wochenplan.js", "js/ui-ziehen.js", "js/wanikani.js", "js/was.js", "js/wasser.js", "js/weg.js", "js/widgetdaten.js", "js/wieder.js", "js/wochenplan.js", "js/wolke-config.js", "js/wolke.js", "js/zeichen.js", "js/zeit.js", "js/ziele.js", "js/zuordnen.js"];

self.addEventListener('install', e => {
  // cache: 'reload' holt jede Datei frisch vom Server, vorbei am Zwischenspeicher des Browsers.
  // Sonst könnte eine neue Version mit alten Dateien gefüllt werden.
  e.waitUntil(caches.open(CACHE)
    .then(c => c.addAll(DATEIEN.map(d => new Request(d, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(namen => Promise.all(namen.filter(n => n.startsWith('kurashi-') && n !== CACHE).map(n => caches.delete(n))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== self.location.origin) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(treffer => treffer || fetch(e.request)));
});
