// Der Teich von oben: malt Wasser, Kois, Seerosenblätter und Blüten auf Leinwände. Bewegt wird hier nichts, das macht ui-teich.js.
(function (root) {
  // Wie viele Kois: jede geschaffte Gewohnheit bringt einen dazu. Am Handy sind sie kleiner, dafür mehr.
  const zahl = (fertig, schmal) => (schmal ? Math.min(13, 7 + fertig) : Math.min(9, 4 + fertig));
  const licht = stunde => (stunde < 4 || stunde >= 21 ? 'nacht' : stunde < 11 ? 'morgen' : stunde < 17 ? 'tag' : 'abend');

  const rnd = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const mix = (a, b, t) => a + (b - a) * t, cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), sm = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); };
  function rauschen(seed) {
    const r = rnd(seed), g = new Float32Array(65536); for (let i = 0; i < g.length; i++) g[i] = r();
    const at = (x, y) => g[((y & 255) << 8) | (x & 255)];
    return (x, y) => { const xi = Math.floor(x), yi = Math.floor(y); let u = x - xi, v = y - yi; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); return mix(mix(at(xi, yi), at(xi + 1, yi), u), mix(at(xi, yi + 1), at(xi + 1, yi + 1), u), v); };
  }
  // fein: größer = von weiter oben gesehen. nurNetz: nur die Lichtlinien, durchsichtig
  function wasser(c, W, H, { fein = 1, hell = false, nurNetz = false } = {}) {
    const mitte = [.5, .25];
    const w = Math.round(W / 2), h = Math.round(H / 2), k = document.createElement('canvas'); k.width = w; k.height = h;
    const x = k.getContext('2d'), img = x.createImageData(w, h), n = rauschen(7), m = rauschen(21), d = img.data;
    const fbm = (f, a, b) => f(a, b) * .5 + f(a * 2.1, b * 2.1) * .28 + f(a * 4.3, b * 4.3) * .14 + f(a * 8.7, b * 8.7) * .08;
    const s = 2 / 900 * 6 * fein;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const px = i * s, py = j * s;
      const qx = fbm(n, px * .8, py * .8), qy = fbm(m, px * .8 + 9, py * .8 + 3);
      const tief = fbm(n, px * .45 + qx * 1.4, py * .45 + qy * 1.4);
      // Lichtnetz: schmale Grate verzerrten Rauschens
      const a = 1 - Math.abs(2 * n(px * 2.3 + qx * 3.4, py * 2.3 + qy * 3.4) - 1), b = 1 - Math.abs(2 * m(px * 3.7 + qy * 3, py * 3.7 + qx * 3) - 1);
      const netz = Math.pow(a, 14) * .7 + Math.pow(b, 18) * .45 + Math.pow(a * b, 6) * .5;
      // Kies am Grund, weich
      const kies = fbm(m, px * 9 + qx, py * 9 + qy) - .5;
      const l = sm(1.15, .05, Math.hypot(i / w - mitte[0], (j / h - mitte[1]) * H / W));
      const v = Math.pow(tief, 1.25);
      let R = hell ? mix(84, 158, v) : mix(7, 40, v), G = hell ? mix(148, 204, v) : mix(30, 82, v), B = hell ? mix(134, 186, v) : mix(31, 66, v);
      R += kies * 26 * (.4 + l); G += kies * 28 * (.4 + l); B += kies * 18 * (.4 + l);
      const e = hell ? .9 + l * .2 : .5 + l * .95; R *= e; G *= e; B *= e;
      if (nurNetz) { const p = (j * w + i) * 4; d[p] = hell ? 255 : 196; d[p + 1] = hell ? 255 : 226; d[p + 2] = hell ? 240 : 178; d[p + 3] = Math.min(150, netz * 128); continue; }
      const o = (j * w + i) * 4; d[o] = R; d[o + 1] = G; d[o + 2] = B; d[o + 3] = 255;
    }
    x.putImageData(img, 0, 0); c.imageSmoothingQuality = 'high'; c.drawImage(k, 0, 0, W, H);
  }
  const BREIT = [[0, .02], [.03, .34], [.08, .62], [.16, .86], [.28, 1], [.42, .97], [.58, .78], [.74, .5], [.88, .27], [1, .19]];
  const breite = t => { for (let i = 1; i < BREIT.length; i++) if (t <= BREIT[i][0]) { const a = BREIT[i - 1], b = BREIT[i], u = (t - a[0]) / (b[0] - a[0]); return mix(a[1], b[1], u * u * (3 - 2 * u) * .35 + u * .65); } return .19; };
  const ART = {
    kohaku: { leib: ['#fffaf0', '#e9dcc6'], fleck: ['#e4532a', '#b9321a'] }, sanke: { leib: ['#fffaf0', '#e6dac6'], fleck: ['#e0502b', '#b02f1b'], punkt: '#23211f' },
    gold: { leib: ['#ffd98a', '#d8942f'], fleck: ['#f0a73a', '#c97a1c'] }, tancho: { leib: ['#fffdf6', '#e8dfce'], stirn: '#d93f25' },
    asagi: { leib: ['#b9cbd6', '#6f8ba0'], fleck: ['#d8794a', '#b0552c'], netz: true }, showa: { leib: ['#f7ead8', '#d9c7ae'], fleck: ['#dd4a25', '#a92e17'], punkt: '#1c1b1d', viel: true },
  };
  // Ein gerader Koi, Kopf rechts, mit eigenem Schatten; gebogen wird er erst beim Schwimmen
  function koi(L, art, seed, tiefe = 0) {
    const winkel = 0, bieg = 0;
    const r = rnd(seed), A = ART[art], N = 60, P = []; let x = 0, y = 0, a = Math.PI;
    for (let i = 0; i <= N; i++) { const t = i / N; P.push([x, y, a]); const da = bieg * Math.sin(t * Math.PI * 1.35 + .25) * 1.5 / N * 1.6; a += da * (0.4 + t); x += Math.cos(a) * L / N; y += Math.sin(a) * L / N; }
    const B = L * .118, seite = (t, v) => { const i = cl(t) * N, k = Math.min(N - 1, Math.floor(i)), u = i - k, p = P[k], q = P[k + 1], w = mix(p[2], q[2], u); return [mix(p[0], q[0], u) - Math.sin(w) * v, mix(p[1], q[1], u) + Math.cos(w) * v, w]; };
    const umriss = (g, f = 1) => { g.beginPath(); for (let i = 0; i <= N; i++) { const p = seite(i / N, B * breite(i / N) * f); i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); } for (let i = N; i >= 0; i--) { const p = seite(i / N, -B * breite(i / N) * f); g.lineTo(p[0], p[1]); } g.closePath(); };
    // eine Flosse als Fächer durchscheinender Haut mit Strahlen
    const flosse = (g, t, s, len, ab, auf, farbe) => {
      const o = seite(t, s * B * breite(t) * .8), rw = o[2] + s * ab;
      const rand = []; const n = 18; for (let i = 0; i <= n; i++) { const u = i / n, w = rw + s * (u - .35) * auf, l = len * (.62 + .38 * Math.sin(Math.PI * (.18 + u * .72))) * (1 + .03 * Math.sin(i * 2.4)); rand.push([o[0] + Math.cos(w) * l, o[1] + Math.sin(w) * l]); }
      const v = g.createRadialGradient(o[0], o[1], 0, o[0], o[1], len); v.addColorStop(0, farbe + 'e8'); v.addColorStop(.55, farbe + '88'); v.addColorStop(1, farbe + '26');
      g.beginPath(); g.moveTo(o[0], o[1]); rand.forEach(p => g.lineTo(p[0], p[1])); g.closePath(); g.fillStyle = v; g.fill();
      g.lineWidth = Math.max(.5, L * .0022); g.strokeStyle = 'rgba(255,255,255,.42)'; rand.forEach((p, i) => { if (i % 1 === 0) { g.beginPath(); g.moveTo(o[0], o[1]); g.lineTo(mix(o[0], p[0], .96), mix(o[1], p[1], .96)); g.globalAlpha = .55; g.stroke(); g.globalAlpha = 1; } });
    };
    const schwanz = g => {
      const e = seite(1, 0), n = 22;
      for (const s of [1, -1]) {
        const pts = [], w0 = e[2] + bieg * .55;
        g.beginPath(); g.moveTo(...seite(.95, s * B * .16)); const l = L * (s > 0 ? .3 : .27);
        const aussen = [e[0] + Math.cos(w0 + s * .52) * l * .62, e[1] + Math.sin(w0 + s * .52) * l * .62], spitze = [e[0] + Math.cos(w0 + s * .34 + bieg * .3) * l, e[1] + Math.sin(w0 + s * .34 + bieg * .3) * l], kerbe = [e[0] + Math.cos(w0 + bieg * .1) * l * .42, e[1] + Math.sin(w0 + bieg * .1) * l * .42];
        g.quadraticCurveTo(aussen[0], aussen[1], spitze[0], spitze[1]); g.quadraticCurveTo(mix(spitze[0], kerbe[0], .6) , mix(spitze[1], kerbe[1], .6), kerbe[0], kerbe[1]); g.lineTo(e[0], e[1]); g.closePath();
        const v = g.createRadialGradient(e[0], e[1], 0, e[0], e[1], l); v.addColorStop(0, A.leib[0] + 'f0'); v.addColorStop(.5, A.leib[0] + '9a'); v.addColorStop(1, A.leib[0] + '2c'); g.fillStyle = v; g.fill();
        g.save(); g.clip(); g.strokeStyle = 'rgba(255,255,255,.38)'; g.lineWidth = Math.max(.5, L * .002); for (let i = 0; i < n; i++) { const w = w0 + s * (i / n) * .62; g.beginPath(); g.moveTo(e[0], e[1]); g.quadraticCurveTo(e[0] + Math.cos(w) * l * .5, e[1] + Math.sin(w) * l * .5, e[0] + Math.cos(w + bieg * .2) * l * 1.05, e[1] + Math.sin(w + bieg * .2) * l * 1.05); g.stroke(); } g.restore();
      }
    };
    const male = g => {
      schwanz(g);
      for (const s of [1, -1]) { flosse(g, .24, s, L * .2, .78, 1.05, A.leib[0]); flosse(g, .56, s, L * .11, .6, .85, A.leib[0]); }
      g.save(); umriss(g); g.clip();
      const m = seite(.35, 0), v = g.createRadialGradient(m[0], m[1], 0, m[0], m[1], L * .7); v.addColorStop(0, A.leib[0]); v.addColorStop(1, A.leib[1]); g.fillStyle = v; g.fillRect(-L * 2, -L * 2, L * 4, L * 4);
      // Farbflecken mit unruhigem Rand
      const fleck = (t, q, gr, f) => { const p = seite(t, q * B), n = 26, ph = r() * 9; g.beginPath(); for (let i = 0; i <= n; i++) { const w = i / n * Math.PI * 2, ra = gr * (1 + .16 * Math.sin(w * 3 + ph) + .1 * Math.sin(w * 5 + ph * 2) + .05 * Math.sin(w * 9 + ph)); const ex = Math.cos(w) * ra * 1.35, ey = Math.sin(w) * ra, ca = Math.cos(p[2]), sa = Math.sin(p[2]); g.lineTo(p[0] + ex * ca - ey * sa, p[1] + ex * sa + ey * ca); } g.closePath(); g.fillStyle = f; g.fill(); };
      if (A.stirn) fleck(.12, 0, B * .5, A.stirn);
      else if (!A.netz) { const n = A.viel ? 5 : 4; for (let i = 0; i < n; i++) { const t = .07 + i * (.78 / n) + r() * .06; const f = g.createRadialGradient(0, 0, 0, 0, 0, L); f.addColorStop(0, A.fleck[0]); f.addColorStop(1, A.fleck[1]); if (i !== 1 || r() > .3) { fleck(t, (r() - .5) * .9, B * (.62 + r() * .42), f); fleck(t + .05, (r() - .5) * 1.4, B * (.35 + r() * .3), f); } } }
      else for (const s of [1, -1]) for (let i = 0; i < 6; i++) fleck(.16 + i * .12, s * breite(.16 + i * .12) * 1.02, B * .22, A.fleck[0] + 'cc');
      if (A.punkt) { const n = A.viel ? 13 : 8; g.globalAlpha = .9; for (let i = 0; i < n; i++) fleck(.18 + r() * .66, (r() - .5) * 1.5, B * (A.viel ? .12 + r() * .3 : .07 + r() * .15), A.punkt); g.globalAlpha = 1; }
      // Schuppen
      g.lineWidth = Math.max(.35, L * .0016);
      const zt = 40, zq = 9; for (let i = 0; i < zt; i++) for (let q = -zq; q <= zq; q++) { const t = .2 + i / zt * .74, b = breite(t); const qq = (q + (i % 2) * .5) / zq; if (Math.abs(qq) > .97) continue; const p = seite(t, qq * B * b), ra = L * .0125 * (.55 + b * .5); g.beginPath(); g.arc(p[0], p[1], ra, p[2] - 1.15, p[2] + 1.15); g.strokeStyle = A.netz ? 'rgba(30,55,80,.42)' : 'rgba(120,60,25,.17)'; g.stroke(); g.beginPath(); g.arc(p[0], p[1], ra * .8, p[2] - .9, p[2] + .9); g.strokeStyle = 'rgba(255,255,255,.16)'; g.stroke(); }
      // Rundung: Seiten dunkler, Rücken hell
      g.lineCap = 'round'; for (let i = 0; i < 9; i++) { umriss(g, 1.02 - i * .012); g.lineWidth = B * (.62 - i * .062); g.strokeStyle = 'rgba(40,36,30,.055)'; g.stroke(); }
      for (let i = 0; i < 10; i++) { g.beginPath(); for (let j = 5; j <= 50; j++) { const p = seite(j / N, -B * .16 * breite(j / N)); j === 5 ? g.moveTo(p[0], p[1]) : g.lineTo(p[0], p[1]); } g.lineWidth = B * (.62 - i * .058); g.strokeStyle = 'rgba(255,255,255,.036)'; g.stroke(); }
      // Kopf: Kiemenbogen, Nase
      const k = seite(.175, 0); for (const s of [1, -1]) { g.beginPath(); const p1 = seite(.12, s * B * .82), p2 = seite(.215, s * B * .72), p3 = seite(.2, s * B * .2); g.moveTo(p1[0], p1[1]); g.quadraticCurveTo(p2[0], p2[1], p3[0], p3[1]); g.lineWidth = L * .004; g.strokeStyle = 'rgba(90,50,30,.24)'; g.stroke(); const na = seite(.032, s * B * .16); g.beginPath(); g.arc(na[0], na[1], L * .0035, 0, 7); g.fillStyle = 'rgba(80,40,30,.45)'; g.fill(); }
      g.restore();
      // Augen, Barteln
      for (const s of [1, -1]) { const p = seite(.072, s * B * .53); g.beginPath(); g.arc(p[0], p[1], L * .0105, 0, 7); g.fillStyle = '#1a1716'; g.fill(); g.beginPath(); g.arc(p[0] - L * .003, p[1] - L * .003, L * .0034, 0, 7); g.fillStyle = 'rgba(255,255,255,.85)'; g.fill(); const b0 = seite(.012, s * B * .2), b1 = seite(-.0, s * B * .5); g.beginPath(); g.moveTo(b0[0], b0[1]); g.quadraticCurveTo(b0[0] + L * .02, b0[1], b1[0] + L * .016, b1[1] + s * L * .006); g.lineWidth = L * .0036; g.strokeStyle = A.leib[1]; g.stroke(); }
      // Rückenflosse
      g.beginPath(); for (let j = 18; j <= 42; j++) { const p = seite(j / N, 0); j === 18 ? g.moveTo(p[0], p[1]) : g.lineTo(p[0], p[1]); } for (let j = 42; j >= 18; j--) { const u = (j - 18) / 24, p = seite(j / N, B * .3 * Math.sin(Math.PI * cl(u * .9 + .08)) * (bieg >= 0 ? 1 : -1)); g.lineTo(p[0], p[1]); } g.closePath(); g.fillStyle = A.leib[0] + '7a'; g.fill(); g.lineWidth = L * .003; g.strokeStyle = 'rgba(120,70,40,.22)'; g.stroke();
    };
    const q = 1 + 0, S = Math.ceil(L * 1.75), k = document.createElement('canvas'); k.width = k.height = S * 2 * q; const g = k.getContext('2d'); g.translate(S, S); g.rotate(winkel); g.translate(L * .5, 0); male(g);
    // Farbe des Wassers darüber
    if (tiefe) { g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(16,66,62,' + tiefe + ')'; g.fillRect(0, 0, S * 2, S * 2); }
    const sch = document.createElement('canvas'); sch.width = sch.height = S * 2; const sg = sch.getContext('2d'); sg.drawImage(k, 0, 0); sg.globalCompositeOperation = 'source-in'; sg.fillStyle = '#021513'; sg.fillRect(0, 0, S * 2, S * 2);
    const schatten = document.createElement('canvas'); schatten.width = schatten.height = S * 2;
    const z = schatten.getContext('2d'); z.filter = 'blur(' + L * .03 + 'px)'; z.drawImage(sch, 0, 0);
    return { bild: k, schatten, S, L };
  }
  function blatt(c, X, Y, R, w, seed) {
    const r = rnd(seed), n = 90, ph = r() * 9, form = (g, f) => { g.beginPath(); g.moveTo(Math.cos(w) * R * .04, Math.sin(w) * R * .04); for (let i = 0; i <= n; i++) { const u = w + .16 + i / n * (Math.PI * 2 - .32), ra = R * f * (1 + .018 * Math.sin(u * 5 + ph) + .012 * Math.sin(u * 11 + ph)); g.lineTo(Math.cos(u) * ra, Math.sin(u) * ra); } g.closePath(); };
    c.save(); c.translate(X, Y);
    c.save(); c.translate(R * .1, R * .17); c.filter = 'blur(' + R * .09 + 'px)'; c.globalAlpha = .55; form(c, 1.01); c.fillStyle = '#02100e'; c.fill(); c.restore();
    const h = r(), v = c.createRadialGradient(-R * .35, -R * .4, R * .05, 0, 0, R * 1.05); v.addColorStop(0, h > .5 ? '#9dbd6a' : '#86b277'); v.addColorStop(.55, h > .5 ? '#55883f' : '#417a4c'); v.addColorStop(1, h > .5 ? '#2c5a2f' : '#1f5038'); form(c, 1); c.fillStyle = v; c.fill();
    c.save(); form(c, 1); c.clip();
    for (let i = 0; i < 16; i++) { const u = w + .2 + i / 15 * (Math.PI * 2 - .4); c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(Math.cos(u + .06) * R * .5, Math.sin(u + .06) * R * .5, Math.cos(u) * R, Math.sin(u) * R); c.lineWidth = R * .012; c.strokeStyle = 'rgba(215,235,170,.3)'; c.stroke(); for (const s of [-1, 1]) { c.beginPath(); c.moveTo(Math.cos(u) * R * .55, Math.sin(u) * R * .55); c.lineTo(Math.cos(u + s * .1) * R, Math.sin(u + s * .1) * R); c.lineWidth = R * .006; c.stroke(); } }
    for (let i = 0; i < 26; i++) { const a = r() * 7, d = Math.sqrt(r()) * R, s = R * (.05 + r() * .2); const f = c.createRadialGradient(Math.cos(a) * d, Math.sin(a) * d, 0, Math.cos(a) * d, Math.sin(a) * d, s); const hell = r() > .5; f.addColorStop(0, hell ? 'rgba(220,240,160,.12)' : 'rgba(10,40,25,.14)'); f.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = f; c.fillRect(-R, -R, 2 * R, 2 * R); }
    c.restore(); form(c, .992); c.lineWidth = R * .022; c.strokeStyle = 'rgba(196,220,140,.5)'; c.stroke(); form(c, 1.004); c.lineWidth = R * .01; c.strokeStyle = 'rgba(110,50,45,.35)'; c.stroke();
    for (let i = 0; i < 3; i++) { const a = r() * 7, d = R * (.25 + r() * .5), s = R * (.022 + r() * .03), x = Math.cos(a) * d, y = Math.sin(a) * d; c.beginPath(); c.arc(x + s * .25, y + s * .35, s, 0, 7); c.fillStyle = 'rgba(0,25,15,.35)'; c.fill(); const f = c.createRadialGradient(x - s * .4, y - s * .4, 0, x, y, s); f.addColorStop(0, 'rgba(255,255,255,.95)'); f.addColorStop(.4, 'rgba(220,245,225,.35)'); f.addColorStop(1, 'rgba(255,255,255,.28)'); c.beginPath(); c.arc(x, y, s, 0, 7); c.fillStyle = f; c.fill(); }
    c.restore();
  }
  const ROSA = ['#fff4f3', '#f3b4c4', '#d8748f'], CREME = ['#fffdf2', '#f8ebc4', '#e6c777'];
  // offen: 0 = Knospe, 1 = ganz aufgeblüht
  // Vier Lagen Blütenblätter von außen nach innen: Anzahl, Länge, Breite. Die äußere geht zuerst auf, jede kommt weich in Gang und weich an
  const LAGEN = [[12, 1, .25], [11, .84, .23], [9, .64, .2], [7, .43, .16]];
  const entfaltet = (offen, k) => sm(0, 1, (offen + .12 - k * .1) / .94);
  function bluetenblatt(c, R, L, Bq, farbe) {
    c.shadowColor = 'rgba(80,20,40,.38)'; c.shadowBlur = R * .07; c.shadowOffsetY = R * .02;
    const v = c.createLinearGradient(0, 0, L, 0); v.addColorStop(0, farbe[2]); v.addColorStop(.4, farbe[1]); v.addColorStop(1, farbe[0]);
    c.beginPath(); c.moveTo(R * .04, 0); c.bezierCurveTo(L * .35, -Bq * 1.15, L * .8, -Bq * .85, L, 0); c.bezierCurveTo(L * .8, Bq * .85, L * .35, Bq * 1.15, R * .04, 0); c.fillStyle = v; c.fill();
    c.shadowColor = 'transparent'; c.lineWidth = R * .008; c.strokeStyle = 'rgba(200,90,120,.28)';
    for (const s of [-.35, 0, .35]) { c.beginPath(); c.moveTo(L * .14, 0); c.quadraticCurveTo(L * .5, Bq * s * 1.4, L * .92, Bq * s * .25); c.stroke(); }
  }
  function bluete(c, X, Y, R, seed, farbe = ROSA, offen = 1) {
    const r = rnd(seed); c.save(); c.translate(X, Y); c.save(); c.translate(R * .12, R * .2); c.filter = 'blur(' + R * .13 + 'px)'; c.fillStyle = 'rgba(0,18,14,.6)'; c.beginPath(); c.arc(0, 0, R * (.3 + .52 * offen), 0, 7); c.fill(); c.restore();
    LAGEN.forEach(([n, l, b], k) => { for (let i = 0; i < n; i++) { const w = i / n * Math.PI * 2 + k * .31 + (r() - .5) * .08, auf = entfaltet(offen, k), L = R * l * (.95 + r() * .1) * (.34 + .66 * auf), Bq = R * b * (.72 + .28 * auf); c.save(); c.rotate(w); bluetenblatt(c, R, L, Bq, farbe); c.restore(); } });
    staubfaeden(c, R, r, .25 + .75 * offen);
    c.restore();
  }
  function staubfaeden(c, R, r, weit) {
    for (let i = 0; i < 46; i++) { const w = r() * 7, d = R * (.05 + r() * .17) * weit; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(w) * d, Math.sin(w) * d); c.lineWidth = R * .017; c.strokeStyle = i % 2 ? '#f3c04c' : '#d9952c'; c.stroke(); c.beginPath(); c.arc(Math.cos(w) * d, Math.sin(w) * d, R * .02, 0, 7); c.fillStyle = '#ffe08a'; c.fill(); }
  }

  // Die Seerose der Atemübung: jedes Blütenblatt ist ein fertiges Bild und wird in jedem Bild neu gedreht und gestreckt.
  // So öffnet sie sich stufenlos, ohne dass die ganze Blüte neu gemalt werden muss. → malen(c, x, y, offen)
  function lebendigeBluete(R, q, seed, farbe = ROSA) {
    const r = rnd(seed), rand = R * .16;
    const flaeche = (b, h, x, y, malen) => { const k = document.createElement('canvas'); k.width = Math.ceil(b * q); k.height = Math.ceil(h * q); const g = k.getContext('2d'); g.scale(q, q); g.translate(x, y); malen(g); return { k, x, y, b: k.width / q, h: k.height / q }; };
    const lagen = LAGEN.map(([n, l, b], k) => {
      const L = R * l, B = R * b, h = B * 2.3 + 2 * rand;
      const bild = flaeche(L + 2 * rand, h, rand, h / 2, g => bluetenblatt(g, R, L, B, farbe));
      return { k, bild, blaetter: Array.from({ length: n }, (_, i) => ({ w: i / n * Math.PI * 2 + k * .31 + (r() - .5) * .08, lang: .95 + r() * .1 })) };
    });
    const mitte = flaeche(R * .6, R * .6, R * .3, R * .3, g => staubfaeden(g, R, r, 1));
    const schatten = flaeche(R * 2.6, R * 2.6, R * 1.3, R * 1.3, g => { g.filter = 'blur(' + R * .13 + 'px)'; g.fillStyle = 'rgba(0,18,14,.6)'; g.beginPath(); g.arc(0, 0, R * .82, 0, 7); g.fill(); });
    const setze = (c, f, sx, sy) => c.drawImage(f.k, -f.x * sx, -f.y * sy, f.b * sx, f.h * sy);
    return (c, X, Y, offen) => {
      c.save(); c.translate(X, Y);
      c.save(); c.translate(R * .12, R * .2); const s = (.3 + .52 * offen) / .82; setze(c, schatten, s, s); c.restore();
      for (const { k, bild, blaetter } of lagen) {
        const auf = entfaltet(offen, k);
        for (const { w, lang } of blaetter) { c.save(); c.rotate(w); setze(c, bild, lang * (.34 + .66 * auf), .72 + .28 * auf); c.restore(); }
      }
      const m = .25 + .75 * offen; setze(c, mitte, m, m);
      c.restore();
    };
  }
  const api = { zahl, licht, wasser, koi, blatt, bluete, lebendigeBluete, ROSA, CREME };
  root.KU = root.KU || {};
  root.KU.teich = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
