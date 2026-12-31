// Einträge mit dem Finger verschieben: Griff rechts in der Zeile halten und ziehen. Eine Kopie folgt dem Finger,
// eine Linie zeigt, wohin der Eintrag kommt; ein zugeklappter Block nimmt ihn am Ende auf. Nur tippen = Auswahl als Fenster.
(function (root) {
  const KU = root.KU;
  const { h } = KU.dom;
  const PUNKTE = '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><circle cx="9" cy="6" r="1.6"/><circle cx="15" cy="6" r="1.6"/><circle cx="9" cy="12" r="1.6"/><circle cx="15" cy="12" r="1.6"/><circle cx="9" cy="18" r="1.6"/><circle cx="15" cy="18" r="1.6"/></svg>';
  const SCHWELLE = 5;
  const RAND = 90;

  // ablegen(zeit, vor): vor = id des Eintrags darunter oder null (ans Ende). tippen: ohne Ziehen angetippt.
  function griff({ name, ablegen, tippen }) {
    let gezogen = false;
    return h('button', { class: 'griff', 'aria-label': name + ' verschieben', title: 'Halten und ziehen', html: PUNKTE,
      onpointerdown: ev => { ev.stopPropagation(); if (ev.button) return; gezogen = false; starte(ev, ablegen, () => { gezogen = true; }); },
      oncontextmenu: ev => ev.preventDefault(),
      onclick: ev => { ev.stopPropagation(); if (!gezogen) tippen(); gezogen = false; } });
  }

  function starte(ev, ablegen, beimZiehen) {
    const zeile = ev.currentTarget.closest('[data-id]');
    const karte = zeile.closest('.heute-blatt') || zeile.closest('.dein-tag');
    const gruppe = zeile.closest('[data-gruppe]').getAttribute('data-gruppe'); // „Will ich“ bleibt bei „Will ich“
    const finger = ev.pointerId;
    const startX = ev.clientX, startY = ev.clientY;
    const nebeneinander = karte.querySelectorAll('[data-spalte]').length > 1; // am Tablet liegen die Tageszeiten in Spalten
    let x = startX, y = startY, kopie = null, ziel = null, bild = 0;
    const linie = h('div', { class: 'zieh-linie' });

    function los() {
      beimZiehen();
      const r = zeile.getBoundingClientRect();
      kopie = zeile.cloneNode(true);
      kopie.classList.add('zieh-kopie');
      Object.assign(kopie.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px' });
      document.body.append(kopie);
      zeile.classList.add('gezogen');
      karte.classList.add('zieht');
      if (navigator.vibrate) navigator.vibrate(12);
      bild = requestAnimationFrame(rollen);
    }

    function suche() {
      const abstand = b => { const r = b.getBoundingClientRect(); return Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom)); };
      const block = [...karte.querySelectorAll('[data-block]')].filter(b => [null, gruppe].includes(b.getAttribute('data-nur'))).sort((a, b) => abstand(a) - abstand(b))[0];
      const liste = block.querySelector('[data-gruppe="' + gruppe + '"]');
      karte.querySelectorAll('.block.ziel').forEach(b => b.classList.remove('ziel'));
      block.classList.add('ziel');
      const zeilen = liste ? [...liste.querySelectorAll(':scope > [data-id]')].filter(z => z !== zeile && !z.hasAttribute('data-fertig')) : [];
      const vor = zeilen.find(z => { const r = z.getBoundingClientRect(); return y < r.top + r.height / 2; });
      if (!liste) linie.remove();
      else if (vor) vor.before(linie);
      else if (zeilen.length) zeilen[zeilen.length - 1].after(linie);
      else liste.prepend(linie);
      ziel = { zeit: block.getAttribute('data-block'), vor: vor ? vor.getAttribute('data-id') : null };
    }

    // Am oberen und unteren Rand rollt die Seite mit
    function rollen() {
      if (!zeile.isConnected) return ende(); // inzwischen neu gezeichnet (Abgleich)
      const weg = y < RAND ? -Math.ceil((RAND - y) / 8) : y > innerHeight - RAND - 40 ? Math.ceil((y - innerHeight + RAND + 40) / 8) : 0;
      if (weg) root.scrollBy(0, weg);
      kopie.style.transform = 'translate(' + (nebeneinander ? x - startX : 0) + 'px,' + (y - startY) + 'px)';
      suche();
      bild = requestAnimationFrame(rollen);
    }

    function bewegt(e) {
      if (e.pointerId !== finger) return;
      x = e.clientX; y = e.clientY;
      if (!kopie && Math.hypot(x - startX, y - startY) >= SCHWELLE) los();
    }
    function ende() {
      cancelAnimationFrame(bild);
      root.removeEventListener('pointermove', bewegt);
      root.removeEventListener('pointerup', losgelassen);
      root.removeEventListener('pointercancel', abbruch);
      root.removeEventListener('keydown', taste);
      if (!kopie) return;
      kopie.remove(); kopie = null;
      linie.remove();
      zeile.classList.remove('gezogen');
      karte.classList.remove('zieht');
      karte.querySelectorAll('.block.ziel').forEach(b => b.classList.remove('ziel'));
      // Der Klick nach dem Loslassen darf nichts abhaken
      const schlucken = e => { e.stopPropagation(); e.preventDefault(); };
      root.addEventListener('click', schlucken, true);
      setTimeout(() => root.removeEventListener('click', schlucken, true), 60);
    }
    function losgelassen(e) {
      if (e.pointerId !== finger) return;
      const zog = !!kopie && zeile.isConnected;
      y = e.clientY;
      if (zog) suche();
      ende();
      if (zog) ablegen(ziel.zeit, ziel.vor);
    }
    const abbruch = e => { if (e.pointerId === finger) ende(); };
    const taste = e => { if (e.key === 'Escape') ende(); };
    root.addEventListener('pointermove', bewegt);
    root.addEventListener('pointerup', losgelassen);
    root.addEventListener('pointercancel', abbruch);
    root.addEventListener('keydown', taste);
  }

  // --- Ganze Kästchen ---
  // Der kleine Balken oben in der Mitte: halten und ziehen, auch in die andere Spalte. ablegen(spalte, vor), tippen: ohne Ziehen
  function kastenGriff({ name, ablegen, tippen }) {
    let gezogen = false;
    return h('button', { class: 'kasten-griff', 'aria-label': '„' + name + '“ verschieben', title: 'Halten und ziehen',
      onpointerdown: ev => { if (ev.button) return; gezogen = false; zieheKasten(ev, ablegen, () => { gezogen = true; }); },
      oncontextmenu: ev => ev.preventDefault(),
      onclick: () => { if (!gezogen) tippen(); gezogen = false; } });
  }

  function zieheKasten(ev, ablegen, beimZiehen) {
    const kasten = ev.currentTarget.closest('[data-kasten]');
    const blatt = kasten.closest('.heute-blatt');
    const finger = ev.pointerId, startX = ev.clientX, startY = ev.clientY;
    const linie = h('div', { class: 'zieh-linie kasten-linie' });
    let x = startX, y = startY, kopie = null, ziel = null, bild = 0, links = 0, oben = 0;

    function los() {
      beimZiehen();
      const r = kasten.getBoundingClientRect();
      links = r.left; oben = r.top;
      kopie = kasten.cloneNode(true);
      kopie.classList.add('kasten-kopie');
      Object.assign(kopie.style, { left: links + 'px', top: oben + 'px', width: r.width + 'px' });
      document.body.append(kopie);
      kasten.classList.add('gezogen');
      blatt.classList.add('kasten-zieht');
      if (navigator.vibrate) navigator.vibrate(12);
      bild = requestAnimationFrame(rollen);
    }

    function suche() {
      // Zuerst zählt, was nebeneinander liegt, dann erst oben und unten
      const weit = s => { const r = s.getBoundingClientRect(); return Math.max(r.left - x, 0, x - r.right) * 1000 + Math.max(r.top - y, 0, y - r.bottom); };
      const spalte = [...blatt.querySelectorAll('[data-spalte]')].sort((a, b) => weit(a) - weit(b))[0];
      const andere = [...spalte.querySelectorAll(':scope > [data-kasten]')].filter(k => k !== kasten);
      const vor = andere.find(k => { const r = k.getBoundingClientRect(); return y < r.top + Math.min(r.height / 2, 90); });
      if (vor) vor.before(linie); else if (andere.length) andere[andere.length - 1].after(linie); else spalte.append(linie);
      ziel = { spalte: spalte.getAttribute('data-spalte'), vor: vor ? vor.getAttribute('data-kasten') : null };
    }

    function rollen() {
      if (!kasten.isConnected) return ende();
      const weg = y < RAND ? -Math.ceil((RAND - y) / 6) : y > innerHeight - RAND - 40 ? Math.ceil((y - innerHeight + RAND + 40) / 6) : 0;
      if (weg) root.scrollBy(0, weg);
      kopie.style.transform = 'translate(' + (x - startX) + 'px,' + (y - startY) + 'px)';
      suche();
      bild = requestAnimationFrame(rollen);
    }

    function bewegt(e) {
      if (e.pointerId !== finger) return;
      x = e.clientX; y = e.clientY;
      if (!kopie && Math.hypot(x - startX, y - startY) >= SCHWELLE) los();
    }
    function ende() {
      cancelAnimationFrame(bild);
      root.removeEventListener('pointermove', bewegt);
      root.removeEventListener('pointerup', losgelassen);
      root.removeEventListener('pointercancel', abbruch);
      root.removeEventListener('keydown', taste);
      if (!kopie) return;
      kopie.remove(); kopie = null;
      linie.remove();
      kasten.classList.remove('gezogen');
      blatt.classList.remove('kasten-zieht');
      const schlucken = e => { e.stopPropagation(); e.preventDefault(); };
      root.addEventListener('click', schlucken, true);
      setTimeout(() => root.removeEventListener('click', schlucken, true), 60);
    }
    function losgelassen(e) {
      if (e.pointerId !== finger) return;
      const zog = !!kopie && kasten.isConnected;
      x = e.clientX; y = e.clientY;
      if (zog) suche();
      ende();
      if (zog) ablegen(ziel.spalte, ziel.vor);
    }
    const abbruch = e => { if (e.pointerId === finger) ende(); };
    const taste = e => { if (e.key === 'Escape') ende(); };
    root.addEventListener('pointermove', bewegt);
    root.addEventListener('pointerup', losgelassen);
    root.addEventListener('pointercancel', abbruch);
    root.addEventListener('keydown', taste);
  }

  root.KU.uiZiehen = { griff, kastenGriff };
})(typeof globalThis !== 'undefined' ? globalThis : this);
