// Von Hand: node test/filmmass_probe.mjs vorlage.mp4 [ergebnis.mp4 ...] - misst mit ffmpeg statt mit dem Fenster der App
import { execFileSync } from 'node:child_process'; import { vermessen, drehbuch, vergleichen, G } from '../kern/filmmass.mjs';
export function lies(d, bis = 0) { const o = { maxBuffer: 1e9 }, ff = (...a) => execFileSync('ffmpeg', ['-v', 'error', '-i', d, ...(bis ? ['-t', String(bis)] : []), ...a, '-'], o), roh = ff('-vf', `fps=30,scale=${G}:${G}:flags=area`, '-pix_fmt', 'gray', '-f', 'rawvideo'), n = roh.length / (G * G), alle = Array.from({ length: n }, (_, i) => new Uint8Array(roh.subarray(i * G * G, (i + 1) * G * G)));
  let ton = null; try { const p = ff('-ac', '1', '-ar', '8000', '-f', 'f32le'); ton = new Float32Array(p.buffer.slice(p.byteOffset, p.byteOffset + p.length)); } catch {}
  return { alle, ton, dauer: n / 30 }; }
const [v, ...e] = process.argv.slice(2), bis = 17.2667; const t0 = Date.now(), V = vermessen(lies(v, bis)); console.log(drehbuch(V)); console.log('Rechenzeit', Date.now() - t0, 'ms');
for (const x of e) { const E = vermessen(lies(x)), r = vergleichen(V, E); console.log('\n=====', x.split(/[\\/]/).slice(-2).join('/'), 'NOTE', r.note.toFixed(1), JSON.stringify(Object.fromEntries(Object.entries(r.teile).map(([k, w]) => [k, +w.toFixed(2)])))); r.maengel.forEach(m => console.log(' -', m)); }
