// Rendert film.py mit Blender (Baukasten echtfilm.py): pruefen ohne Grafikkarte, Probe, voller Lauf mit Fortsetzen und Anhalten. Danach setzt nachher.js die Bilder zusammen (fertig.html)
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { spawn } from 'node:child_process';
const nummer = s => { const m = /(\d+)\.(\d+)/.exec(s || ''); return m ? Number(m[1]) * 100 + Number(m[2]) : 0; };
// Neueste Blender-Fassung ab 4.2: installiert, bei Steam oder tragbar im Projekt
export function blenderFinden(ordner = '') {
  const l = [], dazu = p => { try { if (fs.existsSync(p)) l.push([nummer(path.basename(path.dirname(p))) || 1, p]); } catch {} }, unter = d => { try { return fs.readdirSync(d, { withFileTypes: true }).filter(e => e.isDirectory()).map(e => path.join(d, e.name)); } catch { return []; } };
  for (const w of [process.env.ProgramFiles, process.env['ProgramFiles(x86)'], process.env.ProgramW6432]) if (w) { for (const d of unter(path.join(w, 'Blender Foundation'))) dazu(path.join(d, 'blender.exe')); dazu(path.join(w, 'Steam', 'steamapps', 'common', 'Blender', 'blender.exe')); }
  if (process.env.LOCALAPPDATA) for (const d of unter(path.join(process.env.LOCALAPPDATA, 'Programs')).filter(x => /blender/i.test(x))) dazu(path.join(d, 'blender.exe'));
  if (ordner) for (const d of unter(ordner).filter(x => /blender|render|tool/i.test(path.basename(x)))) { dazu(path.join(d, 'blender.exe')); for (const e of unter(d).filter(x => /blender/i.test(path.basename(x)))) dazu(path.join(e, 'blender.exe')); }
  return l.filter(([n]) => n === 1 || n >= 402).sort((a, b) => b[0] - a[0])[0]?.[1] || null;
}
// Die Szenen so auf zwei Laeufe verteilen, dass beide etwa gleich lange brauchen
export function aufteilen(welten, zwei) { if (!zwei || welten.length < 2) return [welten.map(w => w.nr)]; const L = [[0, []], [0, []]]; for (const w of [...welten].sort((a, b) => (b.offen ?? b.bis - b.von) - (a.offen ?? a.bis - a.von))) { const z = L[0][0] <= L[1][0] ? L[0] : L[1]; z[0] += (w.offen ?? w.bis - w.von) + .4; z[1].push(w.nr); } return L.map(z => z[1].sort((a, b) => a - b)).filter(z => z.length); }
// Eine Zeile der Ausgabe -> Ereignis. Alles andere von Blender ist Rauschen
export function zeileLesen(z) {
  const m = /^(FILM|PRUEF|WELT|BILD|FERTIG|MATERIAL|FEHLER|ANGEHALTEN|DING)\b ?(.*)$/.exec(z.trim()); if (!m) return null; const [, art, rest] = m;
  if (art === 'FILM') try { return { art, film: JSON.parse(rest) }; } catch { return null; }
  if (art === 'BILD') { const [w, b, s] = rest.split(' ').map(Number); return { art, welt: w, bild: b, sek: s }; }
  if (art === 'FERTIG' || art === 'WELT') return { art, welt: Number(rest.split(' ')[0]), text: rest };
  return { art, text: rest };
}
function einLauf(blender, args, { ordner, signal, melden, laufend }) {
  return new Promise(res => {
    const p = spawn(blender, args, { cwd: ordner, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' } }); laufend.add(p); let rest = '', ende = '', fehler = '';
    try { os.setPriority(p.pid, os.constants.priority.PRIORITY_BELOW_NORMAL); } catch {}
    const lesen = d => { rest += d; const l = rest.split(/\r?\n/); rest = l.pop(); for (const z of l) { const e = zeileLesen(z); if (e) { if (e.art === 'FEHLER') fehler ||= e.text; melden(e); } else if (z.trim()) ende = (ende + z.trim() + '\n').slice(-1500); } };
    p.stdout.setEncoding('utf8'); p.stderr.setEncoding('utf8'); p.stdout.on('data', lesen); p.stderr.on('data', lesen); const ab = () => { try { spawn('taskkill', ['/PID', String(p.pid), '/T', '/F'], { windowsHide: true }); } catch {} }; if (signal?.aborted) ab(); else signal?.addEventListener('abort', ab, { once: true });
    const fertig = code => { laufend.delete(p); signal?.removeEventListener('abort', ab); if (rest) lesen('\n'); res({ code, fehler, ende }); }; p.on('error', e => { fehler ||= e.message; fertig(-1); }); p.on('exit', c => setTimeout(() => fertig(c ?? -1), 120));
  });
}
// art: 'lesen' (nur film.py verstehen) | 'pruefen' | 'probe' | 'voll'. anhalten(): true, sobald eine Nachricht des Nutzers wartet oder die Zeit um ist
export async function rendern({ blender, kit, skript, aus, art, welten = [], material = '', bilder = '0.3,0.7', klein = 1, spp = 44, film = null, signal, anhalten = () => false, melden = () => {} }) {
  const ordner = path.dirname(skript), stopp = path.join(aus, '.stopp'), laufend = new Set(), E = { pruef: [], ding: [], welt: new Map(), bilder: 0, sek: [], fertig: new Set(), film, material: '', fehler: '', angehalten: false }; fs.mkdirSync(aus, { recursive: true }); fs.rmSync(stopp, { force: true });
  const auf = e => { if (e.art === 'FILM') E.film = e.film; else if (e.art === 'PRUEF') { if (!E.pruef.includes(e.text)) E.pruef.push(e.text); } else if (e.art === 'DING') { if (!E.ding.includes(e.text)) E.ding.push(e.text); } else if (e.art === 'WELT') E.welt.set(e.welt, e.text); else if (e.art === 'BILD') { E.bilder++; E.sek.push(e.sek); } else if (e.art === 'FERTIG') E.fertig.add(e.welt); else if (e.art === 'MATERIAL') E.material = e.text; else if (e.art === 'ANGEHALTEN') E.angehalten = true; else if (e.art === 'FEHLER') E.fehler ||= e.text; melden(e, E); };
  const args = nr => ['-b', '--factory-startup', '-P', kit, '--', skript, '--aus', aus, ...(nr.length ? ['--welten', nr.join(',')] : []), '--stopp', stopp, '--material', material, ...(art === 'pruefen' ? ['--nur-pruefen'] : ['--bilder', bilder, '--klein', String(klein), '--spp', String(spp), ...(art === 'lesen' ? ['--nur-lesen'] : [])])];
  // Zwei Laeufe nebeneinander nur mit genug freiem Arbeitsspeicher: Der M5 mit 140 MB braucht je Lauf rund 3 GB
  const alle = (film?.welten || []).filter(w => !welten.length || welten.includes(w.nr)), zwei = os.freemem() > 7.5e9 && alle.length > 1, teile = alle.length ? aufteilen(alle, zwei) : [welten], uhr = setInterval(() => { if (!E.angehalten && anhalten()) { E.angehalten = true; fs.writeFileSync(stopp, ''); } }, 700);
  try {
    const r = await Promise.all(teile.map(t => einLauf(blender, args(t), { ordner, signal, melden: auf, laufend })));
    for (const [i, x] of r.entries()) if (x.code !== 0 && !x.fehler && !signal?.aborted && !E.angehalten) { const y = await einLauf(blender, args(teile[i]), { ordner, signal, melden: auf, laufend }); if (y.code !== 0) E.fehler ||= y.fehler || `Blender ${y.code}: ${y.ende.slice(-500)}`; }      // abgestuerzt: einmal allein fortsetzen
    if (signal?.aborted) E.abgebrochen = true;
  } finally { clearInterval(uhr); fs.rmSync(stopp, { force: true }); for (const p of laufend) try { p.kill(); } catch {} } return E;
}
const js = s => JSON.stringify(s).replace(/</g, '\\u003c');
// fertig.html und bilder/film.js schreiben: Daten fuer nachher.js. Fehlt ein volles Bild, zeigt die Seite das naechste Probebild
export function zusammen({ ordner, aus, film }) {
  const da = d => { const m = {}; try { for (const f of fs.readdirSync(d)) { const x = /^w(\d+)_b(\d+)\.jpg$/.exec(f); if (x) (m[Number(x[1])] ||= []).push(Number(x[2])); } } catch {} for (const k in m) m[k].sort((a, b) => a - b); return m; }, voll = da(aus), probe = da(path.join(aus, 'probe')), spur = {};
  for (const w of film.welten) { if (w.voll === false) delete voll[w.nr]; if (w.probe === false) delete probe[w.nr]; }      // veraltet: Szene, Modell oder Material hat sich seitdem geaendert
  for (const w of film.welten) for (const d of [...(w.voll === false ? [] : [aus]), ...(w.probe === false ? [] : [path.join(aus, 'probe')])]) if (!spur[w.nr]) try { spur[w.nr] = JSON.parse(fs.readFileSync(path.join(d, `spur${w.nr}.json`), 'utf8')); } catch {}
  fs.writeFileSync(path.join(aus, 'film.js'), `window.FILM = ${js({ ...film, voll, probe, spur, ordner: path.relative(ordner, aus).replaceAll('\\', '/') })};`);
  const z = path.join(ordner, 'fertig.html'); fs.writeFileSync(z, `<!doctype html><html><head><meta charset="utf-8"><title>Film</title></head><body>\n<!-- Von FilmRender geschrieben, nicht bearbeiten. Aendere film.py. { breite: ${film.breite}, hoehe: ${film.hoehe}, dauer: ${film.dauer} } -->\n<script src="${path.relative(ordner, aus).replaceAll('\\', '/')}/film.js"></script><script src="nachher.js"></script>\n</body></html>\n`);
  const soll = film.welten.reduce((s, w) => s + Math.round(w.bis * film.fps) - Math.round(w.von * film.fps), 0), ist = film.welten.reduce((s, w) => s + (voll[w.nr]?.length || 0), 0); return { seite: z, soll, ist, voll, probe };
}
export const minuten = (bilder, sek, laeufe) => Math.max(1, Math.round(bilder * sek / Math.max(1, laeufe) / 60));
