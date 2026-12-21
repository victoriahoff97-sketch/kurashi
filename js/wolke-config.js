// Verbindungsdaten des Firebase-Projekts „Kurashi“. Nach Firebase-Konzept öffentlich (stehen in jeder Web-App);
// geschützt sind die Daten über firestore.rules (nur die eigene uid). null = noch nicht eingerichtet.
(function (root) {
  root.KU = root.KU || {};
  root.KU.WOLKE_CONFIG = {
    apiKey: 'AIzaSyAL1FuoLWrXJmv6qDYZ3SEHSdf6_0Tx0GE',
    authDomain: 'kurashi-d64ff.firebaseapp.com',
    projectId: 'kurashi-d64ff',
    storageBucket: 'kurashi-d64ff.firebasestorage.app',
    messagingSenderId: '650854367829',
    appId: '1:650854367829:web:6b48a9916bcdc5c82d8adc',
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
