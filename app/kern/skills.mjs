// Skills: Ordner mit einer SKILL.md (Name, Beschreibung, Anleitung) und beliebigen Hilfsdateien. Das Modell sieht erst nur Name und
// Beschreibung und laedt die Anleitung mit dem Werkzeug Skill, wenn sie zur Aufgabe passt.
import { tx } from './sprache.mjs';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { DATEN, TMP, einst, imOrdner } from './konfig.mjs';
// Fachanleitungen, die mit der App kommen. Gleicher Name bei den eigenen Skills des Nutzers hat Vorrang.
const EINGEBAUT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'anleitungen');
export const EIGENE = path.join(DATEN, 'skills'); fs.mkdirSync(EIGENE, { recursive: true });
const NAME = /^[a-z0-9][a-z0-9._-]{0,63}$/i;

export function kopfLesen(t) {
  const m = /^﻿?---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(t); if (!m) return { name: '', description: '', text: t.trim() };
  const z = m[1].split(/\r?\n/), o = {};
  for (let i = 0; i < z.length; i++) {
    const k = /^([\w-]+):\s*(.*)$/.exec(z[i]); if (!k) continue; let v = k[2].trim();
    if (/^[>|][+-]?$/.test(v) || (v === '' && /^\s+\S/.test(z[i + 1] || ''))) { const l = []; while (/^\s+\S/.test(z[i + 1] || '')) l.push(z[++i].trim()); v = l.join(' ').trim(); }
    o[k[1].toLowerCase()] = v.replace(/^(["'])([\s\S]*)\1$/, '$2');
  }
  // Manche Autoren lassen die Beschreibung leer: dann der erste richtige Absatz
  const text = t.slice(m[0].length).trim(), da = /\p{L}{3}/u.test(o.description || '') ? o.description : text.split(/\r?\n\s*\r?\n/).find(x => /^\p{L}/u.test(x.trim()) && x.length > 20) || '';
  return { name: o.name || '', description: da.replace(/\s+/g, ' ').trim(), text };
}
function ordnerLesen(wurzel, art) {
  let l; try { l = fs.readdirSync(wurzel, { withFileTypes: true }); } catch { return []; }
  return l.filter(e => e.isDirectory() || e.isSymbolicLink()).map(e => {
    const o = path.join(wurzel, e.name);
    try { const k = kopfLesen(fs.readFileSync(path.join(o, 'SKILL.md'), 'utf8')); return { name: e.name, beschreibung: k.description.slice(0, 1000), ordner: o, art }; } catch { return null; }
  }).filter(x => x && NAME.test(x.name));
}
// Reihenfolge = Vorrang bei gleichem Namen: Projekt, eigene, fremde (von Claude Code und anderen; die schaltet der Nutzer einzeln ein)
export function alle(ordner) {
  const orte = [...(ordner ? ['.acode', '.agents', '.claude'].map(x => [path.join(ordner, x, 'skills'), 'projekt']) : []), [EIGENE, 'eigen'], [EINGEBAUT, 'eingebaut'],
    ...['.agents', '.claude'].map(x => [path.join(os.homedir(), x, 'skills'), 'fremd'])];
  const m = new Map();
  for (const [o, a] of orte) for (const s of ordnerLesen(o, a)) if (!m.has(s.name.toLowerCase())) m.set(s.name.toLowerCase(), { ...s, an: a === 'fremd' ? einst.skillsAn.includes(s.name) : !einst.skillsAus.includes(s.name) });
  return [...m.values()].sort((a, b) => a.name.localeCompare(b.name));
}
export const aktive = ordner => alle(ordner).filter(s => s.an);
export function schalten(name, an) {
  const fremd = alle().find(x => x.name === name)?.art === 'fremd', l = fremd ? 'skillsAn' : 'skillsAus', drin = fremd ? an : !an;
  einst[l] = einst[l].filter(x => x !== name); if (drin) einst[l].push(name);
}
function dateienIn(o, basis = o, l = []) {
  for (const e of fs.readdirSync(o, { withFileTypes: true })) { if (l.length > 80) break; const p = path.join(o, e.name); if (e.isDirectory()) dateienIn(p, basis, l); else l.push(path.relative(basis, p)); }
  return l;
}
export function laden(name, ordner, eingabe = '') {
  const gesucht = String(name).toLowerCase().replace(/^\//, ''), s = aktive(ordner).find(x => x.name.toLowerCase() === gesucht); if (!s) return null;
  const k = kopfLesen(fs.readFileSync(path.join(s.ordner, 'SKILL.md'), 'utf8')), d = dateienIn(s.ordner).filter(x => x !== 'SKILL.md');
  // In der fertigen App liegen die eingebauten Anleitungen im Archiv app.asar, das PowerShell und Blender nicht lesen koennen: Hilfsdateien auspacken
  // Immer alle: blender-clip baut auf den Teilen von nachbau auf
  if (s.art === 'eingebaut' && d.length) { const wurzel = path.dirname(s.ordner); for (const n of fs.readdirSync(wurzel)) { const z = path.join(DATEN, 'anleitungen', n), l = dateienIn(path.join(wurzel, n)).filter(x => x !== 'SKILL.md'); if (l.length) fs.mkdirSync(z, { recursive: true }); for (const x of l) fs.writeFileSync(path.join(z, path.basename(x)), fs.readFileSync(path.join(wurzel, n, x))); } s.ordner = path.join(DATEN, 'anleitungen', path.basename(s.ordner)); }
  const text = k.text.replaceAll('$ARGUMENTS', () => eingabe).replaceAll('${CLAUDE_SKILL_DIR}', () => s.ordner).replaceAll('SKILLORDNER', () => s.ordner);
  return { s, text: tx`Skill "${s.name}". Ordner: ${s.ordner}${d.length ? tx`\nWeitere Dateien darin (bei Bedarf mit Read lesen oder ausfuehren): ${d.slice(0, 60).join(', ')}` : ''}\nBefolge diese Anleitung fuer die aktuelle Aufgabe. Nennt sie Werkzeuge, die du nicht hast, nimm das passende eigene.\n\n${text.slice(0, 60000)}` };
}
export function entfernen(name) {
  const p = path.join(EIGENE, name);
  if (!NAME.test(name) || !imOrdner(p, EIGENE) || !fs.existsSync(p)) throw new Error(tx('Diesen Skill gibt es bei den eigenen nicht.'));
  fs.rmSync(p, { recursive: true, force: true });
}
export function erstellen(name, beschreibung, anleitung) {
  if (!NAME.test(name)) throw new Error(tx('Der Name darf nur Buchstaben, Ziffern, Punkt, - und _ enthalten.'));
  const o = path.join(EIGENE, name); if (fs.existsSync(o)) throw new Error(tx('Einen Skill mit diesem Namen gibt es schon.'));
  fs.mkdirSync(o); fs.writeFileSync(path.join(o, 'SKILL.md'), `---\nname: ${name}\ndescription: ${String(beschreibung).replace(/\s+/g, ' ').trim()}\n---\n\n${String(anleitung).trim()}\n`); return o;
}

// ---------- Aus dem Netz ----------
async function netz(u) {
  const r = await fetch(u, { signal: AbortSignal.timeout(25000), headers: { 'user-agent': 'Arnolds-Harness' } }); if (r.ok) return r;
  throw new Error(r.status === 403 && /api\.github/.test(u) ? tx('GitHub lässt gerade keine weiteren Anfragen zu. Versuch es in einer Stunde noch einmal.') : r.status === 404 ? tx('Das gibt es dort nicht.') : tx`Fehler ${r.status} von ${new URL(u).host}.`);
}
export async function suchen(q) {
  const j = await (await netz('https://skills.sh/api/search?limit=12&q=' + encodeURIComponent(q))).json();
  return (j.skills || []).map(s => ({ quelle: s.id, name: s.name, von: s.source, zahl: s.installs || 0 }));
}
// quelle: "besitzer/projekt/skill" oder ein GitHub-Link auf den Ordner. Laedt nur in einen Zwischenordner; aktiv wird der Skill erst mit
// uebernehmen(), also nachdem der Nutzer die Anleitung gesehen und zugestimmt hat.
export async function holen(quelle) {
  const t = String(quelle).trim().replace(/^https?:\/\/(www\.)?(skills\.sh|github\.com)\//i, '').replace(/\/+$/, '').split('/'); let zweig = 'HEAD', pfad;
  if (t.length < 2 || t.some(x => !/^[\w.-]+$/.test(x) || x === '..')) throw new Error(tx('Diese Quelle kenne ich nicht. Nimm einen GitHub-Link oder besitzer/projekt/skill.'));
  const repo = t.slice(0, 2).join('/').replace(/\.git$/, '');
  if (['tree', 'blob'].includes(t[2])) { zweig = t[3]; pfad = t.slice(4).join('/').replace(/\/?SKILL\.md$/, ''); } else pfad = t.slice(2).join('/');
  const baum = (await (await netz(`https://api.github.com/repos/${repo}/git/trees/${zweig}?recursive=1`)).json()).tree.filter(x => x.type === 'blob');
  const k = baum.filter(x => /(^|\/)SKILL\.md$/.test(x.path)).map(x => x.path.replace(/\/?SKILL\.md$/, '')), ende = x => path.posix.basename(x);
  const o = k.find(x => x === pfad && (pfad || k.length === 1)) ?? (pfad ? k.find(x => ende(x) === ende(pfad)) : k.length === 1 ? k[0] : undefined);
  if (o === undefined) throw new Error(k.length ? tx`Welcher Skill? In ${repo} gibt es: ${k.map(x => ende(x) || tx(tx('(Hauptordner)'))).slice(0, 40).join(', ')}` : tx`In ${repo} gibt es keine SKILL.md.`);
  const d = baum.filter(x => o === '' || x.path.startsWith(o + '/'));
  if (d.length > 250 || d.reduce((n, x) => n + x.size, 0) > 15e6) throw new Error(tx('Der Skill ist zu groß (mehr als 250 Dateien oder 15 MB).'));
  const name = (ende(o) || repo.split('/')[1]).replace(/[^\w.-]/g, '-'), tmp = path.join(TMP, 'skill_' + crypto.randomBytes(4).toString('hex'));
  for (let i = 0; i < d.length; i += 8) await Promise.all(d.slice(i, i + 8).map(async x => {
    const z = path.join(tmp, o ? x.path.slice(o.length + 1) : x.path); if (!imOrdner(z, tmp)) throw new Error(tx('Unerlaubter Pfad im Skill.'));
    const b = Buffer.from(await (await netz(`https://raw.githubusercontent.com/${repo}/${zweig}/${x.path.split('/').map(encodeURIComponent).join('/')}`)).arrayBuffer());
    fs.mkdirSync(path.dirname(z), { recursive: true }); fs.writeFileSync(z, b);
  }));
  const kopf = kopfLesen(fs.readFileSync(path.join(tmp, 'SKILL.md'), 'utf8')), prog = d.filter(x => /\.(py|js|mjs|ts|sh|ps1|bat|cmd|exe|rb)$/i.test(x.path));
  return { name, tmp, repo, beschreibung: kopf.description, dateien: d.length, programme: prog.length, schon: fs.existsSync(path.join(EIGENE, name)), vorschau: kopf.text.slice(0, 6000) };
}
export function uebernehmen(h) {
  if (!NAME.test(h.name)) throw new Error(tx('Ungültiger Name.'));
  const z = path.join(EIGENE, h.name); fs.rmSync(z, { recursive: true, force: true }); fs.cpSync(h.tmp, z, { recursive: true }); verwerfen(h);
  einst.skillsAus = einst.skillsAus.filter(x => x !== h.name); return z;
}
export function verwerfen(h) { if (h?.tmp && imOrdner(h.tmp, TMP)) fs.rmSync(h.tmp, { recursive: true, force: true }); }
export const frageText = h => tx`Quelle: github.com/${h.repo}\n${h.dateien} ${h.dateien === 1 ? tx('Datei') : tx('Dateien')}, ${h.programme ? tx`davon ${h.programme} ausführbare Programme` : tx('keine Programme')}${h.schon ? tx('\nErsetzt den vorhandenen Skill mit diesem Namen.') : ''}\n\n${h.beschreibung}\n\n--- Dieser Anleitung wird das Modell folgen ---\n${h.vorschau}`;
