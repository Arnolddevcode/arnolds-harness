// Was fuer ein Video ist die Vorlage? Bis 30.12.2026 kannte die App nur ihre zwei Test-Edits: dunkle Linien (raumfilm.js) und flacher Comic (flachfilm.js). Ein 3D-Edit aus Minecraft-Welten wurde
// deshalb zu Comic-Autos vor Sonnenstrahlen. Jetzt entscheidet zuerst der Stil, dann der Baukasten: 'linien' | 'flach' | 'welt' (gerechnetes 3D, Spiel oder gefilmt)
const median = l => { const s = [...l].sort((a, b) => a - b); return s[s.length >> 1] ?? 0; };
export const STIL_FRAGE = 'How was this video frame made? Answer with exactly one word:\nDRAWN = two-dimensional: flat or softly shaded shapes without real perspective, like vector illustration, cartoon, comic, paper cut-out, motion graphics. Glow and color gradients can still be DRAWN\nLINES = technical line drawing, blueprint or wireframe: thin bright lines on a dark ground\nRENDERED = three-dimensional computer graphics or video game: solid bodies in a space with real perspective, light falls on them from one side, also blocky or low-poly worlds\nFILMED = recorded with a real camera';
export const stimmeLesen = t => /\b(DRAWN|LINES|RENDERED|FILMED)\b/.exec(String(t || '').toUpperCase())?.[1] || '';
// Kennzahlen eines Farbvideos: Anteil fast schwarzer Punkte, Zahl der Farben fuer 80 % des Bildes, Saettigung
export function kennzahlen(B, { bis = B.bilder.length / B.fps } = {}) {
  const je = []; for (let t = .4; t < bis; t += Math.max(.5, bis / 24)) { const f = B.bilder[Math.min(B.bilder.length - 1, Math.round(t * B.fps))], M = new Map(); let n = 0, d = 0, s = 0; for (let p = 0; p + 2 < f.length; p += 6 * 3) { const r = f[p], g = f[p + 1], b = f[p + 2]; n++; if (.3 * r + .59 * g + .11 * b < 26) d++; s += Math.max(r, g, b) - Math.min(r, g, b); const k = (r >> 4) << 8 | (g >> 4) << 4 | b >> 4; M.set(k, (M.get(k) || 0) + 1); } let u = 0, z = 0; for (const v of [...M.values()].sort((a, b) => b - a)) { u += v; z++; if (u > .8 * n) break; } je.push([d / n, z, s / n]); }
  return { dunkel: median(je.map(x => x[0])), farben: median(je.map(x => x[1])), satt: median(je.map(x => x[2])) };
}
// stimmen: Antworten des Modells zu 5 Bildern. schichten: Wurde ein Strahlenkranz oder Schachboden gefunden, der die Gegenprobe besteht? Das gibt es nur in Zeichnungen
export function stilWahl(stimmen, k, schichten = false) {
  const z = { DRAWN: 0, LINES: 0, RENDERED: 0, FILMED: 0 }; for (const s of stimmen) if (s in z) z[s]++; const tief = z.RENDERED + z.FILMED, n = z.DRAWN + z.LINES + tief, nacht = k && k.dunkel > .72 && k.farben <= 6 && k.satt < 16;
  if (z.LINES * 2 >= n && n || nacht && z.LINES > 0) return { stil: 'linien', stimmen: z }; if (schichten && z.DRAWN > 0 || z.DRAWN >= Math.max(1, n * .4)) return { stil: 'flach', stimmen: z };      /* "gezeichnet" sagt das Modell nie bei echtem 3D oder Gefilmtem (0 von 44 Bildern), bei weich schattierter 2D-Animation aber nur zur Haelfte (30.12.2026) */ if (!n) return { stil: nacht ? 'linien' : schichten ? 'flach' : 'welt', stimmen: z };
  return { stil: 'welt', art: z.FILMED > z.RENDERED ? 'gefilmt' : 'gerendert', stimmen: z };
}
// Schon vor der genauen Analyse sicher? Dann spart sie sich die Fragen, die nur drehende Autos auf Blaupausen brauchen
export const sicherWelt = stimmen => { const z = k => stimmen.filter(x => x === k).length, n = stimmen.length; return n >= 5 && z('RENDERED') + z('FILMED') >= n * .75 && z('LINES') <= n * .12 && z('DRAWN') <= n * .12; };
// Ein Ausreisser unter fuenf (oft das gezeichnete Logo im Abspann): dann lohnen vier weitere Bilder, bevor alles langsam vermessen wird
export const nachfragen = stimmen => stimmen.length === 5 && !sicherWelt(stimmen) && stimmen.filter(x => x === 'RENDERED' || x === 'FILMED').length >= 3;
export const stilVon = regie => { const m = /### STYLE: (\w+)(?: (\w+))?/.exec(String(regie || '')); return m ? { stil: { lines: 'linien', drawn: 'flach', world: 'welt' }[m[1]] || 'welt', art: m[2] === 'filmed' ? 'gefilmt' : 'gerendert' } : null; };
export const stilZeile = s => `### STYLE: ${{ linien: 'lines', flach: 'drawn', welt: 'world' }[s.stil]}${s.stil === 'welt' ? s.art === 'gefilmt' ? ' filmed' : ' rendered' : ''}`;
