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
    'auth/network-request-failed': 'Keine Verbindung. Versuch es gleich noch mal.',
    'auth/operation-not-allowed': 'Neue Konten sind gesperrt. Melde dich mit deinem Konto an.',
    'auth/admin-restricted-operation': 'Neue Konten sind gesperrt. Melde dich mit deinem Konto an.',
  };

  function render(el) {
    const w = KU.wolke;
    el.append(h('h1', { class: 'tag-titel' }, 'Abgleich'));
    if (!w || !w.eingerichtet()) {
      el.append(h('div', { class: 'karte' }, h('p', {}, 'Der Abgleich ist noch nicht eingerichtet. Bis dahin bleibt alles auf diesem Gerät.')));
      return;
    }
    if (w.angemeldet()) {
      el.append(h('div', { class: 'karte' },
        h('p', {}, 'Angemeldet als ', h('b', {}, w.email()), '.'),
        h('p', { class: 'leise' }, 'Alles, was du hier abhakst, erscheint auch auf deinen anderen Geräten.'),
        h('button', { class: 'knopf', onclick: async () => { await w.abmelden(); melde('Abgemeldet'); } }, 'Abmelden')));
      return;
    }
    const email = h('input', { type: 'email', autocomplete: 'username', placeholder: 'E-Mail' });
    const pw = h('input', { type: 'password', autocomplete: 'current-password', placeholder: 'Passwort' });
    const fehler = h('div', { class: 'fehler' });
    const los = async neu => {
      fehler.textContent = '';
      if (!email.value.trim() || !pw.value) { fehler.textContent = 'Bitte E-Mail und Passwort eingeben.'; return; }
      try {
        await w.anmelden(email.value.trim(), pw.value, neu);
        melde('Angemeldet');
        location.hash = '#/heute';
      } catch (e) {
        fehler.textContent = FEHLER[e && e.code] || 'Das hat nicht geklappt. Versuch es noch mal.';
      }
    };
    pw.addEventListener('keydown', e => { if (e.key === 'Enter') los(false); });
    el.append(h('div', { class: 'karte formular' },
      h('p', { class: 'leise' }, 'Einmal pro Gerät anmelden, dann gleichen Handy und Surface von selbst ab.'),
      email, pw, fehler,
      h('div', { class: 'reihe-knoepfe' },
        h('button', { class: 'link', onclick: () => los(true) }, 'Konto anlegen'),
        h('button', { class: 'knopf haupt', onclick: () => los(false) }, 'Anmelden'))));
  }

  root.KU.uiAnmelden = { render };
})(typeof globalThis !== 'undefined' ? globalThis : this);
