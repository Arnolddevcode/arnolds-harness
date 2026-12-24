// Bilder vermessen: Qwen findet Gegenstaende im Bild sehr genau (gemessen 22.12.2026: ganzes Auto 97 % deckungsgleich), schaetzt aber sein eigenes
// Ergebnis viel zu gut ein ("7/10" fuer etwas, das man nicht wiedererkennt). Darum fragt die App nur nach den Orten und rechnet Abweichung,
// Farben und Note selbst aus.
import { tx } from './sprache.mjs';

export const MAX_OBJEKTE = 14;
const FRAGE = l => `Locate these objects in the image and output their bounding boxes as JSON: ${l.map(x => JSON.stringify(x)).join('; ')}. Format: [{"label": "<exactly as given>", "bbox_2d": [x1, y1, x2, y2]}] with integer coordinates from 0 to 1000 relative to the image width and height. Leave out an object that is not visible. Only JSON.`;
// Antwort des Modells -> Map(name -> [x1, y1, x2, y2] in 0..1). Unsinnige Kaesten fallen weg
export function orteLesen(text, objekte) {
  const m = new Map(), a = String(text).indexOf('['), e = String(text).lastIndexOf(']'); if (a < 0 || e < a) return m; let l; try { l = JSON.parse(text.slice(a, e + 1)); } catch { return m; }
  const kl = x => String(x).toLowerCase().replace(/[^a-z0-9äöüß]+/g, ' ').trim();
  for (const [i, x] of (Array.isArray(l) ? l : []).entries()) { const b = x?.bbox_2d || x?.bbox; if (!Array.isArray(b) || b.length !== 4 || !b.every(Number.isFinite)) continue; const o = objekte.find(q => kl(q) === kl(x.label)) || objekte.find(q => kl(x.label).includes(kl(q)) || kl(q).includes(kl(x.label))) || (l.length === objekte.length ? objekte[i] : null);
    const k = [Math.min(b[0], b[2]), Math.min(b[1], b[3]), Math.max(b[0], b[2]), Math.max(b[1], b[3])].map(v => Math.min(1, Math.max(0, v / 1000))); if (o && !m.has(o) && k[2] - k[0] > .002 && k[3] - k[1] > .002) m.set(o, k); }
  return m;
}
// Zweimal dieselbe Stelle fuer zwei Namen heisst: eins davon ist nicht zu sehen, und das Modell nahm das aehnlichste. Gibt Map(name -> gleich wie) zurueck
export function doppelte(objekte, m) {
  const r = new Map(); for (const [i, o] of objekte.entries()) for (const q of objekte.slice(0, i)) { const a = m.get(o), b = m.get(q); if (!a || !b || r.has(q)) continue;
    const s = Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1])), f = k => (k[2] - k[0]) * (k[3] - k[1]); if (s / (f(a) + f(b) - s) > .75) { r.set(o, q); break; } }
  return r;
}
// frage(bildBlock, text) -> Antwort des Modells
export const orte = async (frage, block, objekte) => orteLesen(await frage(block, FRAGE(objekte)), objekte);

// ---------- Farben: p = { w, h, d } mit d = BGRA ----------
const hex = c => '#' + c.map(x => Math.round(Math.min(255, Math.max(0, x))).toString(16).padStart(2, '0')).join('');
const hell = c => .2126 * c[0] + .7152 * c[1] + .0722 * c[2];
export function farben(p, [x1, y1, x2, y2]) {
  const l = [], a = Math.floor(x1 * p.w), b = Math.max(a + 1, Math.ceil(x2 * p.w)), c = Math.floor(y1 * p.h), d = Math.max(c + 1, Math.ceil(y2 * p.h));
  for (let y = c; y < Math.min(d, p.h); y++) for (let x = a; x < Math.min(b, p.w); x++) { const i = 4 * (y * p.w + x); l.push([p.d[i + 2], p.d[i + 1], p.d[i]]); }
  l.sort((m, n) => hell(m) - hell(n)); const mit = q => [0, 1, 2].map(k => q.reduce((s, z) => s + z[k], 0) / q.length), n = Math.max(1, Math.round(l.length * .06));
  return { mittel: mit(l), dunkel: mit(l.slice(0, n)), hell: mit(l.slice(-n)) };
}
function raster(p, gw, gh) { const r = []; for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) { let s = [0, 0, 0], n = 0; for (let j = Math.floor(y * p.h / gh); j < Math.max(Math.floor(y * p.h / gh) + 1, Math.floor((y + 1) * p.h / gh)); j++) for (let i = Math.floor(x * p.w / gw); i < Math.max(Math.floor(x * p.w / gw) + 1, Math.floor((x + 1) * p.w / gw)); i++) { const k = 4 * (j * p.w + i); s[0] += p.d[k + 2]; s[1] += p.d[k + 1]; s[2] += p.d[k]; n++; } r.push(s.map(v => v / n)); } return r; }

