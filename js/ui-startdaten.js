// Knopf „Aktualisierung einlesen“ unter Einträge: Datei wählen (Kurashi-Aktualisierung.json), einlesen, melden.
(function (root) {
  const KU = root.KU;
  const { h, melde } = KU.dom;

  function knopf() {
    const wahl = h('input', { type: 'file', accept: '.json,application/json', style: { display: 'none' } });
    wahl.addEventListener('change', async () => {
      const datei = wahl.files && wahl.files[0];
      wahl.value = '';
      if (!datei) return;
      try {
        const inhalt = JSON.parse(await datei.text());
        if (KU.startdaten.faengtNeuAn(KU.app.state, inhalt)) {
          KU.uiSeiten.sicher('Kurashi ganz neu einlesen? Alles, was bisher eingetragen und abgehakt ist, wird dadurch ersetzt, auf allen Geräten.', 'Neu einlesen', () => {
            KU.app.aendern(s => KU.startdaten.einspielen(s, inhalt, KU.app.jetzt()));
            melde('Alles neu eingelesen.');
          });
          return;
        }
        const zahl = () => KU.app.state.eintraege.length + (KU.app.state.stuecke || []).length, vorher = zahl();
        KU.app.aendern(s => KU.startdaten.einspielen(s, inhalt, KU.app.jetzt()));
        const neu = zahl() - vorher;
        melde(neu === 1 ? '1 Eintrag dazugekommen' : neu > 1 ? neu + ' Einträge dazugekommen' : 'Alles ist auf dem neuesten Stand');
      } catch (e) {
        melde(e && /Startdaten/.test(e.message) ? e.message.replace('Startdaten: ', '') : 'Die Datei ließ sich nicht lesen.');
      }
    });
    // Ohne Anmeldung läge alles nur hier, und die anderen Geräte wüssten nichts davon
    const los = () => {
      const w = KU.wolke;
      if (!w || !w.eingerichtet()) return wahl.click();
      if (!w.angemeldet()) { melde('Melde dich zuerst an, dann kommt alles auf alle Geräte.'); location.hash = '#/anmelden'; return; }
      if (!w.geladen()) return melde('Der Abgleich ist noch nicht fertig. Versuch es gleich noch einmal.');
      wahl.click();
    };
    return h('span', {}, wahl, h('button', { class: 'knopf', onclick: los }, 'Aktualisierung einlesen'));
  }

  root.KU.uiStartdaten = { knopf };
})(typeof globalThis !== 'undefined' ? globalThis : this);
