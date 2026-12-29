// Zwei Dinge, die wie ein harter Schnitt aussehen, aber keiner sind (29.12.2026: Das Modell baute dort eine neue Szene mit Textresten):
// 1. Schneller Zoom in ein Detail des Bildes oder aus ihm heraus. 2. Film, der am Ende rueckwaerts zum ersten Bild laeuft oder von vorn beginnt (Endlosschleife).
// F = { alle: [Uint8Array g x g], g, dauer }, 30 Bilder je Sekunde. Orte und Fenster als Anteil des Bildes: [links, oben, rechts, unten]
const FPS = 30, klemm = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
// Verkleinert auf n x n und weich gezeichnet: Duenne Linien duerfen dann ein paar Punkte danebenliegen
function weichKlein(B, g, n, weg = [], um = 1) {
  const k = g / n; let o = new Float32Array(n * n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let s = 0, z = 0; for (let j = Math.floor(y * k); j < (y + 1) * k; j++) for (let i = Math.floor(x * k); i < (x + 1) * k; i++) { s += Math.min(170, B[j * g + i]); z++; } o[y * n + x] = s / z; }
  for (const r of weg) for (let y = Math.max(0, Math.floor(r[1] * n)); y < Math.min(n, Math.ceil(r[3] * n)); y++) for (let x = Math.max(0, Math.floor(r[0] * n)); x < Math.min(n, Math.ceil(r[2] * n)); x++) o[y * n + x] = 0;
  for (let u = 0; u < um; u++) { const q = new Float32Array(n * n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let s = 0, w = 0; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const X = x + i, Y = y + j; if (X < 0 || Y < 0 || X >= n || Y >= n) continue; const c = (2 - Math.abs(i)) * (2 - Math.abs(j)); s += o[Y * n + X] * c; w += c; } q[y * n + x] = s / w; } o = q; } return o;
}
function gleich(a, b) { let sa = 0, sb = 0, n = a.length; for (let i = 0; i < n; i++) { sa += a[i]; sb += b[i]; } sa /= n; sb /= n; let p = 0, q = 1e-6, r = 1e-6; for (let i = 0; i < n; i++) { const x = a[i] - sa, y = b[i] - sb; p += x * y; q += x * x; r += y * y; } return p / Math.sqrt(q * r); }
// Wie gut zeigt B den Ausschnitt [x, y, Breite w] von A? Zaehlt nur, was in B zu sehen ist: Beim Zoom darf ringsum etwas verschwinden
function passt(A, na, B, nb, x, y, w) {
  let p = 0, q = 1e-6, r = 1e-6, sa = 0, sb = 0, n = 0; const L = passt.l ||= new Float32Array(nb * nb * 2); for (let j = 0; j < nb; j += 1) for (let i = 0; i < nb; i += 1) { const b = B[j * nb + i], u = (x + (i + .5) / nb * w) * na - .5, v = (y + (j + .5) / nb * w) * na - .5, c = Math.floor(u), d = Math.floor(v); let a = 0; if (c >= 0 && d >= 0 && c < na - 1 && d < na - 1) { const f = u - c, h = v - d, z = d * na + c; a = (A[z] * (1 - f) + A[z + 1] * f) * (1 - h) + (A[z + na] * (1 - f) + A[z + na + 1] * f) * h; } L[n * 2] = a; L[n * 2 + 1] = b; n++; sa += a; sb += b; }
  sa /= n; sb /= n; for (let i = 0; i < n; i++) { const a = L[i * 2] - sa, b = L[i * 2 + 1] - sb, g = b > 0 ? 1 : .35; p += a * b * g; q += a * a * g; r += b * b * g; } return p / Math.sqrt(q * r);
}
// Verfolgt das Fenster von Bild i0 aus Bild fuer Bild (dir = 1 vorwaerts: hinein, -1 rueckwaerts: heraus)
export function fenster(F, i0, dir, { weg = () => [], weit = 24 } = {}) {
  const na = 144, nb = 48, A = weichKlein(F.alle[i0], F.g, na, weg(i0 / FPS), 1), l = [{ i: i0, x: 0, y: 0, w: 1, q: 1 }]; let v = [0, 0, 0];
  for (let i = i0 + dir, n = 0; i >= 0 && i < F.alle.length && n < weit; i += dir, n++) { const B = weichKlein(F.alle[i], F.g, nb, weg(i / FPS), 1), z = l.at(-1); let b = null; const pr = (mx, my, w) => { const x = mx - w / 2, y = my - w / 2, q = passt(A, na, B, nb, x, y, w); if (!b || q > b.q) b = { i, x, y, w, q }; }, mx = z.x + z.w / 2, my = z.y + z.w / 2;
    for (const f of [1.04, 1, .95, .9, .85, .8, .75, .7, .64]) for (let dy = -5; dy <= 5; dy++) for (let dx = -5; dx <= 5; dx++) pr(mx + dx * .03 * z.w, my + dy * .03 * z.w, z.w * f); for (const s of [.012, .005]) { const c = b; for (const f of [.965, .985, 1, 1.015, 1.035]) for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) pr(c.x + c.w / 2 + dx * s * c.w, c.y + c.w / 2 + dy * s * c.w, c.w * (1 + (f - 1) * s / .012)); }
    if (b.q < .5) break; l.push(b); }
  return l;
}
// Stimmen auch die feinen Einzelheiten? Weiche Flaechen echter Kameraaufnahmen (Himmel, Rauch, Strasse) passen verkleinert fast ueberall: vier Fehlalarme in fuenf fremden Videos (29.12.2026).
// Vergleicht nur Kanten: Bild minus Umgebung. Rueckgabe -1 bis 1
export function feinPasst(FA, FB, g, p, weg = []) {
  const n = Math.max(40, Math.min(110, Math.round(p.w * g * .75))), kante = o => { const q = new Float32Array(n * n), R = 3; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let s = 0, z = 0; for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const X = x + i, Y = y + j; if (X < 0 || Y < 0 || X >= n || Y >= n) continue; s += o[Y * n + X]; z++; } q[y * n + x] = o[y * n + x] - s / z; } return q; };
  const nimm = (B, x0, y0, w) => { const o = new Float32Array(n * n), k = Math.max(1, Math.round(w * g / n)); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = Math.round((x0 + (x + .5) / n * w) * g - k / 2), v = Math.round((y0 + (y + .5) / n * w) * g - k / 2); let s = 0; for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) { const X = u + i, Y = v + j; if (X >= 0 && Y >= 0 && X < g && Y < g) s += B[Y * g + X]; } o[y * n + x] = s / k / k; } return o; };
  const B = kante(nimm(FB, 0, 0, 1)); for (const r of weg) for (let y = Math.max(0, Math.floor(r[1] * n)); y < Math.min(n, r[3] * n); y++) for (let x = Math.max(0, Math.floor(r[0] * n)); x < Math.min(n, r[2] * n); x++) B[y * n + x] = 0; let z = { q: -1, ...p, q0: 0 }; z.q = -1;
  for (const s of [.012, .005]) { const c = { ...z }; for (const f of [-2, -1, 0, 1, 2]) for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const w = c.w * (1 + f * s), x = c.x + c.w / 2 + dx * s * c.w - w / 2, y = c.y + c.w / 2 + dy * s * c.w - w / 2, q = gleich(kante(nimm(FA, x, y, w)), B); if (q > z.q) z = { ...z, x, y, w, q }; } } return z.q;
}
// Welche Bilder am Ende gleichen welchen Bildern am Anfang? [[Zeit, Filmzeit, Guete], ...]
export function zeitlauf(F, { weg = () => [], ende = 1.2, anfang = 4 } = {}) {
  const n = 48, N = F.alle.length, K = Array.from({ length: Math.min(N, Math.round(anfang * FPS)) }, (_, i) => weichKlein(F.alle[i], F.g, n, [...weg(i / FPS), ...weg((N - 1) / FPS)], 1)), l = []; for (let i = Math.max(K.length, N - Math.round(ende * FPS)); i < N; i++) { const B = weichKlein(F.alle[i], F.g, n, [...weg(i / FPS), ...weg(0)], 1); let b = [-1, 0]; K.forEach((A, j) => { const q = gleich(A, B); if (q > b[0]) b = [q, j]; }); l.push([i / FPS, b[1] / FPS, b[0]]); } return l;
}
// Wie lange zeichnet sich etwas auf? Zeit, bis im Kasten 93 % der spaeteren Helligkeit stehen
export function aufbau(F, k, ab, weit = 2.6) {
  const g = F.g, i0 = Math.round(ab * FPS), [x0, y0, x1, y1] = k.map(v => Math.round(klemm(v) * (g - 1))), l = []; for (let i = i0; i < Math.min(F.alle.length, i0 + weit * FPS); i++) { let s = 0; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) s += Math.min(170, F.alle[i][y * g + x]); l.push(s); } if (l.length < 8) return null; const h = [...l].sort((a, b) => b - a)[Math.floor(l.length * .15)], n = l.findIndex(s => s >= h * .93); return n < 0 || h <= 0 ? null : Math.round(Math.max(1, n) / FPS * 20) / 20;
}
const rund = v => Math.round(v * 1000) / 1000;
const ruckBei = (F, i) => { const a = F.alle[i], b = F.alle[i - 1]; if (!a || !b) return 99; let s = 0; for (let p = 0; p < a.length; p += 3) s += Math.abs(a[p] - b[p]); return s / (a.length / 3); };
function laufVor(F, weg) {
  if (F.alle.length < 60) return null; const Z = zeitlauf(F, { weg }); { let e = Z.length - 1; while (e > Z.length - 14 && e > 0 && Z[e][2] <= .88) e--; if (e > 0 && Z[e][2] > .88) Z.length = e + 1; }      /* dahinter haengt oft noch ein Stueck Abspann */
  const E = Z.at(-1); let S = []; if (!(E && E[2] > .88 && Z.length > 6)) return null; let schwach = 0; for (let i = Z.length - 1; i >= 0; i--) { if (Z[i][2] < .7 && ++schwach > 1 || Z[i][2] < .45) break; S.unshift(Z[i]); } while (S.length && S[0][2] < .7) S.shift(); while (S.length > 4 && Math.abs(S[0][1] - S[1][1]) < .01 && Math.abs(S[1][1] - S[2][1]) < .01) S.shift();      /* davor stand das Bild nur still */
  { let i = S.length - 1; while (i > 0 && Math.abs(S[i][1] - S[i - 1][1] - 1 / FPS) < .05) i--; if (S.length - i > 3) S = S.slice(i); }      /* laeuft der Film wieder vorwaerts, zaehlt nur dieses Stueck */
  if (S.length < 4) return null; const mt = S.reduce((s, p) => s + p[0], 0) / S.length, mf = S.reduce((s, p) => s + p[1], 0) / S.length, k = S.reduce((s, p) => s + (p[0] - mt) * (p[1] - mf), 0) / S.reduce((s, p) => s + (p[0] - mt) ** 2, 1e-9), j0 = Math.round(S[0][0] * FPS), um = [-6, -5, -4, -3, -2, 2, 3, 4, 5, 6].map(d => ruckBei(F, j0 + d)).filter(x => x < 99).sort((a, b) => a - b), sprung = S[0] !== Z[0] && ruckBei(F, j0) > 1.2 && ruckBei(F, j0) > 2.5 * (um[um.length >> 1] || 0), aus = art => ({ art, ab: rund(S[0][0]), bis: rund(S.at(-1)[0]), von: rund(S[0][1]), nach: rund(S.at(-1)[1]) });
  // Rueckwaerts heisst: Schritt fuer Schritt zurueck, nicht einmal gesprungen. Und die feinen Einzelheiten am Ende muessen denen am Anfang gleichen
  const stufen = S.slice(1).filter((p, i) => p[1] < S[i][1] - .02).length; if (feinPasst(F.alle[Math.round(S.at(-1)[1] * FPS)], F.alle[Math.round(S.at(-1)[0] * FPS)], F.g, { x: 0, y: 0, w: 1 }, [...weg(S.at(-1)[0]), ...weg(0)]) < .42) return null;
  return k < -1.5 && S.at(-1)[1] < .25 && S[0][1] > .3 && stufen > 2 ? aus('zurueck') : Math.abs(k - 1) < .25 && S[0][1] < .15 && sprung ? aus('vorn') : null;
}
// Alles auf einmal: { zooms: [{ art: 'hinein' | 'heraus', ab, bis, punkte: [[t, links, oben, rechts, unten], ...] }], lauf: { art: 'zurueck' | 'vorn', ab, bis, von, nach } | null }
export async function filmzuege(F, { schnitte = [], akzente = [], fahrten = [], weg = () => [], pause = null } = {}) {
  const N = F.alle.length, ruck = i => ruckBei(F, i), zooms = [];
  for (const c of [...schnitte, ...akzente].sort((a, b) => a - b)) { if (c < .3 || c > F.dauer - .1 || zooms.some(z => c > z.ab - .1 && c < z.bis + .15) || fahrten.some(([a, b]) => c > a + .15 && c < b - .15)) continue; await pause?.();
    let i = Math.round(c * FPS) - 1, n = 0; while (n++ < 9 && i > 1 && ruck(i) > 1.2) i--; let j = Math.round(c * FPS) + 1; n = 0; while (n++ < 14 && j < N - 2 && ruck(j + 1) > 1.2) j++;
    const gut = l => { const a = []; for (const p of l) { if (p.q < .7 || a.length && Math.abs(Math.log(p.w / a.at(-1).w)) > .45) break; a.push(p); } while (a.length > 4 && Math.abs(Math.log(a.at(-1).w / a.at(-4).w)) < .02) a.pop(); const q = a.slice(1).map(p => p.q).sort((x, y) => x - y); return a.length > 4 && a.at(-1).w < .67 && q[q.length >> 1] > .76 ? a : null; };
    const echt = (l, a) => { if (!l) return null; const P = l.filter(p => p.w < .9), n = Math.min(4, P.length), q = Array.from({ length: n }, (_, k) => P[Math.round((k + 1) * P.length / n) - 1]).map(p => feinPasst(F.alle[a], F.alle[p.i], F.g, p, weg(p.i / FPS))).sort((x, y) => x - y); return n && q[Math.min(1, n - 1)] > .4 ? l : null; }      /* ein Ausreisser ist erlaubt: Zum Schluss baut sich manchmal schon etwas ab */, je = Math.min(N - 1, j), hin = echt(gut(fenster(F, i, 1, { weg })), i), raus = hin ? null : echt(gut(fenster(F, je, -1, { weg })), je), l = hin || raus?.reverse(); if (!l) continue; while (l.length > 4 && hin && l[1].w > .975) l.shift(); while (l.length > 4 && raus && l.at(-2).w > .975) l.pop(); { const p = hin ? l[0] : l.at(-1); p.x = p.y = 0; p.w = 1; } zooms.push({ art: hin ? 'hinein' : 'heraus', ab: rund(l[0].i / FPS), bis: rund(l.at(-1).i / FPS), punkte: l.map(p => [rund(p.i / FPS), rund(p.x), rund(p.y), rund(p.x + p.w), rund(p.y + p.w)]) }); }
  // Ende = Anfang? Vom letzten Bild rueckwaerts, solange es Bilder vom Anfang sind. Haengt ein langer Abspann daran, endet der Film am Schnitt davor
  let lauf = null; for (const e of [N, ...[...schnitte].reverse().filter(c => c > F.dauer * .5).slice(0, 2).map(c => Math.round(c * FPS))]) { await pause?.(); if (lauf ||= laufVor({ alle: F.alle.slice(0, e), g: F.g, dauer: e / FPS }, weg)) break; }
  if (lauf) for (const z of zooms) if (z.ab < lauf.ab && z.bis > lauf.ab) { z.punkte = z.punkte.filter(p => p[0] <= lauf.ab + .01); z.bis = lauf.ab; }
  return { zooms: zooms.filter(z => z.punkte.length > 2), lauf };
}
