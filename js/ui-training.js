// Training (#/training): Workouts als Karten, darunter der Plan. „Workout starten“ lässt die Zeit laufen, dann wird je Übung abgehakt.
(function (root) {
  const KU = root.KU;
  const { h, oeffne, schliesse, melde } = KU.dom;
  const app = () => KU.app;
  const ui = () => KU.uiSeiten;
  const T = () => KU.training;
  const TAGE = [[1, 'Mo'], [2, 'Di'], [3, 'Mi'], [4, 'Do'], [5, 'Fr'], [6, 'Sa'], [0, 'So']];
  const kurz = n => TAGE.find(([w]) => w === n)[1];
  const DANACH = { 1: 'ging mir danach besser', 0: 'wie vorher', '-1': 'ging mir danach schlechter' };
  let gewaehlt = null, wtag = null, verlaufOffen = false, uhr = null;
  const aendern = fn => app().aendern(st => fn(st, app().jetzt()));
  const farbe = w => ({ '--f': 'var(--' + w.farbe + ')', '--f-soft': 'var(--' + w.farbe + '-soft)' });

  // --- Fenster ---
  function neuFenster(w, tag) {
    const da = T().tage(app().state, w.id);
    const f = h('textarea', { rows: '6', placeholder: 'Beckenheben 3x12 10 kg\nSeitstütz 3x30 Sek\nClamshells 3x15' });
    const tage = ui().wahlFeld(TAGE, da.includes(tag) ? [tag] : [], true);
    const fehler = h('div', { class: 'fehler', 'aria-live': 'polite' });
    const ok = () => {
      const l = T().lesen(f.value);
      if (!l.length) { fehler.textContent = 'Schreib mindestens eine Übung auf.'; return; }
      schliesse();
      aendern((st, j) => T().anlegen(st, l, tage.wert(), j, w.id));
      melde(l.length === 1 ? '1 Übung gemerkt' : l.length + ' Übungen gemerkt');
    };
    oeffne([h('p', { class: 'leise' }, 'Eine Übung je Zeile. Sätze, Wiederholungen und Gewicht liest die App mit.'), f, h('div', { class: 'feld' }, h('span', {}, 'An welchen Tagen? Ohne Auswahl: immer'), tage.el), fehler, ui().knoepfe('Speichern', ok)], 'Übungen eintragen');
  }

  function workoutFenster(w) {
    const titel = h('input', { type: 'text', value: w ? w.titel : '', placeholder: 'z. B. Krafttraining' });
    const zaehlt = ui().wahlFeld([[true, 'Ja'], [false, 'Nein']], !w || w.zaehlt !== false), g = T().hakt(app().state, w);
    const ok = () => {
      if (!titel.value.trim()) return titel.focus();
      schliesse();
      aendern((st, j) => { const r = T().workoutSpeichern(st, Object.assign({ titel: titel.value, zaehlt: zaehlt.wert() }, w ? { id: w.id } : {}), j); gewaehlt = r.id; return r.state; });
    };
    oeffne([ui().feld('Name', titel), g ? h('div', { class: 'feld' }, h('span', {}, 'Hakt „' + g.titel + '“ mit ab?'), zaehlt.el) : null,
      ui().knoepfe('Speichern', ok, w ? h('button', { class: 'link', type: 'button', onclick: () => ui().sicher('„' + w.titel + '“ mit allen Übungen löschen?', 'Löschen', () => { gewaehlt = null; aendern((st, j) => T().workoutLoeschen(st, w.id, j)); }) }, 'Löschen') : null)], w ? 'Workout ändern' : 'Neues Workout');
  }

  function uebungFenster(u) {
    const titel = h('input', { type: 'text', value: u.titel });
    const saetze = h('input', { type: 'number', inputmode: 'numeric', min: '1', max: '20', value: u.saetze || 3 });
    const wdh = h('input', { type: 'text', value: u.wdh || '', placeholder: '12 oder 30 Sek' }), gewicht = h('input', { type: 'text', value: u.gewicht || '', placeholder: '10 kg, rotes Band' });
    const tage = ui().wahlFeld(TAGE, u.tage || [], true);
    const ok = () => {
      if (!titel.value.trim()) return titel.focus();
      schliesse();
      aendern((st, j) => KU.stuecke.speichern(st, { id: u.id, titel: titel.value, saetze: Math.max(1, Math.min(20, Math.round(Number(saetze.value)) || 1)), wdh: wdh.value.trim(), gewicht: gewicht.value.trim(), tage: tage.wert() }, j).state);
    };
    oeffne([h('div', { 'data-ruhig': true }), ui().feld('Übung', titel), h('div', { class: 'feld-reihe' }, ui().feld('Sätze', saetze), ui().feld('Wiederholungen', wdh), ui().feld('Gewicht', gewicht)), h('div', { class: 'feld' }, h('span', {}, 'Tage'), tage.el), u.notiz ? h('p', { class: 'leise' }, u.notiz) : null,
      ui().knoepfe('Speichern', ok, h('button', { class: 'link', type: 'button', onclick: () => { schliesse(); aendern((st, j) => KU.stuecke.loeschen(st, u.id, j)); melde('Übung entfernt'); } }, 'Entfernen'))], 'Übung anpassen');
  }

  // Nach dem Beenden und später aus „Letzte Workouts“: alles lässt sich geradeziehen
  function malFenster(e, frisch) {
    const s = app().state, w = T().workouts(s).find(x => x.id === (e.workout || '')), soll = T().fuerTag(s, KU.zeit.wochentag(e.tag), e.workout || '');
    const zeilen = [...soll, ...(e.werte || []).filter(x => !soll.some(u => u.id === x.id))], saetze = Object.assign({}, e.saetze);
    let gefuehl = e.gefuehl === undefined ? null : e.gefuehl;
    const dauer = h('input', { type: 'number', inputmode: 'numeric', min: '1', max: '600', value: e.dauer > T().VERGESSEN ? '' : e.dauer || '', 'aria-label': 'Dauer in Minuten' });
    const wahl = h('div', {});
    const zeigen = () => { wahl.innerHTML = ''; wahl.append(KU.uiSport.antwortKnoepfe(gefuehl, x => { gefuehl = gefuehl === x ? null : x; zeigen(); })); };
    zeigen();
    const zeile = u => {
      const zahl = h('b', {}), setze = n => { saetze[u.id] = Math.max(0, Math.min(20, n)); zahl.textContent = saetze[u.id]; reihe.classList.toggle('aus', !saetze[u.id]); };
      const reihe = h('div', { class: 'satz-zeile' }, h('span', {}, u.titel), h('button', { type: 'button', class: 'kreis-knopf klein', 'aria-label': 'Ein Satz weniger', onclick: () => setze(saetze[u.id] - 1) }, '−'), zahl, h('button', { type: 'button', class: 'kreis-knopf klein', 'aria-label': 'Ein Satz mehr', onclick: () => setze(saetze[u.id] + 1) }, '+'));
      setze(saetze[u.id] || 0);
      return reihe;
    };
    const notiz = h('textarea', { rows: '2', placeholder: 'Was war leicht, was schwer?' }, e.notiz || '');
    const ok = () => { schliesse(); aendern((st, j) => T().nachtragen(st, e.id, { dauer: dauer.value, saetze, gefuehl, notiz: notiz.value }, j)); };
    oeffne([h('div', { class: 'mal-zeit', 'data-ruhig': true, style: farbe(w || { farbe: 'matcha' }) }, dauer, h('span', {}, 'Minuten')), e.dauer > T().VERGESSEN ? h('p', { class: 'leise' }, 'Die Uhr lief weiter. Wie lange war es ungefähr?') : null,
      h('div', { class: 'satz-liste' }, h('div', { class: 'leise' }, 'Geschaffte Sätze'), zeilen.map(zeile)),
      h('div', { class: 'feld' }, h('span', {}, 'Wie geht es dir jetzt, verglichen mit vorher?'), wahl), ui().feld('Notiz (wenn du magst)', notiz),
      ui().knoepfe('Speichern', ok, frisch ? null : h('button', { class: 'link', type: 'button', onclick: () => ui().sicher('Dieses Workout löschen?', 'Löschen', () => aendern((st, j) => T().verwerfen(st, e.id, j))) }, 'Löschen'))],
      frisch ? 'Geschafft!' : (w ? w.titel : 'Training') + ', ' + KU.zeit.datumLang(e.tag));
  }

  // --- Laufendes Workout ---
  const zwei = n => String(n).padStart(2, '0');
  const uhrText = ms => { const s = Math.max(0, Math.floor(ms / 1000)), std = Math.floor(s / 3600); return (std ? std + ':' + zwei(Math.floor(s / 60) % 60) : Math.floor(s / 60)) + ':' + zwei(s % 60); };
  function laufLeiste(e) {
    const zeit = h('strong', { class: 'lauf-zeit', role: 'timer' });
    const tick = () => { if (!zeit.isConnected && zeit.textContent) return clearInterval(uhr); zeit.textContent = uhrText(app().jetzt().getTime() - e.start); };
    clearInterval(uhr);
    tick();
    uhr = setInterval(tick, 1000);
    const beenden = () => {
      if (!Object.values(e.saetze || {}).some(Boolean)) return ui().sicher('Noch ist nichts abgehakt. Workout verwerfen?', 'Verwerfen', () => aendern((st, j) => T().verwerfen(st, e.id, j)));
      aendern((st, j) => T().beenden(st, e.id, j));
      malFenster(KU.stuecke.finde(app().state, e.id), true);
    };
    return h('div', { class: 'lauf-leiste' }, zeit, h('button', { class: 'knopf haupt', onclick: beenden }, 'Workout beenden'));
  }

  function zeile(u, i, e, tag) {
    const n = e ? (e.saetze || {})[u.id] || 0 : 0, v = T().vorher(app().state, u.id, tag), anders = v && v.gewicht && v.gewicht !== u.gewicht;
    const inhalt = [h('span', { class: 'ue-name' }, u.titel, anders || u.notiz ? h('small', {}, [u.notiz, anders ? 'zuletzt ' + v.gewicht : ''].filter(Boolean).join(' · ')) : null), h('span', { class: 'ue-wdh' }, u.saetze && u.wdh ? [String(u.saetze), h('i', {}, '×'), u.wdh] : T().satzText({ saetze: u.saetze, wdh: u.wdh })), h('span', { class: 'ue-kg' }, u.gewicht || '')];
    return e ? h('button', { class: 'ue' + (n ? ' voll' : ''), 'aria-pressed': String(!!n), onclick: () => aendern((st, j) => T().abhaken(st, e.id, u, j)) }, h('span', { class: 'ue-nr kreis' }, n ? '✓' : ''), inhalt)
      : h('button', { class: 'ue', title: 'Übung anpassen', onclick: () => uebungFenster(u) }, h('span', { class: 'ue-nr' }, String(i + 1)), inhalt);
  }

  function plan(s, w, heute, e) {
    const tage = T().tage(s, w.id), tag = e ? KU.zeit.wochentag(e.tag) : tage.includes(wtag) ? wtag : T().dran(s, heute, w.id), liste = T().fuerTag(s, tag, w.id);
    const fertig = e ? liste.filter(u => (e.saetze || {})[u.id]).length : 0;
    return h('div', { class: 'karte plan-karte' + (e ? ' laeuft-gerade' : ''), style: farbe(w) },
      h('div', { class: 'plan-kopf' }, h('h2', {}, w.titel), e ? h('span', { class: 'leise' }, fertig + ' von ' + liste.length) : w.id ? h('button', { class: 'link', onclick: () => workoutFenster(w) }, 'Ändern') : null),
      e ? laufLeiste(e) : tage.length > 1 ? ui().chips(TAGE.filter(([x]) => tage.includes(x)), x => x === tag, x => { wtag = x; app().zeichnen(); }, 'tage-chips') : null,
      h('div', { class: 'ue-liste' }, liste.map((u, i) => zeile(u, i, e, heute))),
      liste.length ? null : h('p', { class: 'leise' }, 'Noch keine Übungen.'),
      e ? null : h('div', { class: 'aktionen' }, liste.length ? h('button', { class: 'knopf haupt breit', onclick: () => { wtag = tag; aendern((st, j) => T().starten(st, heute, w.id, j)); root.scrollTo(0, 0); } }, 'Workout starten') : null, h('button', { class: 'link', onclick: () => neuFenster(w, tag) }, '＋ Übungen')));
  }

  function wahlKarte(s, w, an, heute) {
    const tage = T().tage(s, w.id), letzte = T().einheiten(s).find(x => (x.workout || '') === w.id), vor = letzte ? KU.zeit.abstand(letzte.tag, heute) : null;
    return h('button', { class: 'wo-karte', 'aria-pressed': String(an), style: farbe(w), onclick: () => { gewaehlt = w.id; wtag = null; app().zeichnen(); } },
      h('strong', {}, w.titel), tage.length ? h('span', {}, tage.map(kurz).join(', ')) : null,
      h('span', { class: 'wo-zuletzt' }, tage.includes(KU.zeit.wochentag(heute)) && vor !== 0 ? 'heute dran' : vor === null ? 'noch nie' : vor === 0 ? 'heute geschafft' : vor === 1 ? 'zuletzt gestern' : 'zuletzt vor ' + vor + ' Tagen'));
  }

  const wochenKarte = (s, heute) => ui().karte('Diese Woche', wochenReihe(s, heute));
  function wochenReihe(s, heute) {
    return h('div', { class: 'tr-woche' }, T().woche(s, heute).map(x => {
      const bild = x.gemacht.length ? x.gemacht.map(e => (T().workouts(s).find(w => w.id === (e.workout || '')) || { farbe: 'matcha' }).farbe) : [];
      return h('div', { class: 'tr-tag' + (x.tag === heute ? ' heute' : '') + (bild.length ? ' voll' : x.geplant.length ? ' geplant' : ''), style: bild.length ? { '--f': 'var(--' + bild[0] + ')' } : x.geplant.length ? { '--f': 'var(--' + x.geplant[0].farbe + ')' } : {} },
        h('span', {}, kurz(KU.zeit.wochentag(x.tag))), h('i', {}, bild.length ? '✓' : ''), h('small', {}, x.gemacht.some(e => e.dauer) ? x.gemacht.reduce((n, e) => n + (e.dauer || 0), 0) + ' Min' : ''));
    }));
  }

  function verlauf(s) {
    const alle = T().einheiten(s);
    if (!alle.length) return null;
    return ui().karte('Letzte Workouts', alle.slice(0, verlaufOffen ? 40 : 4).map(x => {
      const w = T().workouts(s).find(y => y.id === (x.workout || '')), n = (x.werte || []).reduce((a, y) => a + y.saetze, 0);
      return h('button', { class: 'einheit', onclick: () => malFenster(x) }, h('strong', {}, (w ? w.titel : 'Training') + (x.dauer ? ' · ' + x.dauer + ' Min' : '')),
        h('span', { class: 'leise' }, [KU.zeit.wochentagName(x.tag) + ', ' + KU.zeit.datumLang(x.tag), (x.werte || []).length + ' Übungen', n + ' Sätze'].join(' · ')),
        x.gefuehl === null || x.gefuehl === undefined ? null : h('span', { class: 'leise' }, DANACH[x.gefuehl]), x.notiz ? h('span', {}, x.notiz) : null);
    }), alle.length > 4 ? h('button', { class: 'link', onclick: () => { verlaufOffen = !verlaufOffen; app().zeichnen(); } }, verlaufOffen ? 'Weniger zeigen' : 'Frühere zeigen') : null);
  }

  const cm = n => String(n).replace('.', ',') + ' cm';
  function masseFenster() {
    const heute = app().heute(), tag = h('input', { type: 'date', value: heute, max: heute }), fehler = h('div', { class: 'fehler', 'aria-live': 'polite' });
    const f = Object.fromEntries(KU.masse.STELLEN.map(([id]) => [id, h('input', { type: 'text', inputmode: 'decimal', placeholder: 'cm' })]));
    // Was für diesen Tag schon da ist, steht drin und lässt sich ändern
    const fuellen = () => { const da = KU.masse.alle(app().state).find(x => x.tag === tag.value) || {}; for (const id in f) f[id].value = da[id] ? String(da[id]).replace('.', ',') : ''; };
    tag.addEventListener('change', fuellen);
    fuellen();
    oeffne([h('div', { class: 'feld-reihe' }, KU.masse.STELLEN.map(([id, name]) => ui().feld(name, f[id]))), h('p', { class: 'leise klein' }, 'In cm. Den Oberschenkel immer in der Mitte messen, dann lassen sich die Werte vergleichen.'), ui().feld('Gemessen am', tag), fehler,
      ui().knoepfe('Speichern', () => {
        const neu = KU.masse.speichern(app().state, tag.value, Object.fromEntries(Object.entries(f).map(([id, x]) => [id, x.value])), app().jetzt());
        if (!tag.value || tag.value > heute || neu === app().state) { fehler.textContent = 'Trag mindestens ein Maß in cm und einen Tag bis heute ein.'; return; }
        schliesse();
        aendern(() => neu);
      })], 'Deine Maße');
  }
  function masseKarte(s) {
    const l = KU.masse.alle(s);
    return ui().karte('Deine Maße', l.length ? [h('div', { class: 'masse' }, KU.masse.zeilen(s).filter(z => z.wert).map(z => h('div', {}, h('span', { class: 'leise' }, z.name), h('strong', {}, cm(z.wert)), z.anders === null ? null : h('small', { class: 'leise' }, z.anders ? (z.anders > 0 ? '+' : '−') + cm(Math.abs(z.anders)) : 'unverändert')))),
      h('p', { class: 'leise klein' }, 'Gemessen am ' + KU.zeit.datumLang(l[0].tag) + (l.length > 1 ? ', verglichen mit ' + KU.zeit.datumLang(l[l.length - 1].tag) : ''))] : null, h('button', { class: 'link', onclick: masseFenster }, l.length ? 'Neu messen' : '＋ Maße eintragen'));
  }

  function render(el) {
    const s = app().state, heute = app().heute(), alle = T().workouts(s), e = T().laufend(s), t = KU.zeit.wochentag(heute);
    const w = alle.find(x => x.id === (e ? e.workout || '' : gewaehlt)) || alle.find(x => T().tage(s, x.id).includes(t)) || alle[0] || null;
    const rechts = h('div', {});
    KU.uiSport.uebersicht(rechts);
    el.append(ui().kopf('Training', e ? null : h('button', { class: 'knopf', onclick: () => workoutFenster() }, '＋ Workout')));
    if (!w) { el.append(ui().spalten([ui().karte('Dein Plan', h('p', { class: 'leise' }, 'Leg ein Workout an und schreib die Übungen dazu. Danach tippst du nur noch auf „Workout starten“.'))], [masseKarte(s), rechts])); return; }
    if (!e && alle.length > 1) el.append(h('div', { class: 'wo-wahl' }, alle.map(x => wahlKarte(s, x, x === w, heute))));
    el.append(ui().spalten([plan(s, w, heute, e)], [e ? null : wochenKarte(s, heute), e ? null : verlauf(s), e ? null : masseKarte(s), e ? null : rechts]));
  }

  root.KU.uiTraining = { render, wochenReihe };
})(typeof globalThis !== 'undefined' ? globalThis : this);
