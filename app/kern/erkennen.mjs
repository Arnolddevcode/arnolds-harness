// Welche lokalen Modelle gibt es auf diesem PC schon? Laeuft beim ersten Start hinter dem Vorhang und in den Einstellungen auf Knopfdruck.
// Gefragt werden nur Adressen auf diesem PC (127.0.0.1) und nur lesend. Gestartet oder veraendert wird nichts, bevor der Nutzer es anklickt.
import { tx } from './sprache.mjs';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawn } from 'node:child_process';

const heim = os.homedir();
const ORTE = () => ({
  ollamaExe: [path.join(process.env.LOCALAPPDATA || '', 'Programs', 'Ollama', 'ollama.exe'), path.join(process.env.ProgramFiles || '', 'Ollama', 'ollama.exe')], ollamaModelle: process.env.OLLAMA_MODELS || path.join(heim, '.ollama', 'models'),
  lms: [path.join(heim, '.lmstudio', 'bin', 'lms.exe'), path.join(heim, '.cache', 'lm-studio', 'bin', 'lms.exe')], lmModelle: [path.join(heim, '.lmstudio', 'models'), path.join(heim, '.cache', 'lm-studio', 'models')]
});
// Was kein Gespraech fuehren kann: Einbettung, Sprache, Bilder, Bewertung
const FREMD = /embed|(^|[-_/])(bge|gte|e5|nomic|minilm|whisper|tts|kokoro|rerank|clip|stable-diffusion|sdxl|flux|mmproj)([-_./]|$)|text-embedding/i;
const KLEIN = 8000;                                           // darunter nimmt die App kein Modell an (Anweisungen und Werkzeuge brauchen allein rund 6000)
const json = async (url, o = {}, ms = 1500) => { const r = await fetch(url, { ...o, signal: AbortSignal.timeout(ms) }); if (!r.ok) throw new Error(String(r.status)); return r.json(); };
const gibt = l => [].concat(l).find(p => p && fs.existsSync(p)) || null;
const gb = n => n ? Math.round(n / 1e8) / 10 : null;

