// Ein Video Teil fuer Teil nachbauen (Nutzerwunsch 28.12.2026): Das Modell wollte alles auf einmal, bekam 30 Maengel fuer den ganzen Film und verlor den Ueberblick.
// Jetzt sieht es immer nur eine Etappe: zuerst Hauptding und Kamera in 3D, dann Szene fuer Szene, zum Schluss der Feinschliff. Weiter geht es erst, wenn die Etappe gut ist
import { tx } from './sprache.mjs';
// OHNE_ANSEHEN: Nur mit dieser Note und ohne sichtbare Fehler wird eine Szene uebersprungen, die das Modell noch nie einzeln gezeigt bekam. Mit 7,2 fehlten dort noch Kreis, Masslinien und Details (28.12.2026)
export const GUT = 7, GUT_3D = 7.5, VERSUCHE = 5, OHNE_ANSEHEN = 8;
// Szenen: an harten Schnitten, lange Einstellungen zusaetzlich dort, wo eine Kamerafahrt beginnt oder endet oder der Takt wechselt. fahrten = [[von, bis], ...]
export function szenen(schnitte, dauer, fahrten = [], akzente = []) {
  const g = [0, ...schnitte.filter(s => s > .3 && s < dauer - .3), dauer], r = x => Math.round(x * 100) / 100, teile = (a, b) => { if (b - a <= 5) return [[a, b]]; const mitte = (a + b) / 2, k = [...fahrten.flat().map(x => [x, .8]), ...akzente.map(x => [x, 0]), [mitte, -1.5]].filter(([x]) => x - a >= 1.5 && b - x >= 1.5).sort((x, y) => Math.abs(x[0] - mitte) - x[1] - Math.abs(y[0] - mitte) + y[1])[0]; return k ? [...teile(a, k[0]), ...teile(k[0], b)] : [[a, b]]; };
  const l = []; for (let i = 1; i < g.length; i++) for (const s of teile(g[i - 1], g[i])) { if (l.length && s[1] - s[0] < 1.2 && l.at(-1)[1] - l.at(-1)[0] < 3.5) l.at(-1)[1] = s[1]; else if (l.length && l.at(-1)[1] - l.at(-1)[0] < 1.2) l.at(-1)[1] = s[1]; else l.push([...s]); } return l.map(([a, b]) => [r(a), r(b)]);
}
// Ein Plan lohnt sich ab zwei Szenen
export function plan(v, fahrten, flach = false) { const s = szenen(v.schnitte, v.dauer, fahrten, v.akzente); if (s.length < 2) return null; return { nr: 0, versuche: 0, noten: [], liste: [...(flach ? [] : [{ art: '3d', von: 0, bis: v.dauer }]), ...s.map(([von, bis]) => ({ art: 'szene', von, bis })), { art: 'schluss', von: 0, bis: v.dauer }] }; }
export const titel = (e, i, n) => e.art === '3d' ? tx('Hauptding in 3D, seine Drehung, der Raum mit seinen Plaetzen und die Kamera ueber den ganzen Film. Noch keine Texte und Effekte') : e.art === 'schluss' ? tx('Feinschliff am ganzen Film, danach VideoRecord') : tx`Szene von ${e.von.toFixed(1)} bis ${e.bis.toFixed(1)} s, mit allem, was dort zu sehen ist`;
// noten: gemessene Note jeder Etappe zum jetzigen Stand, abzug: sichtbare Fehler der jetzigen Etappe. Rueckt weiter, solange die Etappe gut ist, und merkt sich, was erreicht war.
// Ergebnis: { geschafft: [Nummern], aufgegeben, gefallen: [[Nummer, war, ist]] }
// auftrag: Gibt es einen nennbaren Fehler? Ohne ihn hing das Modell 20 Minuten an einer Etappe, die es gar nicht verbessern konnte (29.12.2026): dann geht es nach dem zweiten Vergleich weiter. null = der gemessene Code steht vollstaendig drin, dann sofort
export function weiter(p, noten, abzuege = 0, auftrag = true) {
  const abzug = Array.isArray(abzuege) ? abzuege[p.nr] || 0 : abzuege, ab = i => Array.isArray(abzuege) ? abzuege[i] || 0 : 0;
  const aus = { geschafft: [], aufgegeben: null, gefallen: [] }, gut = i => noten[i] >= (p.liste[i].art === '3d' ? GUT_3D : GUT); p.noten.forEach((war, i) => { if (i < p.nr && war != null && noten[i] != null && war - noten[i] > .7) aus.gefallen.push([i, war, noten[i]]); });
  p.versuche++; if (p.liste[p.nr].art !== 'schluss' && !gut(p.nr) && p.versuche >= (auftrag === null ? 1 : auftrag ? VERSUCHE : 2)) { aus.aufgegeben = p.nr; p.noten[p.nr] = noten[p.nr]; p.nr++; p.versuche = 0; } else if (p.liste[p.nr].art !== 'schluss' && gut(p.nr) && !abzug) { aus.geschafft.push(p.nr); p.noten[p.nr] = noten[p.nr]; p.nr++; p.versuche = 0; }
  if (aus.geschafft.length || aus.aufgegeben !== null) while (p.liste[p.nr].art === 'szene' && noten[p.nr] >= OHNE_ANSEHEN && !ab(p.nr)) { aus.geschafft.push(p.nr); p.noten[p.nr] = noten[p.nr]; p.nr++; } return aus;
}
export const stand = (p, noten) => tx`Etappen: ${p.liste.map((e, i) => `${i + 1} ${e.art === '3d' ? '3D' : e.art === 'schluss' ? tx('Schluss') : `${e.von.toFixed(1)}-${e.bis.toFixed(1)} s`}${i < p.nr ? ` ${tx('fertig')} ${noten[i]?.toFixed(1) ?? ''}` : i === p.nr ? ` <= ${tx('JETZT')} ${noten[i]?.toFixed(1) ?? ''}` : ''}`).join(' | ')}`;
// Meldungen der Seite nur fuer diesen Zeitraum: Eine Zeile bleibt, wenn sie keine Zeit nennt oder eine Zeit darin
export function nurZeit(text, von, bis) {
  // Zeiten sind nur Zahlen oder Zahlenreihen, die auf "s" enden. Frueher galt auch "0.1946,0.6646" als Zeit: Fehlermeldungen mit Koordinaten kamen nie beim Modell an (28.12.2026)
  const Z = '\\d+(?:\\.\\d+)?(?:-\\d+(?:\\.\\d+)?)?', reihe = new RegExp(`((?:${Z},\\s*)*${Z})\\s*s\\b`, 'g');
  return String(text || '').split('\n').filter(z => { if (!/^\s*-/.test(z)) return true; const t = [...z.matchAll(reihe)].flatMap(m => m[1].split(/,\s*/)).map(x => x.split('-').map(Number)).map(([a, b]) => [a, b ?? a]); return !t.length || t.some(([a, b]) => b >= von - .05 && a <= bis + .05); }).join('\n');
}
