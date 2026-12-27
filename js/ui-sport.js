// Sport-Übersicht (#/sport): wie oft, wie viele Sätze, die letzten Wochen, „Wie war es danach?“.
// Dazu die kurze Frage nach dem Training, auf der Heute-Seite und im Abendritual.
(function (root) {
  const KU = root.KU;
  const { h, oeffne, schliesse, melde } = KU.dom;
  const app = () => KU.app;
  const DANACH = [[1, 'besser'], [0, 'wie vorher'], [-1, 'schlechter']];
  let gewaehlt = null;

  const name = e => e.kurz || e.titel;
  const komma = n => String(n).replace('.', ',');
  const satz = n => n + (n === 1 ? ' Satz' : ' Sätze');

  // − 18 Sätze ＋ ; gibt {el, wert()} zurück, null bei Sport ohne Sätze
  function saetzeWahl(e, haken) {
    if (e.menge) return null;
    let n = KU.sport.saetze(e, haken);
    const zahl = h('span', { class: 'saetze-zahl', 'aria-live': 'polite' }, satz(n));
    const setze = x => { n = Math.max(1, Math.min(99, Math.round(x) || 1)); zahl.textContent = satz(n); };
    const el = h('div', { class: 'saetze-wahl' },
      h('button', { type: 'button', class: 'knopf rund', 'aria-label': 'Ein Satz weniger', onclick: () => setze(n - 1) }, '−'), zahl,
      h('button', { type: 'button', class: 'knopf rund', 'aria-label': 'Ein Satz mehr', onclick: () => setze(n + 1) }, '＋'));
    return { el, wert: () => n };
  }

  const antwortKnoepfe = (aktuell, wahl) => h('div', { class: 'wahl-chips', role: 'group', 'aria-label': 'Wie geht es dir danach?' },
    DANACH.map(([w, t]) => h('button', { type: 'button', class: 'wahl-chip', 'aria-pressed': String(aktuell === w), onclick: () => wahl(w) }, t)));

  // Nach dem Abhaken: eine Frage, ein Tipp. Verschwindet nach der Antwort.
  function frageKarten(tag) {
    return KU.sport.fragen(app().state, tag).map(({ haken, eintrag: e }) => {
      const s = saetzeWahl(e, haken);
      const fertig = danach => {
        app().aendern(st => KU.sport.notieren(st, haken.id, Object.assign({ danach }, s && danach !== null ? { saetze: s.wert() } : {}), app().jetzt()));
        if (danach === null) return;
        const u = KU.sport.uebersicht(app().state, e.id, app().heute());
        melde('Notiert. Das war Nr. ' + u.anzahl + (u.ziel ? ' von ' + u.ziel : '') + '.');
      };
      return h('div', { class: 'karte sport-frage' }, h('h3', {}, name(e) + ' geschafft', h('a', { class: 'link', href: '#/sport', onclick: () => { gewaehlt = e.id; } }, 'Übersicht ›')),
        s ? s.el : null, h('p', { class: 'leise' }, 'Wie geht es dir jetzt, verglichen mit vorher?'), antwortKnoepfe(undefined, fertig),
        h('button', { class: 'link', onclick: () => fertig(null) }, 'Heute nicht fragen'));
    });
  }

  // Einmal je Sportart: an welchen Tagen? Bis dahin steht sie nicht von selbst in der Liste
  let gewaehlteTage = null; // {id, tage}: bleibt stehen, wenn die Seite zwischendurch neu gezeichnet wird
  function tageKarte() {
    const e = KU.sport.ohneTage(app().state)[0];
    if (!e) return null;
    if (!gewaehlteTage || gewaehlteTage.id !== e.id) gewaehlteTage = { id: e.id, tage: [] };
    const w = KU.uiEintrag.wahlChips(KU.uiEintrag.WOCHE, gewaehlteTage.tage, true, () => { gewaehlteTage.tage = w.wert(); });
    const setzen = tage => { gewaehlteTage = null; app().aendern(st => KU.sport.tageSetzen(st, e.id, tage, app().jetzt())); };
    return h('div', { class: 'karte sport-tage' }, h('h3', {}, name(e) + ': an welchen Tagen?'),
      h('p', { class: 'leise' }, 'Es steht dann nur an diesen Tagen da. Verpasst du einen, bleibt es bis zum nächsten stehen.'), w.el,
      h('div', { class: 'reihe-knoepfe' }, h('button', { class: 'link', onclick: () => { setzen(null); melde('Steht da, bis es ' + e.proWoche + '× in der Woche geschafft ist.'); } }, 'Egal wann'),
        h('button', { class: 'knopf haupt', onclick: () => {
          const tage = KU.uiEintrag.WOCHE.map(x => x[0]).filter(d => w.wert().includes(d));
          if (!tage.length) return melde('Tippe zuerst mindestens einen Tag an.');
          setzen(tage);
          melde(name(e) + ': immer ' + tage.map(d => KU.turnus.KURZ[d]).join(', '));
        } }, 'Speichern')));
  }

  // Steht klein auf der offenen Karte, wenn es stimmt
  function beweisText(e) {
    if (!KU.sport.istSport(e)) return null;
    const b = KU.sport.beweis(app().state, e.id);
    return b ? b.besser + ' von ' + b.antworten + ' Mal ging es dir danach besser' : null;
  }

  function planFenster(e) {
    const p = KU.sport.plan(e);
    const u = h('input', { type: 'number', inputmode: 'numeric', min: '1', max: '30', value: p.uebungen });
    const j = h('input', { type: 'number', inputmode: 'numeric', min: '1', max: '10', value: p.saetzeJe });
    const fehler = h('div', { class: 'fehler', 'aria-live': 'polite' });
    const ok = () => {
      const a = Math.round(Number(u.value)), b = Math.round(Number(j.value));
      if (!(a >= 1 && a <= 30 && b >= 1 && b <= 10)) { fehler.textContent = 'Bitte 1 bis 30 Übungen und 1 bis 10 Sätze.'; return; }
      schliesse();
      app().aendern(st => KU.daten.eintragSpeichern(st, { id: e.id, uebungen: a, saetzeJe: b }, app().jetzt()).state);
    };
    oeffne([h('div', { class: 'feld-reihe' }, h('label', { class: 'feld' }, h('span', {}, 'Übungen'), u), h('label', { class: 'feld' }, h('span', {}, 'Sätze je Übung'), j)),
      h('p', { class: 'leise' }, 'So wird gezählt, wenn du nichts anderes einträgst. Die kleine Variante zählt als eine Übung.'), fehler,
      h('div', { class: 'reihe-knoepfe' }, h('button', { class: 'knopf', onclick: schliesse }, 'Abbrechen'), h('button', { class: 'knopf haupt', onclick: ok }, 'Speichern'))], 'Dein Training');
  }

  function malFenster(e, haken) {
    let danach = haken.danach;
    const s = saetzeWahl(e, haken);
    const wahl = h('div', {});
    const zeigen = () => { wahl.innerHTML = ''; wahl.append(antwortKnoepfe(danach, w => { danach = danach === w ? null : w; zeigen(); })); };
    zeigen();
    const ok = () => { schliesse(); app().aendern(st => KU.sport.notieren(st, haken.id, Object.assign(danach === undefined ? {} : { danach }, s ? { saetze: s.wert() } : {}), app().jetzt())); };
    oeffne([s ? s.el : null, h('p', { class: 'leise' }, 'Wie ging es dir danach?'), wahl,
      h('div', { class: 'reihe-knoepfe' }, h('button', { class: 'knopf', onclick: schliesse }, 'Abbrechen'), h('button', { class: 'knopf haupt', onclick: ok }, 'Speichern'))], KU.zeit.datumLang(haken.tag));
  }

  function kopfKarte(u) {
    const e = u.eintrag;
    // Groß steht, worauf das Jahresziel zählt: Male beim Training, Kilometer beim Laufen
    const male = u.anzahl + ' Mal';
    const [gross, rechts, wert, ziel] = e.menge ? [komma(u.menge) + ' ' + u.einheit, male, u.menge, u.mengenZiel] : [male, satz(u.saetze), u.anzahl, u.ziel];
    return h('div', { class: 'karte' }, h('div', { class: 'sport-kopf' },
      h('div', {}, h('div', { class: 'sport-zahl' }, gross), h('div', { class: 'leise' }, ziel ? 'von ' + ziel + ' in diesem Jahr' : 'geschafft')),
      h('div', { class: 'sport-rechts' }, h('div', { class: 'sport-zahl2' }, rechts), h('div', { class: 'leise' }, e.menge ? 'geschafft' : 'zusammen'))),
      ziel ? h('div', { class: 'balken' }, h('div', { style: { width: Math.min(100, Math.round(wert / ziel * 100)) + '%', background: 'var(--f)' } })) : null,
      e.menge ? null : h('button', { class: 'link', onclick: () => planFenster(e) }, 'Voll sind ' + KU.sport.plan(e).uebungen + ' Übungen × ' + KU.sport.plan(e).saetzeJe + ' Sätze · ändern'));
  }

  // Je Woche eine Säule aus Kreisen, von unten gefüllt
  function wochenKarte(u) {
    return h('div', { class: 'karte' }, h('h3', {}, u.wochen.length === 1 ? 'Diese Woche' : 'Letzte ' + u.wochen.length + ' Wochen'),
      h('div', { class: 'sport-wochen' }, u.wochen.map(w => h('div', { class: 'sport-woche', role: 'img', 'aria-label': 'Kalenderwoche ' + w.kw + ': ' + w.anzahl + ' Mal' },
        Array.from({ length: u.reihen }, (_, i) => h('span', { class: 'tr-kreis ' + (u.reihen - i <= w.anzahl ? 'voll' : 'leer') })),
        h('span', { class: 'leise' }, 'KW ' + w.kw)))));
  }

  function danachKarte(u) {
    const d = u.danach;
    const zeile = (t, n) => h('div', { class: 'danach-zeile' }, h('span', {}, t), h('div', { class: 'balken' }, h('div', { style: { width: Math.round(n / d.antworten * 100) + '%', background: 'var(--f)' } })), h('span', { class: 'danach-zahl' }, n));
    return h('div', { class: 'karte' }, h('h3', {}, 'Wie war es danach?'), d.antworten
      ? [zeile('besser', d.besser), zeile('wie vorher', d.gleich), zeile('schlechter', d.schlechter)]
      : h('p', { class: 'leise' }, 'Nach dem nächsten Training siehst du hier, wie oft es dir danach besser ging.'));
  }

  function maleKarte(u) {
    // Was schon mit Übungen unter „Letzte Trainings“ steht, nicht doppelt zeigen
    if (!u.letzte.length || u.letzte.every(x => KU.training.amTag(app().state, x.tag).length)) return null;
    const text = x => [KU.sport.saetze(u.eintrag, x) !== null ? satz(KU.sport.saetze(u.eintrag, x)) : x.menge != null ? komma(x.menge) + ' ' + u.einheit : null, (DANACH.find(([w]) => w === x.danach) || [])[1]].filter(Boolean).join(' · ');
    return h('div', { class: 'karte' }, h('h3', {}, 'Letzte Male'), u.letzte.slice(0, 5).map(x => h('div', { class: 'plan-zeile' },
      h('button', { class: 'plan-titel', title: 'Ändern', onclick: () => malFenster(u.eintrag, x) }, KU.zeit.wochentagName(x.tag) + ', ' + KU.zeit.datumLang(x.tag), h('small', {}, text(x) || 'geschafft')))));
  }

  function render(el) {
    el.append(h('a', { class: 'link zurueck-link', href: '#/training' }, '‹ Training'), h('h1', { class: 'tag-titel' }, 'Dein Sport'));
    uebersicht(el);
  }

  function uebersicht(el) {
    const s = app().state;
    const heute = app().heute();
    const liste = KU.sport.liste(s);
    if (!liste.length) { el.append(h('div', { class: 'karte' }, h('p', { class: 'leise' }, 'Noch kein Sport markiert. Öffne eine Gewohnheit über das Zahnrad und schalte unter „Mehr einstellen“ den Sport ein.'))); return; }
    const e = liste.find(x => x.id === gewaehlt) || liste[0];
    if (liste.length > 1) el.append(h('div', { class: 'wahl-chips ablage-filter' }, liste.map(x => h('button', { class: 'wahl-chip', 'aria-pressed': String(x === e), onclick: () => { gewaehlt = x.id; app().zeichnen(); } }, name(x)))));
    const u = KU.sport.uebersicht(s, e.id, heute);
    const beweis = beweisText(e);
    const f = KU.tracker.farbe(s, e);
    el.append(h('div', { class: 'sport', style: { '--f': 'var(--' + f + ')', '--f-soft': 'var(--' + f + '-soft)' } },
      kopfKarte(u), wochenKarte(u), danachKarte(u),
      beweis && !KU.rhythmus.heuteErledigt(s, e.id, heute) ? h('div', { class: 'sport-mut' }, 'Heute schwer? ' + beweis + '.' + (e.mini ? ' „' + e.mini + '“ zählt auch.' : '')) : null,
      maleKarte(u)));
  }

  root.KU.uiSport = { tageKarte, render, uebersicht, antwortKnoepfe, frageKarten, beweisText };
})(typeof globalThis !== 'undefined' ? globalThis : this);