// Jeder Fund: { vorlage, name, url, laeuft, modelle: [{ id, gb, kontext, bilder, werkzeuge }], starten: true, wenn die App das Programm starten kann }
async function ollama(basis, orte) {
  try {
    const l = (await json(basis + '/api/tags')).models || [], modelle = await Promise.all(l.filter(m => !FREMD.test(m.name)).slice(0, 24).map(async m => {
      let i = {}; try { i = await json(basis + '/api/show', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ model: m.name }) }, 2500); } catch {}
      const k = Object.entries(i.model_info || {}).find(([n]) => n.endsWith('.context_length'))?.[1], f = Array.isArray(i.capabilities) ? i.capabilities : null;
      return { id: m.name, gb: gb(m.size), kontext: Number(k) || null, bilder: f ? f.includes('vision') : null, werkzeuge: f ? f.includes('tools') : null, unpassend: !!f && !f.includes('completion') };
    }));
    return { vorlage: 'ollama', name: 'Ollama', url: basis + '/v1', laeuft: true, modelle: modelle.filter(m => !m.unpassend) };
  } catch {}
  // Laeuft nicht: Programm und Modellliste stehen auf der Festplatte
  const exe = gibt(orte.ollamaExe), wurzel = path.join(orte.ollamaModelle, 'manifests'), modelle = [];
  try {
    for (const e of fs.readdirSync(wurzel, { recursive: true, withFileTypes: true })) if (e.isFile() && modelle.length < 24) {
      const t = path.relative(wurzel, path.join(e.parentPath, e.name)).split(path.sep), id = (t[0] === 'registry.ollama.ai' ? t.slice(t[1] === 'library' ? 2 : 1, -1) : t.slice(0, -1)).join('/') + ':' + t.at(-1); if (t.length < 3 || FREMD.test(id)) continue;
      let g = 0; try { g = JSON.parse(fs.readFileSync(path.join(e.parentPath, e.name), 'utf8')).layers.reduce((n, x) => n + (x.size || 0), 0); } catch {} modelle.push({ id, gb: gb(g), kontext: null, bilder: null, werkzeuge: null });
    }
  } catch {}
  return exe || modelle.length ? { vorlage: 'ollama', name: 'Ollama', url: basis + '/v1', laeuft: false, modelle, starten: !!exe } : null;
}
async function lmstudio(basis, orte) {
  try {
    let l; try { l = (await json(basis + '/api/v0/models')).data; } catch { l = (await json(basis + '/v1/models')).data; }
    return { vorlage: 'lmstudio', name: 'LM Studio', url: basis + '/v1', laeuft: true, modelle: (l || []).filter(m => !FREMD.test(m.id) && !/embedding/i.test(m.type || '')).slice(0, 24).map(m => ({ id: m.id, gb: null, kontext: Number(m.loaded_context_length || m.max_context_length) || null, bilder: m.type ? m.type === 'vlm' : null, werkzeuge: Array.isArray(m.capabilities) ? m.capabilities.includes('tool_use') : null })) };
  } catch {}
  const exe = gibt(orte.lms), modelle = [];
  for (const w of orte.lmModelle) try { for (const e of fs.readdirSync(w, { recursive: true, withFileTypes: true })) if (e.isFile() && /\.gguf$/i.test(e.name) && !FREMD.test(e.name) && !/-0000[2-9]-of-/.test(e.name) && modelle.length < 24) modelle.push({ id: e.name.replace(/\.gguf$/i, ''), gb: gb(fs.statSync(path.join(e.parentPath, e.name)).size), kontext: null, bilder: null, werkzeuge: null }); } catch {}
  return exe || modelle.length ? { vorlage: 'lmstudio', name: 'LM Studio', url: basis + '/v1', laeuft: false, modelle, starten: !!exe } : null;
}
// Alles andere, was die OpenAI-Schnittstelle spricht. Der eigene Server (Strata) meldet sich an seinem Modellnamen und wird uebersprungen
async function andere(port, name, vorlage) {
  const basis = `http://127.0.0.1:${port}`;
  try {
    const l = (await json(basis + '/v1/models')).data; if (!Array.isArray(l) || !l.length) return null; let k = null, echt = name;
    if (l.some(m => /strata/i.test(m.owned_by || '') || /gsq-rco/i.test(m.id || ''))) return null;
    try { const p = await json(basis + '/props'); k = Number(p.default_generation_settings?.n_ctx || p.n_ctx) || null; if (p.default_generation_settings) echt = 'llama.cpp'; } catch {}
    return { vorlage: echt === 'llama.cpp' ? 'llamacpp' : vorlage, name: echt, url: basis + '/v1', laeuft: true, modelle: l.filter(m => m.id && !FREMD.test(m.id)).slice(0, 24).map(m => ({ id: String(m.id), anzeige: path.basename(String(m.id).replaceAll('\\', '/')).replace(/\.gguf$/i, ''), gb: null, kontext: k || Number(m.max_model_len || m.context_length || m.meta?.n_ctx_train) || null, bilder: null, werkzeuge: null })) };
  } catch { return null; }
}
const PORTS = [[8080, 'llama.cpp', 'llamacpp'], [8081, 'llama.cpp', 'llamacpp'], [1337, 'Jan', 'eigen'], [5001, 'KoboldCpp', 'eigen'], [8000, 'vLLM', 'eigen'], [5000, 'Text Generation WebUI', 'eigen']];
// melden(fund) wird sofort bei jedem Fund gerufen, damit der Vorhang ihn zeigen kann
export async function erkennen({ melden = () => {}, orte = ORTE(), ports = PORTS, ollamaUrl = 'http://127.0.0.1:11434', lmUrl = 'http://127.0.0.1:1234', eigenerPort = 0 } = {}) {
  const l = await Promise.all([ollama(ollamaUrl, orte), lmstudio(lmUrl, orte), ...ports.filter(p => p[0] !== eigenerPort).map(p => andere(...p))].map(p => p.then(f => { if (f?.modelle.length) melden(f); return f; }).catch(() => null)));
  return l.filter(f => f && (f.modelle.length || f.starten)).map(f => ({ ...f, modelle: f.modelle.map(m => ({ ...m, geht: m.werkzeuge !== false && !(m.kontext && m.kontext < KLEIN), grund: m.werkzeuge === false ? tx('Kann keine Werkzeuge benutzen, nur Text') : m.kontext && m.kontext < KLEIN ? tx`Kontext zu klein (${m.kontext} Tokens)` : '' })).sort((a, b) => b.geht - a.geht || (b.gb || 0) - (a.gb || 0)) })).sort((a, b) => b.laeuft - a.laeuft || b.modelle.length - a.modelle.length);
}
// Auf Klick: Programm starten und warten, bis es antwortet
export async function starten(vorlage, { orte = ORTE(), warte = 25000 } = {}) {
  const [exe, args, url] = vorlage === 'ollama' ? [gibt(orte.ollamaExe), ['serve'], 'http://127.0.0.1:11434/api/tags'] : vorlage === 'lmstudio' ? [gibt(orte.lms), ['server', 'start'], 'http://127.0.0.1:1234/v1/models'] : [];
  if (!exe) throw new Error(tx('Das Programm wurde nicht gefunden.'));
  let fehler = null; const p = spawn(exe, args, { detached: true, stdio: 'ignore', windowsHide: true }); p.on('error', e => { fehler = e; }); p.unref();
  for (const t0 = Date.now(); Date.now() - t0 < warte;) { if (fehler) throw new Error(tx`Das Programm ließ sich nicht starten (${fehler.code || fehler.message}).`); try { await json(url, {}, 1200); return true; } catch {} await new Promise(r => setTimeout(r, 500)); }
  throw new Error(tx('Das Programm antwortet nicht. Starte es von Hand und versuch es noch einmal.'));
}
// Aus einem Fund wird ein Eintrag fuer anbieter.speichern. Ollama rechnet ohne eigene Einstellung oft nur mit 4K Kontext, darum die vorsichtige Zahl
export const alsAnbieter = (f, m) => ({ name: (m.anzeige || m.id).slice(0, 60), art: 'chat', url: f.url, modell: m.id, kontext: Math.max(KLEIN, Math.min(m.kontext || 32768, f.vorlage === 'llamacpp' ? 2000000 : 131072)), ausgabe: 0, bilder: !!m.bilder, denken: false });
