// node test/film.test.mjs   MP4-Aufbau und die Auffaelligkeiten beim Ansehen. Die Aufnahme selbst braucht Electron
import { mp4 } from '../kern/mp4.mjs'; import { auffaelliges } from '../kern/film.mjs';
let falsch = 0; const ok = (n, f) => { try { f(); console.log('ok    ', n); } catch (e) { falsch++; console.log('FEHLER', n, e.message); } }, soll = (w, t) => { if (!w) throw new Error(t); };
const boxen = (b, a = 0, e = b.length) => { const l = []; while (a < e) { const n = b.readUInt32BE(a); l.push([b.toString('latin1', a + 4, a + 8), a, n]); if (n < 8) throw new Error('Laenge ' + n); a += n; } if (a !== e) throw new Error('Rest'); return l; };
ok('MP4: Kasten passen genau, Zeiger treffen die Daten', () => {
  const t = (n, k) => ({ key: k, d: Buffer.alloc(n, n) }), b = mp4({ bild: { breite: 640, hoehe: 360, fps: 30, avcC: Buffer.from([1, 100, 0, 30]), teile: [t(50, true), t(20), t(30)] }, ton: { rate: 48000, kanaele: 2, asc: Buffer.from([17, 144]), teile: [Buffer.alloc(9, 200), Buffer.alloc(7, 201)] } });
  const o = boxen(b); soll(o.map(x => x[0]).join() === 'ftyp,moov,mdat', o.map(x => x[0]).join()); const spuren = boxen(b, o[1][1] + 8, o[1][1] + o[1][2]).filter(x => x[0] === 'trak'); soll(spuren.length === 2, 'Spuren');
  const z = []; for (let i = b.indexOf('stco'); i > 0; i = b.indexOf('stco', i + 4)) z.push(b.readUInt32BE(i + 12)); soll(b[z[0]] === 50 && b[z[0] + 50] === 20 && b[z[1]] === 200 && z[1] === z[0] + 100, z.join());
});
ok('Standbild, Schwarz und Schnitt werden gemeldet, ruhige Bewegung nicht', () => {
  const m = Array.from({ length: 40 }, (_, i) => ({ t: i * .25, hell: i > 34 ? 1 : 90, diff: i > 9 && i < 20 ? 0 : i === 25 ? 70 : 1.2 })), l = auffaelliges(m, 10); soll(l.length === 3 && /8\.[78]/.test(l.join()) && /2\.5-4\.8/.test(l.join()) && /6\.[23]/.test(l[2]), l.join(' | ')); soll(!auffaelliges(m.slice(0, 9).map(x => ({ ...x, diff: .5 })), 2).length, 'Fehlalarm');
});
{ const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path'), { rendert } = await import('../kern/render.mjs'), T = fs.mkdtempSync(path.join(os.tmpdir(), 'film-'));
  fs.writeFileSync(path.join(T, 'f.py'), "film(5)\nfilm_rendern('x.mp4')"); fs.writeFileSync(path.join(T, 'g.py'), "print('nur bauen')"); const p = d => rendert(`& "C:\\Blender\\blender.exe" -b -P ${d} -- x.mp4`, { ordner: T });
  ok('Blender-Film neben dem Modell wird gesperrt, reines Bauen nicht', () => soll(p('f.py') && !p('g.py'), p('f.py') + ' | ' + p('g.py'))); fs.rmSync(T, { recursive: true, force: true }); }
process.exit(falsch ? 1 : 0);
