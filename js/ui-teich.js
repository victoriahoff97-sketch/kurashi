// Der lebendige Teich hinter der Seite: Kois schwimmen, kommen beim Tippen aufs Wasser, und bei der Atemübung öffnet sich eine Seerose.
// Am Handy liegt er oben auf der Heute-Seite, am Tablet hinter allem. Er ruht, sobald man ihn nicht sieht, und läuft ohne Berührung sparsamer.
(function (root) {
  const KU = root.KU;
  const T = KU.teich;
  const zufall = Math.random;
  const ARTEN = [['kohaku', 5], ['gold', 9], ['sanke', 12], ['tancho', 3], ['showa', 8], ['kohaku', 31], ['asagi', 4], ['gold', 17], ['kohaku', 44], ['sanke', 27], ['tancho', 6], ['showa', 21]];
  const SCHMAL = 900; // darunter Handy-Ansicht, wie in app.css
  let cv, c, W = 0, H = 0, q = 1, laenge = 0, grund, netz, dunkel, pflanzen = [], fische = [], ringe = [], ruf = null, zeit = 0;
  let wieViele = 6, tageszeit = 'tag', atem = null, atemZiel = null, seerose = null, rosenR = 0, beruehrt = 0, still = false;

  const leinwand = (w, h) => { const k = document.createElement('canvas'); k.width = Math.max(1, Math.round(w)); k.height = Math.max(1, Math.round(h)); return k; };
  const hell = () => document.documentElement.dataset.aussehen === 'hell';
  const schmal = () => innerWidth < SCHMAL && atem === null;
  const aufHeute = () => document.body.dataset.seite === 'heute' && atem === null;
  const FREI = 0.3; // am Tablet gehört auf Heute das obere knappe Drittel den Kois, darunter stehen die Kästchen
  const dreh = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

  // --- Aufbau ---
  const wasserBilder = new Map(); // fertig gemaltes Wasser, damit die Atemübung ohne Warten auf- und zugeht
  function wasser() {
    const schluessel = [Math.round(W), Math.round(H), hell(), schmal()].join();
    if (!wasserBilder.has(schluessel)) {
      if (wasserBilder.size > 3) wasserBilder.clear();
      const fein = schmal() ? 1.5 : 1;
      const g = leinwand(W * q * 0.7, H * q * 0.7), n = leinwand(W * 0.9, H * 0.9);
      T.wasser(g.getContext('2d'), g.width, g.height, { fein: fein / q / 0.7 * 1.1, hell: hell() });
      T.wasser(n.getContext('2d'), n.width, n.height, { fein, hell: hell(), nurNetz: true });
      wasserBilder.set(schluessel, [g, n]);
    }
    [grund, netz] = wasserBilder.get(schluessel);
  }

  function rose(r, farbe, offen) {
    const k = leinwand(r * 2.5 * q, r * 2.5 * q), g = k.getContext('2d');
    g.scale(q, q);
    T.bluete(g, r * 1.25, r * 1.25, r, 2, farbe, offen);
    return k;
  }

  function pflanze() {
    pflanzen = [];
    const m = Math.min(W, H);
    const klein = schmal() ? 0.86 : 1; // am Handy etwas kleiner, dann ist mehr Wasser für die Kois frei
    const dazu = (k, x, y, r) => pflanzen.push({ k, x, y, r, ph: zufall() * 6, stoss: 0 });
    const blatt = (x, y, r0, winkel, nr) => { const r = r0 * klein; const k = leinwand(r * 2.6 * q, r * 2.6 * q), g = k.getContext('2d'); g.scale(q, q); T.blatt(g, r * 1.3, r * 1.3, r, winkel, nr); dazu(k, x, y, r * 1.3); };
    const bluete = (x, y, r, farbe) => dazu(rose(r * klein, farbe, 1), x, y, r * klein * 1.25);
    if (atem !== null) {
      blatt(W * 0.97, H * 0.06, m * 0.15, 2.4, 1); blatt(W * 0.03, H * 0.94, m * 0.17, 5, 7); blatt(W * 0.03 + m * 0.2, H * 1.01, m * 0.09, 4.2, 4); blatt(W * 0.98, H * 0.95, m * 0.14, 3.4, 3);
      bluete(W * 0.03 + m * 0.1, H * 0.9, m * 0.075, T.ROSA); bluete(W * 0.98 - m * 0.1, H * 0.95, m * 0.06, T.CREME);
    } else if (schmal()) {
      blatt(W * 0.95, H * 0.62, 33, 3.6, 1); blatt(W * 0.84, H * 0.79, 25, 4.4, 2); blatt(W * 0.985, H * 0.83, 21, 2.9, 8); blatt(W * 0.02, H * 0.72, 28, 0.4, 3); blatt(W * 0.115, H * 0.82, 18, 5.6, 6);
      blatt(W * 0.03, H * 0.47, 13, 1, 11); blatt(W * 0.46, H * 0.81, 16, 4.9, 9); blatt(W * 0.53, H * 0.775, 11, 0.7, 12); blatt(W * 0.99, H * 0.4, 14, 2.6, 13);
      bluete(W * 0.8, H * 0.71, 18, T.ROSA); bluete(W * 0.06, H * 0.745, 15, T.CREME); bluete(W * 0.475, H * 0.785, 10, T.ROSA); bluete(W * 0.965, H * 0.8, 11, T.CREME);
    } else {
      blatt(W * 0.4, H * 0.27, m * 0.07, 0.9, 5); blatt(W * 0.455, H * 0.295, m * 0.05, 5.1, 8); bluete(W * 0.425, H * 0.25, m * 0.042, T.ROSA);
      blatt(W * 0.985, H * 0.27, m * 0.08, 3.1, 12);
      blatt(W * 0.655, H * 0.02, m * 0.115, 1.9, 1); blatt(W * 0.565, -H * 0.005, m * 0.075, 1.2, 2); blatt(W * 0.64, H * 0.93, m * 0.13, 4.1, 3); blatt(W * 0.545, H * 0.99, m * 0.085, 5.4, 4); blatt(W * 0.7, H, m * 0.07, 0.6, 6);
      blatt(W * 0.95, H * 0.95, m * 0.13, 3.7, 7); blatt(W * 0.86, H, m * 0.075, 4.6, 9);
      bluete(W * 0.61, H * 0.075, m * 0.05, T.CREME); bluete(W * 0.6, H * 0.88, m * 0.07, T.ROSA); bluete(W * 0.9, H * 0.915, m * 0.055, T.CREME);
    }
  }

  function fisch(i, vonLinks) {
    const [art, nr] = ARTEN[i % ARTEN.length], L = laenge * (0.82 + ((i * 37) % 30) / 100);
    const f = { b: T.koi(L * q, art, nr, i % 3 === 1 ? 0.2 : 0.06), L, x: W * (0.1 + 0.8 * ((i * 0.618) % 1)), y: H * (schmal() || !aufHeute() ? 0.42 + 0.36 * zufall() : 0.08 + 0.18 * zufall()), w: zufall() * 6.28, v: 12, ph: zufall() * 6, bieg: 0, dw: 0, z: zufall() * 99, nr: i };
    if (vonLinks) Object.assign(f, { x: -L, y: H * (schmal() || !aufHeute() ? 0.5 + 0.2 * zufall() : 0.12 + 0.12 * zufall()), w: 0, eile: 1.6 });
    return f;
  }

  const anzahl = () => (atem === null ? wieViele : Math.min(4, wieViele)); // beim Atmen wenige, damit es ruhig bleibt

  function bauen() {
    const r = cv.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) { W = H = 0; return; }
    W = r.width; H = r.height;
    q = Math.min(devicePixelRatio || 1, 1.6);
    cv.width = Math.round(W * q); cv.height = Math.round(H * q);
    laenge = schmal() ? 58 : Math.min(130, Math.max(W, H) * 0.1);
    wasser();
    pflanze();
    fische = Array.from({ length: anzahl() }, (_, i) => fisch(i));
    seerose = null;
    if (atem !== null) {
      const n = Math.min(W, H) * 0.2;
      rosenR = n * 1.25;
      seerose = T.lebendigeBluete(n, q, 2);
    }
    if (still) bild(16);
  }

  // --- Schwimmen ---
  function schwimme(f, d) {
    f.z += d;
    const k = Math.max(0.5, f.L / 200), klein = schmal();
    let v = atem !== null ? 9 : 17;
    // Am Handy schwimmen sie unter der Schrift, sonst überall. Jeder hat sein eigenes nächstes Ziel, so verteilen sie sich
    const rand = f.L * 0.7, oben = klein ? H * 0.33 : rand * 0.7, unten = klein ? H * 0.78 : aufHeute() ? H * FREI - f.L * 0.12 : H - rand * 0.7;
    f.bis = (f.bis || 0) - d;
    if (f.bis <= 0 || Math.hypot(f.zx - f.x, f.zy - f.y) < f.L * 0.6) Object.assign(f, { zx: rand + zufall() * (W - 2 * rand), zy: oben + zufall() * (unten - oben), bis: 9 + zufall() * 14 });
    let ziel = f.w + dreh(f.w, Math.atan2(f.zy - f.y, f.zx - f.x)) * 0.45 + Math.sin(f.z * 0.5 + f.nr * 2) * 0.35;
    if (f.x < rand || f.x > W - rand || f.y < oben || f.y > unten) ziel = Math.atan2(f.zy - f.y, f.zx - f.x);
    if (ruf && !f.geht) {
      const dx = ruf.x - f.x, dy = ruf.y - f.y, weit = Math.hypot(dx, dy);
      if (f.schreck > 0) { f.schreck -= d; ziel = Math.atan2(-dy, -dx); v = 150; } // erst huschen sie weg, dann siegt die Neugier
      else if (ruf.t < 6 && weit > f.L * 0.62) { ziel = Math.atan2(dy, dx); v = Math.min(105, 28 + weit / k * 0.32); }
      else if (ruf.t < 6) { ziel = Math.atan2(dy, dx) + 1.45; v = 20; }
    }
    if (atem !== null && !ruf) { // ruhige Kreise um die Seerose
      const dx = W / 2 - f.x, dy = H * 0.47 - f.y;
      ziel = Math.atan2(dy, dx) + (Math.hypot(dx, dy) > Math.min(W, H) * 0.36 ? 0.9 : 1.9) * (f.nr % 2 ? 1 : -1);
      v = 15;
    }
    for (const o of fische) if (o !== f) {
      const dx = f.x - o.x, dy = f.y - o.y, weit = Math.hypot(dx, dy);
      if (weit < f.L) ziel += dreh(ziel, Math.atan2(dy, dx)) * 0.7 * (1 - weit / f.L);
    }
    if (f.geht) { ziel = 0; v = 110; }
    if (f.eile > 0) { f.eile -= d; ziel = 0; v = 110; }
    const lenken = Math.max(-1.5, Math.min(1.5, dreh(f.w, ziel) * 1.3)) * Math.min(1.6, 0.45 + f.v / 60);
    f.dw += (lenken - f.dw) * Math.min(1, d * 3);
    f.w += f.dw * d;
    f.v += (v - f.v) * Math.min(1, d * (v > f.v ? 2.4 : 0.9));
    f.x += Math.cos(f.w) * f.v * k * d;
    f.y += Math.sin(f.w) * f.v * k * d;
    f.ph += d * (1.7 + f.v * 0.062);
    f.bieg += (f.dw * 0.62 - f.bieg) * Math.min(1, d * 3);
  }

  // Alle Schatten erst deckend auf eine eigene kleine Fläche, dann einmal durchscheinend: sonst gäbe es Streifen, wo sich Scheiben überlappen
  function maleSchatten(reihe) {
    const w = Math.ceil(W / 2), h = Math.ceil(H / 2);
    if (!dunkel || dunkel.width !== w || dunkel.height !== h) dunkel = leinwand(w, h);
    const g = dunkel.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, w, h);
    for (const f of reihe) maleFisch(g, 0.5, f, true);
    c.globalAlpha = hell() ? 0.3 : 0.55;
    c.drawImage(dunkel, 0, 0, W, H);
    c.globalAlpha = 1;
  }

  // Der gerade Koi in Scheiben, jede ein wenig weiter gedreht: so schlängelt er sich
  function maleFisch(c, m0, f, nurSchatten) {
    const { b, L } = f, N = L < 110 ? 30 : 46, l = L * 1.32 / N, breite = L * 0.52, s0 = b.S + b.L * 0.5, A = 0.2 + Math.min(0.3, f.v * 0.0032);
    let x = f.x + Math.cos(f.w) * L * 0.42, y = f.y + Math.sin(f.w) * L * 0.42;
    for (let i = -1; i < N; i++) {
      const m = Math.max(0, i * 1.32 / N), w = f.w - f.bieg * m * 1.15 + Math.sin(f.ph - m * 3.6) * A * (0.12 + m * m * 0.95), cs = Math.cos(w), sn = Math.sin(w);
      c.setTransform(cs * m0, sn * m0, -sn * m0, cs * m0, (nurSchatten ? x + L * 0.07 : x) * m0, (nurSchatten ? y + L * 0.13 : y) * m0);
      c.drawImage(nurSchatten ? b.schatten : b.bild, s0 - (i + 1) * l * q - 0.6, b.S - breite * q / 2, l * q + 1.2, breite * q, -l - 0.6 / q, -breite / 2, l + 1.2 / q, breite);
      x -= cs * l; y -= sn * l;
    }
    c.setTransform(m0, 0, 0, m0, 0, 0);
  }

  const TOENUNG = { morgen: 'rgba(255,206,140,.07)', abend: 'rgba(120,42,40,.2)', nacht: 'rgba(3,8,30,.42)' };
  function bild(ms) {
    if (!W) return;
    const d = Math.min(0.07, ms / 1000);
    zeit += d;
    c.setTransform(q, 0, 0, q, 0, 0);
    c.globalAlpha = 1;
    c.drawImage(grund, 0, 0, W, H);
    if (ruf) { ruf.t += d; if (ruf.t > 7) ruf = null; }
    for (const f of fische) schwimme(f, d);
    fische = fische.filter(f => !(f.geht && f.x > W + f.L));
    const tief = f => (f.nr % 3 === 1 ? 0 : 1), reihe = [...fische].sort((a, b) => tief(a) - tief(b));
    maleSchatten(reihe);
    for (const f of reihe) maleFisch(c, q, f, false);
    // Zwei Lichtnetze wandern gegeneinander übers Wasser
    const p = 50;
    c.globalCompositeOperation = 'screen';
    c.globalAlpha = hell() ? 0.5 : 0.34;
    c.drawImage(netz, -p + Math.sin(zeit * 0.11) * p, -p + Math.cos(zeit * 0.09) * p, W + 2 * p, H + 2 * p);
    c.globalAlpha *= 0.6;
    c.save(); c.translate(W, H); c.scale(-1, -1);
    c.drawImage(netz, -p + Math.cos(zeit * 0.13) * p, -p + Math.sin(zeit * 0.1) * p, W + 2 * p, H + 2 * p);
    c.restore();
    c.globalCompositeOperation = 'source-over';
    c.globalAlpha = 1;
    for (const r of ringe) {
      r.t += d;
      for (let i = 0; i < 4; i++) {
        const t = r.t - i * 0.24, a = Math.max(0, 1 - t / 2.8), ra = t * (schmal() ? 70 : 105);
        if (t <= 0 || !a) continue;
        for (const [o, farbe] of [[0, '225,245,225'], [3, '3,22,20']]) {
          c.beginPath(); c.ellipse(r.x, r.y + o * 0.5, Math.max(0.1, ra - o), Math.max(0.1, (ra - o) * 0.95), 0, 0, 7);
          c.strokeStyle = 'rgba(' + farbe + ',' + a * a * 0.5 + ')'; c.lineWidth = 2.4 * a + 0.4; c.stroke();
        }
      }
    }
    ringe = ringe.filter(r => r.t < 4);
    for (const b of pflanzen) {
      b.stoss = Math.max(0, b.stoss - d * 0.35);
      const s = 1 + Math.sin(zeit * 5 + b.ph) * 0.018 * b.stoss;
      c.save();
      c.translate(b.x + Math.sin(zeit * 0.4 + b.ph) * 2, b.y + Math.cos(zeit * 0.33 + b.ph) * 2);
      c.rotate(Math.sin(zeit * 0.5 + b.ph) * 0.012 + Math.sin(zeit * 5) * 0.045 * b.stoss);
      c.scale(s, s);
      c.drawImage(b.k, -b.r, -b.r, b.r * 2, b.r * 2);
      c.restore();
    }
    if (TOENUNG[tageszeit] && !hell()) { c.fillStyle = TOENUNG[tageszeit]; c.fillRect(0, 0, W, H); }
    if (atem !== null) { atemFolgen(d); maleRose(); }
  }

  // In jedem Bild neu gefragt, wie weit die Seerose gerade offen ist. Sprünge (Neustart, geschafft) gleitet sie in Ruhe nach
  function atemFolgen(d) {
    const ziel = typeof atemZiel === 'function' ? atemZiel() : atemZiel, weit = d * 0.9;
    atem += Math.max(-weit, Math.min(weit, ziel - atem));
  }

  function maleRose() {
    c.fillStyle = 'rgba(4,20,18,.3)';
    c.fillRect(0, 0, W, H);
    const x = W / 2, y = H * 0.47;
    for (let i = 1; i <= 3; i++) {
      c.beginPath(); c.arc(x, y, rosenR * (0.55 + atem * 0.42 + i * 0.16 * atem), 0, 7);
      c.strokeStyle = 'rgba(240,200,210,' + 0.2 * atem / i + ')'; c.lineWidth = 1.5; c.stroke();
    }
    const s = 0.86 + 0.14 * atem;
    c.save(); c.translate(x, y); c.scale(s, s);
    seerose(c, 0, 0, atem);
    c.restore();
  }

  // --- Lauf ---
  let zuletzt = 0;
  const sichtbar = () => !document.hidden && W > 0 && (atem !== null || !schmal() || scrollY < H * 0.8) && getComputedStyle(cv).display !== 'none' && !(atem === null && document.querySelector('.fenster-hg'));
  function lauf() {
    if (!sichtbar()) { zuletzt = performance.now(); setTimeout(lauf, 400); return; }
    const jetzt = performance.now();
    // Nach einer halben Minute ohne Berührung halb so viele Bilder: schont den Akku
    const takt = atem !== null ? 0 : jetzt - beruehrt < 30000 ? 31 : 62; // beim Atmen so flüssig, wie es das Gerät kann
    if (still ? atem !== null && jetzt - zuletzt >= takt : jetzt - zuletzt >= takt) { bild(jetzt - zuletzt); zuletzt = jetzt; }
    requestAnimationFrame(lauf);
  }

  const GETIPPT = 'kurashi-teich-getippt';
  function hinweis() {
    const el = document.getElementById('teich-hinweis');
    let war = null;
    try { war = KU.ablage.ort().getItem(GETIPPT); } catch (e) { /* dann steht der Hinweis eben da */ }
    if (el) el.hidden = !!war;
  }

  function tippen(ev) {
    const r = cv.getBoundingClientRect(), x = ev.clientX - r.left, y = ev.clientY - r.top;
    beruehrt = performance.now();
    ringe.push({ x, y, t: 0 });
    ruf = { x, y, t: 0 };
    for (const b of pflanzen) b.stoss = Math.max(b.stoss, 1 - Math.hypot(b.x - x, b.y - y) / (schmal() ? 220 : 420));
    for (const f of fische) f.schreck = Math.hypot(f.x - x, f.y - y) < f.L * 0.8 ? 0.5 : 0;
    try { KU.ablage.ort().setItem(GETIPPT, '1'); } catch (e) { /* nicht schlimm */ }
    hinweis();
    if (still) bild(16);
  }

  function start() {
    cv = document.getElementById('teich');
    c = cv && cv.getContext && cv.getContext('2d');
    if (!c) return;
    still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    cv.addEventListener('pointerdown', tippen);
    addEventListener('pointerdown', () => { beruehrt = performance.now(); }, { passive: true });
    new ResizeObserver(() => { const r = cv.getBoundingClientRect(); if (Math.abs(r.width - W) > 2 || Math.abs(r.height - H) > 60) bauen(); }).observe(cv);
    hinweis();
    lauf();
  }

  // geschafft: so viele Gewohnheiten sind heute abgehakt; ein Koi schwimmt dazu oder verabschiedet sich
  function stand(geschafft, stunde) {
    tageszeit = T.licht(stunde);
    if (!c) return;
    wieViele = T.zahl(geschafft, innerWidth < SCHMAL);
    if (!W) return;
    const n = anzahl();
    const da = fische.filter(f => !f.geht);
    for (let i = da.length; i < n; i++) fische.push(fisch(i, true));
    for (const f of da.slice(n)) f.geht = true;
    if (still) bild(16);
  }

  // offen: 0…1 = so weit ist die Seerose auf, oder eine Funktion, die das für jeden Augenblick sagt; null = Atemübung vorbei
  function atmen(offen) {
    const wechsel = (atem === null) !== (offen === null);
    atemZiel = offen;
    if (!wechsel) return;
    atem = offen === null ? null : 0;
    ruf = null;
    document.body.classList.toggle('atmet', offen !== null);
    if (c) bauen();
  }

  root.KU.uiTeich = { start, stand, atmen, neu: () => { if (c) bauen(); }, bild };
})(typeof globalThis !== 'undefined' ? globalThis : this);
