// Knopf „Startdaten einspielen“ unter Einträge: Datei wählen (Kurashi-Start.json), einspielen, melden.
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
        const zahl = () => KU.app.state.eintraege.length + (KU.app.state.stuecke || []).length, vorher = zahl();
        KU.app.aendern(s => KU.startdaten.einspielen(s, inhalt, KU.app.jetzt()));
        const neu = zahl() - vorher;
        melde(neu === 1 ? '1 Eintrag eingespielt' : neu > 1 ? neu + ' Einträge eingespielt' : 'Startdaten aktualisiert');
      } catch (e) {
        melde(e && /Startdaten/.test(e.message) ? e.message : 'Die Datei ließ sich nicht lesen.');
      }
    });
    return h('span', {}, wahl, h('button', { class: 'knopf', onclick: () => wahl.click() }, 'Startdaten einspielen'));
  }

  root.KU.uiStartdaten = { knopf };
})(typeof globalThis !== 'undefined' ? globalThis : this);
