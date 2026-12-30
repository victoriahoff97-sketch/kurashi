// Feine Zeichen für die Lebensbereiche, passend zum Namen; dazu Seerose und Koi für die Jahresseite. Nur Zeichnungen, keine Logik.
(function (root) {
  const svg = (innen, mass = 24, box = '0 0 24 24') => '<svg viewBox="' + box + '" width="' + mass + '" height="' + mass + '" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + innen + '</svg>';
  const F = ' fill="currentColor" fill-opacity=".2"';
  const BEREICHE = [
    [/japan|sprach|lern|schul|studi/i, '<path' + F + ' d="M14.600 4.200l5.200 5.200-7.700 7.700c-1.400 1.400-4.200 1.900-6.400 2.200.300-2.200.800-5 2.200-6.400z"/><path d="M12.300 6.500l5.200 5.200M5.700 19.300l4.300-4.300"/>'],
    [/les|buch|büch/i, '<path' + F + ' d="M12 7.200C10.200 5.700 7.500 5.100 4 5.200v12.600c3.500-.1 6.200.500 8 2 1.800-1.500 4.500-2.100 8-2V5.200c-3.500-.1-6.200.500-8 2z"/><path d="M12 7.200v12.600M7 9.300c.900.100 1.700.300 2.400.600M17 9.300c-.900.100-1.700.300-2.400.600"/>'],
    [/gesund|fitness|sport|körper|beweg/i, '<path' + F + ' d="M12 20C6.900 16.600 4 13.400 4 9.700 4 7.200 5.900 5.300 8.200 5.300c1.600 0 3 .9 3.800 2.300.8-1.400 2.200-2.300 3.800-2.300 2.300 0 4.200 1.900 4.200 4.400 0 3.700-2.900 6.900-8 10.300z"/><path d="M4.800 12.300h3.700l1.600-2.900 2.400 5 1.500-2.100h2.300"/>'],
    [/ehe|partner|liebe|paar|^beziehung$/i, '<circle' + F + ' cx="8.900" cy="13.800" r="5.200"/><circle cx="15.100" cy="13.800" r="5.200"/><path' + F + ' d="M8.900 8.600L7.300 6.200l1.600-1.700 1.600 1.700z"/>'],
    [/tier|hund|katz/i, '<path' + F + ' d="M12 12.200c2.600 0 4.900 2.500 4.900 4.700 0 1.500-1.100 2.300-2.400 2.300-1 0-1.600-.4-2.500-.4s-1.500.4-2.500.4c-1.300 0-2.400-.8-2.400-2.300 0-2.200 2.300-4.700 4.900-4.700z"/><ellipse cx="5.500" cy="11.600" rx="1.500" ry="2" transform="rotate(-20 5.500 11.600)"/><ellipse cx="9.300" cy="7.300" rx="1.600" ry="2.200"/><ellipse cx="14.700" cy="7.300" rx="1.600" ry="2.200"/><ellipse cx="18.500" cy="11.600" rx="1.500" ry="2" transform="rotate(20 18.500 11.600)"/>'],
    [/haushalt|ordnung|putz/i, '<path d="M14.700 4l-3.300 8.600"/><path' + F + ' d="M8.600 11.500l5.800 2.200c.7 2-.2 4.400-1 6.300-3.200.3-6.300-.8-8.500-2.700 1.600-1.500 3.200-3.300 3.700-5.800z"/><path d="M8.300 17.600l.9-1.800M11.100 18.700l.8-2M18.700 6.500v3M17.200 8h3"/>'],
    [/haus|wohn|garten|heim/i, '<path' + F + ' d="M4.500 11.200L12 4.800l7.500 6.400v8H4.500z"/><path d="M10 19.200v-4.700a2 2 0 0 1 4 0v4.700M3 12.400l1.500-1.200M21 12.400l-1.500-1.200"/>'],
    [/reis|urlaub/i, '<path' + F + ' d="M3 18.800l6-9.300 3.600 5.400 2.200-3.100 6.200 7z"/><circle cx="16.700" cy="6.800" r="1.900"/><path d="M7.400 12l1.600 1.300 1.500-1.500"/>'],
    [/bezieh|freund|famil|mensch/i, '<circle' + F + ' cx="8.700" cy="8.300" r="2.900"/><circle cx="16.400" cy="9.400" r="2.300"/><path' + F + ' d="M3.500 18.800c.200-3.200 2.300-5.200 5.200-5.200s5 2 5.200 5.200z"/><path d="M15.300 14.200c3-.4 5 1.400 5.200 4.300h-3.400"/>'],
    [/ich|pflege|selbst|körper|beauty/i, '<path' + F + ' d="M12 5.200c2 2.300 2.900 4.700 2.900 7 0 2.500-1.100 4.600-2.900 6.300-1.800-1.700-2.900-3.800-2.900-6.300 0-2.300.9-4.700 2.900-7z"/><path d="M9.200 10.700c-1.700-1-3.500-1.300-5.400-1.100.300 4.700 3.300 8.300 8.200 8.900 4.900-.6 7.900-4.200 8.200-8.900-1.900-.2-3.700.1-5.400 1.100"/>'],
    [/geld|finanz|kasse/i, '<ellipse' + F + ' cx="12" cy="7.500" rx="6.500" ry="2.700"/><path d="M5.500 7.500v4.500c0 1.500 2.900 2.700 6.500 2.700s6.500-1.200 6.500-2.700V7.500M5.500 12v4.500c0 1.500 2.900 2.700 6.500 2.700s6.500-1.200 6.500-2.700V12"/>'],
    [/arbeit|beruf|job|bewerb/i, '<rect' + F + ' x="4" y="8.500" width="16" height="10.500" rx="2"/><path d="M9 8.500V6.800A1.800 1.800 0 0 1 10.800 5h2.400A1.800 1.800 0 0 1 15 6.800v1.700M4 13h16M12 12v2"/>'],
  ];
  const TROPFEN = '<path' + F + ' d="M12 4.500c3 3.800 5 6.500 5 9.300a5 5 0 0 1-10 0c0-2.800 2-5.500 5-9.300z"/><path d="M9.700 14.300a2.400 2.400 0 0 0 2 2.200"/>';
  const bereich = (name, mass) => { const t = BEREICHE.find(([muster]) => muster.test(name || '')); return svg(t ? t[1] : TROPFEN, mass); };
  // Offen = geschafft, sonst eine Knospe
  const BLATT = (w, l, b) => '<path d="M12 18C' + (12 - b) + ' ' + (18 - l * 0.45) + ' ' + (12 - b) + ' ' + (18 - l * 0.8) + ' 12 ' + (18 - l) + 'C' + (12 + b) + ' ' + (18 - l * 0.8) + ' ' + (12 + b) + ' ' + (18 - l * 0.45) + ' 12 18Z" transform="rotate(' + w + ' 12 18)"/>';
  const seerose = offen => '<svg viewBox="0 0 24 24" class="rose' + (offen ? ' offen' : '') + '" aria-hidden="true"><path class="rose-blatt" d="M3.500 19.200c2.300-1.300 14.700-1.300 17 0-2.300 2.200-14.700 2.200-17 0z"/>' + (offen ? '<g class="rose-hinten">' + BLATT(-66, 10, 3) + BLATT(66, 10, 3) + BLATT(-24, 13, 3.4) + BLATT(24, 13, 3.4) + '</g><g class="rose-vorn">' + BLATT(-46, 11.500, 3.200) + BLATT(46, 11.500, 3.200) + BLATT(0, 13, 3.600) + '</g>' : '<g class="rose-knospe">' + BLATT(0, 10, 3.200) + '</g>') + '</svg>';
  // Von oben, schwimmt nach rechts
  const koi = '<svg viewBox="0 0 44 22" class="koi-klein" aria-hidden="true"><path class="koi-flosse" d="M27 7c-1-3-4-4.500-6.500-4.500 1 2 1.500 3.500 3 5zM27 15c-1 3-4 4.500-6.500 4.500 1-2 1.500-3.500 3-5zM10 11C7 7 4 5 .8 4.800 2 7 2.800 9 3 11c-.2 2-1 4-2.200 6.200C4 17 7 15 10 11z"/><path class="koi-leib" d="M43 11c-2-4-7-5.600-13-5.600-8 0-14 2.600-22 5.600 8 3 14 5.600 22 5.600 6 0 11-1.600 13-5.600z"/><path class="koi-fleck" d="M36 6.200c-3-.9-6-.9-8-.6 0 3 2 5.400 5 5.400 2.500 0 3.500-2.500 3-4.800zM22 6.500c-3 .7-6 1.800-8 2.500 1 3 4 4.500 6.500 3.500 2-.9 2.500-3.500 1.500-6z"/></svg>';
  // Kleines Buch: leer nur der Umriss, gelesen mit Farbe und Titelschild
  const buch = voll => '<svg viewBox="0 0 18 24" class="buechlein' + (voll ? ' voll' : '') + '" aria-hidden="true"><path class="buch-deckel" d="M4 2h10.500a1.500 1.500 0 0 1 1.500 1.500v17a1.500 1.500 0 0 1-1.500 1.500H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z"/><path class="buch-falz" d="M5.500 2v20"/><path class="buch-schild" d="M8.500 7h4.500"/></svg>';

  // Jahreszeiten: Pflaumenblüte, Kirschblüte, Fächer, Ahornblatt
  const rund = (n, innen) => Array.from({ length: n }, (_, i) => '<g transform="rotate(' + i * 360 / n + ' 16 16)">' + innen + '</g>').join('');
  const ZEITEN = [
    rund(5, '<circle' + F + ' cx="16" cy="9.200" r="4.300"/>') + rund(5, '<path d="M16 14.200v-3.200"/>') + '<circle cx="16" cy="16" r="1.600" fill="currentColor"/>',
    rund(5, '<path' + F + ' d="M16 15C11.800 11.500 12 6.500 14.300 3.800L16 5.800l1.700-2C20 6.500 20.200 11.500 16 15z"/>') + '<circle cx="16" cy="16" r="1.500" fill="currentColor"/>',
    '<path' + F + ' d="M16 20.500C8.500 20.500 5 16.500 5 11.800 5 6.500 9.800 3.500 16 3.500s11 3 11 8.300c0 4.700-3.500 8.700-11 8.700z"/><path d="M16 29V9M16 20.500L9.500 8.500M16 20.500l6.500-12M16 20.500L6.500 14M16 20.500l9.500-6.500"/>',
    '<path' + F + ' d="M16 3l2.400 6.200 4.600-2.700-.8 5.600 6.300-.3-4.300 4.500 3.600 3.200-6 .9.300 3.600L16 21.500 9.900 24l.3-3.600-6-.9 3.600-3.200L3.500 11.800l6.300.3L9 6.500l4.600 2.700z"/><path d="M16 11v18M16 20l5-5M16 20l-5-5"/>',
  ];
  const jahreszeit = nr => svg(ZEITEN[nr - 1], 32, '0 0 32 32');

  const api = { bereich, seerose, koi, buch, jahreszeit };
  root.KU = root.KU || {};
  root.KU.zeichen = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
