// Ladebalken mit Prozentzahl fuer den Modellstart (Nutzerwunsch 29.12.2026). Die Engine meldet keinen Fortschritt, darum schaetzt der Balken nach der Dauer
// des letzten Starts: bis 30 schnell, bis 80 langsamer, dahinter immer langsamer. Ist das Modell frueher da, gleitet er weich auf 100.
export const kurve = u => 99.4 * (1 - Math.exp(-2.85 * Math.max(0, u)));
const weich = u => 1 - (1 - Math.min(1, Math.max(0, u))) ** 3;
let seit = 0, dauer = 0, stand = 0, id = 0, schluss = null, zeichnen = () => {};
export const beiStand = f => { zeichnen = f; };              // f(Prozent oder null): malt Balken und Zahl
function bild() {
  const j = Date.now(); if (schluss) { const u = (j - schluss.ab) / 620; stand = schluss.von + (100 - schluss.von) * weich(u); zeichnen(stand); if (u >= 1.35) { const r = schluss.res; schluss = null; id = 0; seit = 0; stand = 0; r(); return; } }
  else { stand = Math.max(stand, kurve((j - seit) / dauer)); zeichnen(stand); } id = requestAnimationFrame(bild);
}
export function an(ab, wieLange) { if (schluss) return; if (ab !== seit) { seit = ab; stand = 0; } dauer = Math.max(3000, wieLange || 35000); if (!id) id = requestAnimationFrame(bild); }
export function aus() { cancelAnimationFrame(id); id = 0; seit = 0; stand = 0; schluss?.res(); schluss = null; zeichnen(null); }
export const laeuft = () => !!id;
// Fertig: weich auf 100, kurz stehen lassen. Verspricht, wann das Fenster zugehen darf
export function fertig() { if (!id) return Promise.resolve(); if (!schluss) { let res; const p = new Promise(r => { res = r; }); schluss = { ab: Date.now(), von: stand, res, p }; } return schluss.p; }