// ---------- Vergleich ----------
const pr = v => (100 * v).toFixed(1), mitte = b => [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2], gr = b => [b[2] - b[0], b[3] - b[1]];
// Farbe und Aufbau des ganzen Bildes, je 0..1
export function gesamt(a, b) {
  const A = raster(a, 24, 14), B = raster(b, 24, 14), k = v => Math.sqrt(v / 255), farbe = Math.max(0, 1 - A.reduce((s, x, i) => s + (Math.abs(k(x[0]) - k(B[i][0])) + Math.abs(k(x[1]) - k(B[i][1])) + Math.abs(k(x[2]) - k(B[i][2]))) / 3, 0) / A.length / .3);
  const C = raster(a, 48, 27).map(x => k(hell(x))), D = raster(b, 48, 27).map(x => k(hell(x))), m = l => l.reduce((s, x) => s + x, 0) / l.length, mc = m(C), md = m(D); let z = 0, n1 = 0, n2 = 0; C.forEach((x, i) => { z += (x - mc) * (D[i] - md); n1 += (x - mc) ** 2; n2 += (D[i] - md) ** 2; });
  return { farbe, aufbau: n1 && n2 ? Math.max(0, z / Math.sqrt(n1 * n2)) : 0 };
}
// Farbstich und Helligkeit des ganzen Bildes in Worten: Ein zu starkes Licht faerbt alles, in den einzelnen Zeilen geht das unter
export function stich(a, b) {
  const s = raster(a, 1, 1)[0], i = raster(b, 1, 1)[0], q = c => c.map(x => x / Math.max(1, c[0] + c[1] + c[2])), d = q(i).map((x, k) => x - q(s)[k]), g = d.indexOf(Math.max(...d)), v = hell(i) / Math.max(1, hell(s)), t = [];
  if (d[g] > .05) t.push([tx('zu rot'), tx('zu gruen'), tx('zu blau')][g] + ', ' + tx('Lichter dieser Farbe schwaecher und Grundlicht in der Gegenfarbe staerker')); if (v > 1.3) t.push(tx('zu hell')); if (v < .75) t.push(tx('zu dunkel'));
  return tx`- Ganzes Bild: Farbe Soll ${hex(s)}, Ist ${hex(i)}: ${t.join('; ') || tx('passt')}`;
}
export function lageNote(soll, ist) { if (!ist) return 0; const [sx, sy] = mitte(soll), [ix, iy] = mitte(ist), [sw, sh] = gr(soll), [iw, ih] = gr(ist), v = (p, q) => Math.min(p, q) / Math.max(p, q); return Math.exp(-Math.hypot(sx - ix, sy - iy) / .08) * Math.sqrt(v(sw, iw) * v(sh, ih)); }
// soll, ist: Maps aus orte(); a = Vorlage, b = Ergebnis (Pixel). Gibt { note, text } zurueck
export function vergleichen(objekte, soll, ist, a, b) {
  const zeilen = [], maengel = []; let summe = 0, zahl = 0;
  const dopp = doppelte(objekte, soll);
  for (const o of objekte) {
    const s = soll.get(o), i = ist.get(o); if (!s || dopp.has(o)) continue; zahl++; const g = lageNote(s, i); summe += g;
    if (!i) { zeilen.push(tx`- ${o}: FEHLT in deinem Ergebnis oder ist nicht zu erkennen (Soll: Mitte ${pr(mitte(s)[0])} | ${pr(mitte(s)[1])}, Groesse ${pr(gr(s)[0])} x ${pr(gr(s)[1])})`); maengel.push([1, o]); continue; }
    const [sx, sy] = mitte(s), [ix, iy] = mitte(i), [sw, sh] = gr(s), [iw, ih] = gr(i), fs = farben(a, s), fi = farben(b, i), t = [], dx = ix - sx, dy = iy - sy, rw = iw / sw, rh = ih / sh, dh = hell(fi.mittel) - hell(fs.mittel);
    if (Math.abs(dx) > .012) t.push(dx > 0 ? tx`${pr(dx)} zu weit rechts` : tx`${pr(-dx)} zu weit links`); if (Math.abs(dy) > .012) t.push(dy > 0 ? tx`${pr(dy)} zu tief` : tx`${pr(-dy)} zu hoch`);
    if (rw > 1.1 || rw < .9) t.push(tx`Breite ${rw.toFixed(2)}-fach`); if (rh > 1.1 || rh < .9) t.push(tx`Hoehe ${rh.toFixed(2)}-fach`); if (Math.abs(dh) > 14) t.push(dh > 0 ? tx('zu hell') : tx('zu dunkel'));
    zeilen.push(`- ${o}: ${t.length ? t.join(', ') : tx('Lage und Groesse passen')}. ` + tx`Farbe Soll ${hex(fs.mittel)} (hell ${hex(fs.hell)}), Ist ${hex(fi.mittel)} (hell ${hex(fi.hell)})`); maengel.push([1 - g, o]);
  }
  const { farbe, aufbau } = gesamt(a, b), lage = zahl ? summe / zahl : 0, note = 10 * (.5 * lage + .25 * farbe + .25 * aufbau);
  zeilen.unshift(stich(a, b)); maengel.sort((x, y) => y[0] - x[0]);
  return { note, lage, farbe, aufbau, text: tx`GEMESSENE NOTE: ${note.toFixed(1)}/10 (Lage und Groesse ${(10 * lage).toFixed(1)}, Farben ${(10 * farbe).toFixed(1)}, Hell-Dunkel-Aufbau ${(10 * aufbau).toFixed(1)}). Nenne diese Note, nicht deine eigene Schaetzung. Alle Angaben in % der Bildbreite bzw. Bildhoehe, 0 | 0 ist links oben.\n${zeilen.join('\n')}\n${tx`Zuerst beheben: ${maengel.slice(0, 4).map(x => x[1]).join(', ')}`}` };
}
// Eine Vorlage beschreiben: Orte in 0..1 zum direkten Einsetzen in kameraAusPunkten
export function beschreiben(objekte, m, p) {
  const dopp = doppelte(objekte, m), z = objekte.map(o => { const b = m.get(o); if (!b) return tx`- ${o}: nicht gefunden`; if (dopp.has(o)) return tx`- ${o}: dieselbe Stelle wie ${dopp.get(o)}, also nicht zu sehen. Lass es in der Liste weg.`; const f = farben(p, b), [x, y] = mitte(b), [w, h] = gr(b); return tx`- ${o}: Mitte u ${x.toFixed(3)} v ${y.toFixed(3)}, von ${b[0].toFixed(3)} | ${b[1].toFixed(3)} bis ${b[2].toFixed(3)} | ${b[3].toFixed(3)} (Breite ${w.toFixed(3)}, Hoehe ${h.toFixed(3)}), Farbe ${hex(f.mittel)}, hell ${hex(f.hell)}, dunkel ${hex(f.dunkel)}`; });
  const g = raster(p, 8, 5).map(hex), r = [0, 1, 2, 3, 4].map(j => '[' + g.slice(j * 8, j * 8 + 8).map(c => `'${c}'`).join(', ') + ']');
  return `${z.join('\n')}\n${tx('Farbtabelle des Bildes (5 Zeilen von oben, 8 Spalten), so in lichtEinstellen einsetzen:')}\n[${r.join(',\n ')}]`;
}
