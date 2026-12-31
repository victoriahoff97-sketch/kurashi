// Anmelden für den Abgleich zwischen Handy und Surface. Ohne Anmeldung läuft alles nur auf diesem Gerät.
(function (root) {
  const KU = root.KU;
  const { h, melde } = KU.dom;

  const FEHLER = {
    'auth/invalid-email': 'Die E-Mail-Adresse stimmt so nicht.',
    'auth/invalid-credential': 'E-Mail oder Passwort stimmt nicht.',
    'auth/wrong-password': 'E-Mail oder Passwort stimmt nicht.',
    'auth/user-not-found': 'E-Mail oder Passwort stimmt nicht.',
    'auth/email-already-in-use': 'Für diese E-Mail gibt es schon ein Konto. Melde dich an.',
    'auth/weak-password': 'Das Passwort braucht mindestens 6 Zeichen.',
    'auth/network-request-failed': 'Keine Verbindung. Versuch es gleich noch einmal.',
    'auth/operation-not-allowed': 'Neue Konten sind gesperrt. Melde dich mit deinem Konto an.',
    'auth/admin-restricted-operation': 'Neue Konten sind gesperrt. Melde dich mit deinem Konto an.',
  };

  function render(el) {
    const w = KU.wolke;
    el.append(h('h1', { class: 'tag-titel' }, w && w.angemeldet() ? 'Konto' : 'Anmelden'));
    if (!w || !w.eingerichtet()) {
      el.append(h('div', { class: 'karte' }, h('p', {}, 'Der Abgleich ist noch nicht eingerichtet. Bis dahin bleibt alles auf diesem Gerät.')));
      return;
    }
    if (w.angemeldet()) {
      const k = KU.abgleich.kennzahl(KU.app.state), z = new Date(k.letzte), zwei = n => String(n).padStart(2, '0');
      const lage = { verbunden: 'Verbunden', offline: 'Gerade ohne Internet, der Rest folgt später', fehler: 'Der Abgleich klappt gerade nicht, die App versucht es weiter', wartet: 'Deine letzten Haken sind noch nicht beim Server. Lass die App kurz offen' }[w.status()] || 'Verbindet sich …';
      el.append(h('div', { class: 'karte' },
        h('p', {}, 'Angemeldet als ', h('b', {}, w.email()), '.'),
        h('p', { class: 'leise' }, 'Alles, was du hier abhakst, erscheint auch auf deinen anderen Geräten.'),
        h('p', { class: 'stand-vergleich' }, h('b', {}, lage), h('br'), k.zahl + ' gespeicherte Sachen, letzte Änderung ' + (k.letzte ? z.getDate() + '.' + (z.getMonth() + 1) + '. um ' + zwei(z.getHours()) + ':' + zwei(z.getMinutes()) + ':' + zwei(z.getSeconds()) : 'noch keine')),
        h('p', { class: 'leise' }, w.fehlt().length ? 'Achtung: Projekte, Reisen, Training und Bücher nimmt dein Konto noch nicht an. Sie bleiben bisher nur auf diesem Gerät.' : 'Steht hier auf beiden Geräten dasselbe, sind sie auf dem gleichen Stand.'),
        h('button', { class: 'knopf', onclick: async () => { await w.abmelden(); melde('Abgemeldet'); } }, 'Abmelden')));
      return;
    }
    const email = h('input', { type: 'email', autocomplete: 'username', placeholder: 'E-Mail' });
    const pw = h('input', { type: 'password', autocomplete: 'current-password', placeholder: 'Passwort' });
    const fehler = h('div', { class: 'fehler' });
    const los = async () => {
      fehler.textContent = '';
      if (!email.value.trim() || !pw.value) { fehler.textContent = 'Bitte E-Mail und Passwort eingeben.'; return; }
      try {
        await w.anmelden(email.value.trim(), pw.value);
        melde('Angemeldet. Deine Einträge sind gleich da.');
        location.hash = '#/heute';
      } catch (e) {
        fehler.textContent = FEHLER[e && e.code] || 'Das hat nicht geklappt. Versuch es noch einmal.';
      }
    };
    pw.addEventListener('keydown', e => { if (e.key === 'Enter') los(); });
    const vergessen = async () => {
      if (!email.value.trim()) { fehler.textContent = 'Trag oben deine E-Mail-Adresse ein und tippe dann noch einmal.'; return; }
      try { await w.passwortVergessen(email.value.trim()); fehler.textContent = 'Du bekommst eine E-Mail, mit der du ein neues Passwort setzt.'; } catch (e) { fehler.textContent = FEHLER[e && e.code] || 'Das hat nicht geklappt. Versuch es noch einmal.'; }
    };
    el.append(h('div', { class: 'karte formular' },
      h('p', { class: 'leise' }, 'Einmal pro Gerät. Danach sind deine Ziele, Gewohnheiten und To-dos hier, und alle Geräte bleiben gleich.'),
      email, pw, fehler,
      h('div', { class: 'reihe-knoepfe' },
        h('button', { class: 'link', onclick: vergessen }, 'Passwort vergessen?'),
        h('button', { class: 'knopf haupt', onclick: los }, 'Anmelden'))));
  }

  // Neues Gerät ohne Anmeldung: hier fehlt noch alles, was im Konto liegt
  function hinweis() {
    const w = KU.wolke;
    if (!w || !w.eingerichtet() || w.angemeldet() || KU.app.state.einstellungen.bereiche.length) return null;
    return h('div', { class: 'karte anmelde-karte' }, h('h3', {}, 'Deine Sachen holen'),
      h('p', { class: 'leise' }, 'Ziele, Gewohnheiten und To-dos liegen in deinem Konto. Einmal anmelden, dann sind sie hier.'),
      h('a', { class: 'knopf haupt', href: '#/anmelden' }, 'Anmelden'));
  }

  // Angemeldet, aber im Konto fehlt der Grundstock: dann wurde die Grunddatei nie dorthin eingelesen
  function ohneZiele() {
    if (!KU.wolke.geladen() || KU.app.state.ziele.some(z => z.aktiv)) return null;
    return h('div', { class: 'karte anmelde-karte' }, h('h3', {}, 'In deinem Konto sind noch keine Jahresziele'),
      h('p', { class: 'leise' }, 'Lies die Datei Kurashi-Start-Komplett.json vom Computer einmal ein. Danach steht alles auf jedem Gerät.'), KU.uiStartdaten.knopf());
  }

  // Dieses Gerät hat Einträge, gleicht aber nicht ab: dann steht hier womöglich etwas anderes als auf den übrigen Geräten
  function warnung() {
    const w = KU.wolke;
    if (!w || !w.eingerichtet() || !w.geklaert()) return null;
    const gestoert = w.angemeldet() && w.status() === 'fehler';
    if (w.angemeldet() && !gestoert) return ohneZiele();
    return h('div', { class: 'karte anmelde-karte' }, h('h3', {}, gestoert ? 'Der Abgleich klappt gerade nicht' : 'Dieses Gerät ist nicht angemeldet'),
      h('p', { class: 'leise' }, gestoert ? 'Was du hier abhakst, bleibt erst einmal auf diesem Gerät. Die App versucht es von selbst weiter. Hilft das nicht, mach sie einmal zu und wieder auf.' : 'Hier siehst du nur, was auf diesem Gerät liegt. Melde dich an, dann steht überall dasselbe.'),
      h('a', { class: 'knopf haupt', href: '#/anmelden' }, gestoert ? 'Konto ansehen' : 'Anmelden'));
  }

  root.KU.uiAnmelden = { render, hinweis, warnung };
})(typeof globalThis !== 'undefined' ? globalThis : this);
