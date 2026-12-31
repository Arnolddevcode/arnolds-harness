// Freies Material (CC0) von Poly Haven: Foto-Himmel, Oberflaechen, Modelle. Liegt einmal fuer alle Projekte unter DATEN/material und wird von echtfilm.py benutzt
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import { DATEN } from './konfig.mjs';
export const ORDNER = path.join(DATEN, 'material'); const API = 'https://api.polyhaven.com', KOPF = { 'user-agent': 'Arnolds-Harness' }, NAME = /^[a-z0-9_-]{2,60}$/i;
const holen = async (u, ms = 25000) => { const r = await fetch(u, { headers: KOPF, signal: AbortSignal.timeout(ms) }); if (!r.ok) throw new Error(`${new URL(u).host}: ${r.status}`); return r; }; let liste = null;
export const vorhanden = id => { try { return fs.readdirSync(ORDNER).some(f => f === id || f.startsWith(id + '_diff') || f.startsWith(id + '_') && /\.hdr$/.test(f)); } catch { return false; } };
const ART = { 0: 'himmel', 1: 'oberflaeche', 2: 'modell' };
export function bewerten(alle, worte, art) {      // Treffer nach Woertern in Name, Schlagworten und Gruppen; beliebte zuerst
  const w = String(worte).toLowerCase().split(/[^a-z0-9]+/).filter(x => x.length > 2); return Object.entries(alle).filter(([, a]) => !art || ART[a.type] === art).map(([id, a]) => { const n = `${id} ${a.name}`.toLowerCase(), t = [...(a.tags || []), ...(a.categories || [])].join(' ').toLowerCase(), z = w.reduce((s, x) => s + (n.includes(x) ? 3 : 0) + (t.includes(x) ? 2 : 0), 0); return { id, art: ART[a.type], name: a.name, tags: (a.tags || []).slice(0, 6), z: z ? z + Math.min(1, (a.download_count || 0) / 2e5) : 0 }; }).filter(x => x.z).sort((a, b) => b.z - a.z);
}
export async function suchen(worte, art = '') { liste ||= await (await holen(API + '/assets')).json(); return bewerten(liste, worte, art).slice(0, 10).map(x => ({ ...x, da: vorhanden(x.id) })); }
// Welche Dateien gehoeren zu einem Eintrag? Himmel 4k, Oberflaechen 2k mit Farbe, Relief, Rauheit; Modelle als glTF 2k
export function dateien(id, f) {
  const l = [], nimm = (q, n) => q?.url && l.push({ url: q.url, md5: q.md5, size: q.size || 0, n }); if (f.hdri) { const s = f.hdri['4k'] ? '4k' : Object.keys(f.hdri)[0]; nimm(f.hdri[s]?.hdr, `${id}_${s === '4k' ? '4k' : '2k'}.hdr`); return l; }
  if (f.gltf) { const s = f.gltf['2k'] ? '2k' : '1k', g = f.gltf[s]?.gltf; nimm(g, `${id}/${id}_${s}.gltf`); for (const [n, q] of Object.entries(g?.include || {})) nimm(q, `${id}/${n}`); return l; }
  for (const [k, e] of [['Diffuse', 'diff'], ['nor_gl', 'nor'], ['Rough', 'rough']]) { const q = f[k]?.['2k'], a = q?.jpg ? 'jpg' : 'png'; nimm(q?.[a], `${id}_${e}.${a}`); } return l;
}
export async function laden(ids, melden = () => {}, signal) {
  const aus = []; fs.mkdirSync(ORDNER, { recursive: true });
  for (const id of ids) {
    if (!NAME.test(id)) throw new Error(`"${id}"`); if (vorhanden(id)) { aus.push({ id, da: true, mb: 0 }); continue; } const l = dateien(id, await (await holen(`${API}/files/${id}`)).json()); if (!l.length) throw new Error(`"${id}"`); let mb = 0;
    for (const x of l) {
      signal?.throwIfAborted?.(); const u = new URL(x.url), z = path.resolve(ORDNER, x.n); if (u.protocol !== 'https:' || !/(^|\.)polyhaven\.(org|com)$/.test(u.hostname)) throw new Error(u.host); if (path.relative(ORDNER, z).startsWith('..') || !/\.(hdr|jpg|png|gltf|bin|exr)$/i.test(z) || x.size > 200e6) throw new Error(x.n);
      melden(`${id}: ${path.basename(z)}`); const b = Buffer.from(await (await holen(x.url, 180000)).arrayBuffer()); if (x.md5 && crypto.createHash('md5').update(b).digest('hex') !== x.md5) throw new Error(`${x.n}: md5`); fs.mkdirSync(path.dirname(z), { recursive: true }); fs.writeFileSync(z + '.teil', b); fs.renameSync(z + '.teil', z); mb += b.length / 1e6;
    } aus.push({ id, mb: Math.round(mb * 10) / 10 });
  } return aus;
}
