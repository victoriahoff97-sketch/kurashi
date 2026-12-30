// Serien: Staffeln und Folgen im Fenster antippen, auf der Filmseite steht, was gerade läuft.
(function (root) {
  const KU = root.KU;
  const { h, melde } = KU.dom;
  const app = () => KU.app;
  const S = () => KU.serien;
  const finde = id => KU.stuecke.finde(app().state, id);
  const setze = (id, felder) => app().aendern(st => KU.stuecke.speichern(st, Object.assign({ id }, felder), app().jetzt()).state);

  const hole = async adresse => { try { const a = await fetch(adresse, { referrerPolicy: 'no-referrer', credentials: 'omit' }); return a.ok ? await a.json() : null; } catch (e) { return null; } };
  // Staffeln aus dem Serienverzeichnis, höchstens einmal in der Woche; was von Hand eingetragen ist, bleibt. true, wenn sich etwas geändert hat
  async function nachsehen(f) {
    const heute = app().heute();
    if (f.eigene || !navigator.onLine || (f.staffelnStand && KU.zeit.abstand(f.staffelnStand, heute) < S().FRISCH)) return false;
    let id = f.tvmaze;
    if (!id) {
      const l = [...(await KU.uiTeilen.seriensuche(f.titel) || []), ...(f.original && f.original !== f.titel ? await KU.uiTeilen.seriensuche(f.original) || [] : [])], t = KU.teilen.serie(f, l);
      id = t && t.tvmaze;
    }
    const folgen = id && await hole(S().folgenadresse(id)), da = finde(f.id);
    if (!folgen || !da || da.eigene) return false;
    const staffeln = S().ausFolgen(folgen, heute);
    app().still(st => KU.stuecke.speichern(st, Object.assign({ id: f.id, tvmaze: id, staffelnStand: heute }, staffeln.length ? { staffeln } : {}), app().jetzt()).state);
    return true;
  }

  function weiter(id) {
    const f = finde(id), n = S().naechste(f);
    if (!n) return;
    setze(id, { bis: n });
    const neu = finde(id);
    melde(S().stand(neu).fertig ? 'Alle Folgen gesehen, die es gibt.' : 'Staffel ' + n.staffel + ', Folge ' + n.folge);
  }

  // Im Fenster der Serie
  function block(id) {
    const el = h('div', { class: 'feld serie-stand' });
    let offen = null, sucht = true;
    const zeigen = () => {
      const f = finde(id);
      if (!f) return;
      const l = f.staffeln || [], st = S().stand(f), n = S().naechste(f), nr = l.some(s => s.nr === offen) ? offen : n && l.some(s => s.nr === n.staffel) ? n.staffel : l.length ? l[l.length - 1].nr : null, s = l.find(x => x.nr === nr);
      const tun = felder => { setze(id, felder); zeigen(); };
      const voll = s && S().gesehenBis(f, s.nr, s.folgen);
      const dazu = h('button', { type: 'button', class: 'link', onclick: () => {
        const zahl = h('input', { type: 'number', inputmode: 'numeric', min: '1', max: '400', placeholder: 'Wie viele Folgen?', 'aria-label': 'Wie viele Folgen hat die Staffel?' });
        const ok = () => { const z = Math.round(Number(zahl.value)); if (!(z > 0 && z <= 400)) return zahl.focus(); offen = null; tun({ staffeln: S().staffelDazu(finde(id), z), eigene: true }); };
        zahl.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); ok(); } });
        dazu.replaceWith(h('div', { class: 'dazu-feld' }, zahl, h('button', { type: 'button', class: 'ziel-plus', 'aria-label': 'Staffel hinzufügen', onclick: ok }, '＋')));
        zahl.focus();
      } }, '＋ Staffel ' + (S().staffelDazu(f, 1).pop().nr));
      el.replaceChildren(h('span', {}, 'Wie weit bist du?'),
        h('div', { class: 'serie-oben' }, h('strong', {}, st.text || 'Noch nicht angefangen'), n && l.length ? h('button', { type: 'button', class: 'pille klein', onclick: () => { offen = null; tun({ bis: n }); } }, '＋1 Folge') : null),
        l.length ? h('div', { class: 'balken' }, h('div', { style: { width: st.gesehen / st.von * 100 + '%', background: 'var(--matcha)' } })) : '',
        l.length > 1 ? KU.uiSeiten.chips(l.map(x => [x.nr, 'Staffel ' + x.nr + (S().gesehenBis(f, x.nr, x.folgen) ? ' ✓' : '')]), w => w === nr, w => { offen = w; zeigen(); }, 'serie-staffeln') : '',
        s ? h('div', { class: 'folgen', role: 'group', 'aria-label': 'Folgen der Staffel ' + s.nr }, Array.from({ length: s.folgen }, (_, i) => h('button', { type: 'button', class: S().gesehenBis(f, s.nr, i + 1) ? 'an' : '', 'aria-pressed': String(S().gesehenBis(f, s.nr, i + 1)), 'aria-label': 'Bis Folge ' + (i + 1) + ' gesehen', onclick: () => { offen = s.nr; tun({ bis: S().tippen(f, s.nr, i + 1) }); } }, String(i + 1)))) : h('p', { class: 'leise' }, sucht ? 'Ich sehe nach, wie viele Staffeln es gibt …' : 'Dazu habe ich keine Staffeln gefunden. Trag sie selbst ein.'),
        h('div', { class: 'serie-unten' }, s && !voll ? h('button', { type: 'button', class: 'link', onclick: () => { offen = null; tun({ bis: { staffel: s.nr, folge: s.folgen } }); } }, 'Staffel ' + s.nr + ' ganz gesehen') : null, !l.length && sucht ? null : f.eigene || !l.length ? dazu : null, f.bis ? h('button', { type: 'button', class: 'link', onclick: () => { offen = null; tun({ bis: null }); } }, 'Von vorn') : null));
    };
    zeigen();
    nachsehen(finde(id)).then(() => { sucht = false; if (el.isConnected && !el.querySelector('input')) zeigen(); });
    return el;
  }

  // Auf der Filmseite: angefangene Serien, mit einem Tipp weiter
  function dabei(liste, oeffnen) {
    return liste.length ? KU.uiSeiten.karte('Ich schaue gerade', h('div', { class: 'serien-dabei' }, liste.map(f => {
      const st = S().stand(f), n = S().naechste(f);
      return h('div', { class: 'serie-zeile' }, h('button', { class: 'serie-bild', 'aria-label': f.titel, onclick: () => oeffnen(f) }, KU.uiCover.cover(f)),
        h('div', {}, h('button', { class: 'plan-titel', onclick: () => oeffnen(f) }, f.titel, h('small', {}, st.text + (st.von ? ' · ' + st.gesehen + ' von ' + st.von : ''))), st.von ? h('div', { class: 'balken' }, h('div', { style: { width: st.gesehen / st.von * 100 + '%', background: 'var(--matcha)' } })) : null),
        n ? h('button', { class: 'pille klein', 'aria-label': f.titel + ': eine Folge weiter', onclick: () => weiter(f.id) }, '＋1 Folge') : h('span', { class: 'leise' }, 'alles gesehen'));
    }))) : null;
  }

  root.KU.uiSerien = { block, dabei };
})(typeof globalThis !== 'undefined' ? globalThis : this);
