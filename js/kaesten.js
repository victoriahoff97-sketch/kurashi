// Die Kästchen auf Heute: in welcher Spalte und Reihenfolge sie stehen. Gilt je Gerät, denn Handy (eine Spalte)
// und Tablet (drei Spalten) brauchen Verschiedenes. Gespeichert wird {schmal: {eins: [ids]}, drei: {links: [ids], mitte: [ids], rechts: [ids]}}.
// Am Handy ist „Dein Tag“ ein Kästchen und die Batterie steht im Kopf; am Tablet hat jede Tageszeit ihr eigenes, und die To-dos stehen für sich.
(function (root) {
  const inNode = typeof module !== 'undefined' && module.exports;
  const ORT = 'kurashi-kaesten';
  const START = {
    schmal: { eins: ['hinweise', 'zettel', 'wasser', 'tag', 'packen', 'atmen', 'monat', 'bewerbung', 'mehr', 'widget', 'ritual'] },
    drei: { links: ['termine', 'morgens', 'aktionen', 'packen', 'monat'], mitte: ['hinweise', 'zettel', 'mittags', 'todos', 'bewerbung'], rechts: ['akku', 'wasser', 'abends', 'atmen', 'mehr', 'widget', 'ritual'] },
  };
  // Nur am Tablet und nur, wenn dazugeholt (ui-ansichten.js): sie stehen da, solange sie in einer Spalte gemerkt sind
  const DAZU = ['buecher', 'schauen', 'erleben', 'woche', 'training', 'reise', 'haushalt', 'quartal'];
  const art = breit => (breit ? 'drei' : 'schmal');

  // Die ganze Anordnung, auch mit Kästchen, die gerade nicht zu sehen sind. Neue kommen hinter ihren üblichen Vorgänger
  function anordnung(alles, breit) {
    const start = START[art(breit)], da = (alles && alles[art(breit)]) || {};
    const bekannt = new Set([...Object.values(start).flat(), ...(breit ? DAZU : [])]), schon = new Set(), aus = {};
    for (const sp of Object.keys(start)) aus[sp] = (Array.isArray(da[sp]) ? da[sp] : []).filter(id => bekannt.has(id) && !schon.has(id) && schon.add(id));
    for (const [sp, ids] of Object.entries(start)) ids.forEach((id, i) => {
      if (schon.has(id)) return;
      // Früher ein Kästchen: die To-dos stehen zuerst unter den Gewohnheiten, wo immer die jetzt sind
      const bei = id === 'todos' && Object.values(aus).find(l => l.includes('mittags'));
      if (bei) { bei.splice(bei.indexOf('mittags') + 1, 0, id); schon.add(id); return; }
      const vor = ids.slice(0, i).reverse().find(x => aus[sp].includes(x));
      aus[sp].splice(vor ? aus[sp].indexOf(vor) + 1 : 0, 0, id);
      schon.add(id);
    });
    return aus;
  }

  // vor: das Kästchen darunter, oder null = ans Ende der Spalte
  function verschieben(alles, breit, id, spalte, vor) {
    const neu = Object.fromEntries(Object.entries(anordnung(alles, breit)).map(([sp, ids]) => [sp, ids.filter(x => x !== id)]));
    if (!neu[spalte]) return alles || {};
    neu[spalte].splice(vor && neu[spalte].includes(vor) ? neu[spalte].indexOf(vor) : neu[spalte].length, 0, id);
    return Object.assign({}, alles, { [art(breit)]: neu });
  }

  const gewaehlt = alles => Object.values(anordnung(alles, true)).flat().filter(id => DAZU.includes(id));
  const weg = (alles, id) => (DAZU.includes(id) ? Object.assign({}, alles, { drei: Object.fromEntries(Object.entries(anordnung(alles, true)).map(([sp, ids]) => [sp, ids.filter(x => x !== id)])) }) : alles);

  function lesen() { try { return JSON.parse(root.KU.ablage.ort().getItem(ORT) || '{}') || {}; } catch (e) { return {}; } }
  function merken(alles) { try { root.KU.ablage.ort().setItem(ORT, JSON.stringify(alles)); } catch (e) { /* dann gilt es nur bis zum nächsten Zeichnen */ } }
  function zuruecksetzen(alles, breit) { const neu = Object.assign({}, alles); delete neu[art(breit)]; return neu; }

  const api = { START, DAZU, gewaehlt, weg, anordnung, verschieben, zuruecksetzen, lesen, merken };
  root.KU = root.KU || {};
  root.KU.kaesten = api;
  if (inNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
