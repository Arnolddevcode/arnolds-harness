// MCP-Server (Plugins): Dienste und Programme, die dem Modell weitere Werkzeuge geben. url = Dienst im Netz, befehl = Programm auf diesem PC.
import { tx } from './sprache.mjs';
import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import { shell } from 'electron';
import { einst, einstSpeichern, neueId, kuerzen, DATEN } from './konfig.mjs';
import * as tresor from './tresor.mjs';

const RUECK = Number(process.env.QWEN_MCP_PORT || 8096), RUECKWEG = `http://127.0.0.1:${RUECK}/mcp`;
let Client, StdioClientTransport, getDefaultEnvironment, StreamableHTTPClientTransport, SSEClientTransport, UnauthorizedError;
async function paketLaden() {                                // erst wenn wirklich ein Server verbunden wird: spart sonst RAM
  if (Client) return; const P = '@modelcontextprotocol/sdk/client/';
  const [a, b, c, d, e] = await Promise.all(['index.js', 'stdio.js', 'streamableHttp.js', 'sse.js', 'auth.js'].map(x => import(P + x)));
  ({ StdioClientTransport, getDefaultEnvironment } = b); ({ StreamableHTTPClientTransport } = c); ({ SSEClientTransport } = d); ({ UnauthorizedError } = e); ({ Client } = a);
}
const laufend = new Map();                                   // id -> { client, tools, stand, fehler, log }
let geaendert = () => {}; export const beiAenderung = f => { geaendert = f; }; export const gemeldet = () => geaendert();
export const kurzName = x => String(x).toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 24) || 'server';
const setze = (id, w) => { const v = laufend.get(id) || { tools: [], log: '' }; Object.assign(v, w); laufend.set(id, v); geaendert(); return v; };

// Vorschlaege mit den Adressen der Anbieter. frei = geht ohne Anmeldung
export const VORSCHLAEGE = [
  { name: 'Context7', info: tx('Aktuelle Anleitungen zu Programmbibliotheken'), url: 'https://mcp.context7.com/mcp', frei: true },
  { name: 'DeepWiki', info: tx('Erklärt fremde GitHub-Projekte'), url: 'https://mcp.deepwiki.com/mcp', frei: true },
  { name: 'Hugging Face', info: tx('Modelle, Datensätze und Apps suchen'), url: 'https://huggingface.co/mcp', frei: true },
  { name: 'Microsoft Learn', info: tx('Anleitungen zu Windows, C# und Azure'), url: 'https://learn.microsoft.com/api/mcp', frei: true },
  { name: 'Notion', info: tx('Seiten lesen und schreiben'), url: 'https://mcp.notion.com/mcp' },
  { name: 'Linear', info: tx('Aufgaben und Projekte'), url: 'https://mcp.linear.app/mcp' },
  { name: 'GitHub', info: tx('Projekte, Issues und Pull Requests'), url: 'https://api.githubcopilot.com/mcp/', kopf: 'Authorization', kopfInfo: tx('das Wort Bearer, ein Leerzeichen und dein Zugriffstoken von GitHub') },
  { name: 'Playwright', info: tx('Eigener Browser zum Testen von Webseiten'), befehl: 'npx', args: ['-y', '@playwright/mcp@latest'] },
  { name: 'Blender', info: tx('Steuert Blender, braucht dort das Add-on BlenderMCP'), befehl: 'uvx', args: ['blender-mcp'] }
];
export async function verzeichnis(q) {
  const r = await fetch('https://registry.modelcontextprotocol.io/v0/servers?version=latest&limit=15&search=' + encodeURIComponent(q), { signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error(tx`Das MCP-Verzeichnis meldet Fehler ${r.status}.`);
  return ((await r.json()).servers || []).map(({ server: s }) => {
    const h = s.remotes?.find(x => x.type === 'streamable-http') || s.remotes?.[0], p = s.packages?.find(x => ['npm', 'pypi'].includes(x.registryType) && (x.transport?.type || 'stdio') === 'stdio'), kopf = h?.headers?.find(x => x.isRequired);
    const b = { name: s.title || s.name.split('/').pop(), voll: s.name, info: String(s.description || '').slice(0, 200), seite: s.websiteUrl || s.repository?.url };
    if (h) return { ...b, url: h.url, kopf: kopf?.name, kopfInfo: kopf?.description };
    if (p) return { ...b, befehl: p.registryType === 'npm' ? 'npx' : 'uvx', args: p.registryType === 'npm' ? ['-y', `${p.identifier}${p.version ? '@' + p.version : ''}`] : [`${p.identifier}${p.version ? '==' + p.version : ''}`], env: (p.environmentVariables || []).map(x => ({ name: x.name, info: x.description, muss: !!x.isRequired })) };
    return null;
  }).filter(Boolean);
}

// ---------- Anmeldung (OAuth): der Nutzer bestaetigt im Browser, hier kommt nur die Antwort an ----------
const wartet = new Map(); let lauscher = null;
function lauschen() {
  return lauscher ||= new Promise((res, rej) => {
    const s = http.createServer((q, r) => {
      const u = new URL(q.url, RUECKWEG), st = u.searchParams.get('state'), w = u.pathname === '/mcp' && wartet.get(st), code = u.searchParams.get('code');
      r.setHeader('content-type', 'text/html; charset=utf-8');
      const seite = t => r.end(`<!doctype html><meta charset="utf-8"><title>Arnolds Harness</title><body style="font:17px Segoe UI;background:#14232a;color:#e4eeed;display:grid;place-items:center;height:95vh"><p>${t}</p>`);
      if (!w) { r.statusCode = 400; return seite(tx('Diese Anmeldung kenne ich nicht.')); }
      wartet.delete(st);
      if (code) { seite(tx('Fertig. Du kannst dieses Fenster schließen.')); w.res(code); } else { seite(tx('Die Anmeldung wurde abgebrochen.')); w.rej(new Error(tx('Die Anmeldung wurde abgebrochen.'))); }
    });
    s.on('error', e => { lauscher = null; rej(new Error(tx`Der Rückweg für die Anmeldung ist belegt (${e.code}).`)); });
    s.listen(RUECK, '127.0.0.1', () => { s.unref(); res(s); });
  });
}
function anbieter(c, interaktiv) {
  const k = 'mcpauth:' + c.id, hol = () => tresor.lesen(k) || {}, leg = w => tresor.ablegen(k, { ...hol(), ...w }), state = neueId() + neueId();
  return {
    zustand: state, redirectUrl: RUECKWEG,
    clientMetadata: { client_name: 'Arnolds Harness', redirect_uris: [RUECKWEG], grant_types: ['authorization_code', 'refresh_token'], response_types: ['code'], token_endpoint_auth_method: 'none' },
    state: () => state, clientInformation: () => hol().client, saveClientInformation: x => leg({ client: x }), tokens: () => hol().tokens, saveTokens: x => leg({ tokens: x }),
    saveCodeVerifier: x => leg({ pruef: x }), codeVerifier: () => hol().pruef || '',
    invalidateCredentials: w => { const h = hol(); if (w === 'all') return tresor.ablegen(k, null); delete h[{ tokens: 'tokens', client: 'client', verifier: 'pruef' }[w]]; tresor.ablegen(k, h); },
    redirectToAuthorization: u => { if (interaktiv && u.protocol === 'https:') shell.openExternal(u.href); }
  };
}

// ---------- Verbinden ----------
const vorhanden = b => /[\\/]/.test(b) ? fs.existsSync(b) : (process.env.PATH || '').split(';').some(d => d && ['.exe', '.cmd', '.bat', ''].some(e => { try { return fs.statSync(path.join(d, b + e)).isFile(); } catch { return false; } }));
const NODE = tx('Dafür braucht dein PC Node.js. Lade es von nodejs.org und starte die App danach neu.'), UV = tx('Dafür braucht dein PC uv. Die Anleitung steht auf docs.astral.sh/uv. Starte die App danach neu.');
const FEHLT = { npx: NODE, node: NODE, uvx: UV, uv: UV, docker: tx('Dafür braucht dein PC Docker.') };
const neuerClient = id => new Client({ name: 'arnolds-harness', version: '1' }, { capabilities: {}, listChanged: { tools: { onChanged: (e, l) => { if (!e && l && laufend.has(id)) setze(id, { tools: l }); } } } });
const heim = h => ['127.0.0.1', 'localhost'].includes(h) || /^(192\.168|10)\.\d|\.local$/.test(h);
function klartext(e) {
  const t = `${e.message} ${e.cause?.code || ''}`;
  return (/ENOTFOUND|ECONNREFUSED|fetch failed/.test(t) ? tx('Der Server ist nicht erreichbar.') : /timed out/i.test(t) ? tx('Der Server hat nicht rechtzeitig geantwortet.') : /\b401\b|Unauthorized/i.test(t) ? tx('Der Server verlangt eine Anmeldung oder einen Schlüssel.') : /Connection closed/i.test(t) ? tx('Das Programm hat sich gleich wieder beendet.') : e.message).slice(0, 300);
}
async function werkzeuge(cl) {
  if (!cl.getServerCapabilities()?.tools) return [];
  const l = []; let cursor; do { const r = await cl.listTools({ cursor }, { timeout: 30000 }); l.push(...r.tools); cursor = r.nextCursor; } while (cursor && l.length < 300); return l;
}
export async function verbinden(id, interaktiv = false) {
  const c = einst.mcp.find(x => x.id === id); if (!c) throw new Error(tx('Diesen Server gibt es nicht.'));
  await trennen(id); const v = setze(id, { stand: 'verbindet', fehler: '', log: '', tools: [] }), geheim = tresor.lesen('mcp:' + id) || {}; let client;
  try {
    await paketLaden(); client = neuerClient(id);
    if (c.befehl) {
      if (!vorhanden(c.befehl)) throw new Error(FEHLT[c.befehl] || tx`Das Programm „${c.befehl}“ gibt es auf diesem PC nicht.`);
      const t = new StdioClientTransport({ command: c.befehl, args: c.args || [], cwd: DATEN, env: { ...getDefaultEnvironment(), ...(process.env.QWEN_MCP_NODE ? { ELECTRON_RUN_AS_NODE: '1' } : {}), ...(geheim.env || {}) }, stderr: 'pipe' });
      t.stderr?.on('data', d => { v.log = (v.log + d).slice(-6000); });
      v.client = client; await client.connect(t, { timeout: 120000 });      // beim ersten Mal laedt npx das Programm erst herunter
    } else {
      const u = new URL(c.url); if (u.protocol !== 'https:' && !heim(u.hostname)) throw new Error(tx('Nur https-Adressen, außer im eigenen Heimnetz.'));
      const auth = anbieter(c, interaktiv), o = { authProvider: auth, requestInit: { headers: geheim.headers || {} } }; let t;
      const versuch = T => { t = new T(u, o); v.client = client; return client.connect(t, { timeout: 30000 }); };
      try { await versuch(StreamableHTTPClientTransport); }
      catch (e) {
        if (e instanceof UnauthorizedError) {
          if (!interaktiv) { setze(id, { stand: 'anmelden', client: null }); return; }
          await lauschen(); setze(id, { stand: 'anmelden', fehler: tx('Bestätige die Anmeldung in deinem Browser.') });
          const code = await new Promise((res, rej) => { wartet.set(auth.zustand, { res, rej }); setTimeout(() => { if (wartet.delete(auth.zustand)) rej(new Error(tx('Die Anmeldung hat zu lange gedauert.'))); }, 300000).unref(); });
          await t.finishAuth(code); client = neuerClient(id); await versuch(StreamableHTTPClientTransport);
        } else if ([400, 404, 405].includes(e.code)) { client = neuerClient(id); await versuch(SSEClientTransport); } else throw e;
      }
    }
    const tools = await werkzeuge(client);
    client.onclose = () => { const j = laufend.get(id); if (j?.client === client && j.stand === 'an') setze(id, { stand: 'fehler', fehler: tx('Die Verbindung wurde beendet.'), client: null }); };
    if (!einst.mcp.includes(c)) { await client.close(); return; }          // waehrend des Verbindens entfernt
    setze(id, { client, tools, stand: 'an', fehler: '' });
  } catch (e) {
    try { await client?.close(); } catch {}
    const t = klartext(e); if (einst.mcp.includes(c)) setze(id, { stand: 'fehler', fehler: t, client: null, tools: [] }); throw new Error(t);
  }
}
export async function trennen(id) { const v = laufend.get(id), c = v?.client; laufend.delete(id); if (c) { v.client = null; try { await c.close(); } catch {} } }
export const alleTrennen = () => Promise.all([...laufend.keys()].map(trennen));
export const alleVerbinden = () => Promise.all(einst.mcp.filter(c => c.an).map(c => verbinden(c.id).catch(() => {})));

// ---------- Verwalten ----------
// d: { name, url | befehl + args, env: {..}, headers: {..} }   Geheime Werte landen nur im Tresor
export function pruefeAngaben(d) {
  const name = String(d.name || '').trim().slice(0, 40); if (!name) throw new Error(tx('Es fehlt ein Name.'));
  if (d.url) {
    let u; try { u = new URL(d.url); } catch { throw new Error(tx('Das ist keine gültige Adresse.')); }
    if (!/^https?:$/.test(u.protocol)) throw new Error(tx('Nur http- und https-Adressen.'));
    if (/\{\w+\}/.test(decodeURIComponent(u.href))) throw new Error(tx('In der Adresse steht noch ein Platzhalter in geschweiften Klammern. Ersetze ihn durch deinen Wert.'));
  } else if (!d.befehl) throw new Error(tx('Es fehlt eine Adresse oder ein Befehl.'));
  const text = o => Object.fromEntries(Object.entries(o || {}).filter(([k, v]) => /^[\w-]{1,80}$/.test(k) && v !== '' && v != null).map(([k, v]) => [k, String(v)]));
  return { name, url: d.url || undefined, befehl: d.url ? undefined : String(d.befehl).trim(), args: d.url ? undefined : (Array.isArray(d.args) ? d.args : []).map(String), env: text(d.env), headers: text(d.headers) };
}
export async function hinzufuegen(d, interaktiv) {
  const p = pruefeAngaben(d); if (einst.mcp.some(x => kurzName(x.name) === kurzName(p.name))) throw new Error(tx('Einen Server mit diesem Namen gibt es schon.'));
  const c = { id: neueId(), name: p.name, an: true, ...(p.url ? { url: p.url } : { befehl: p.befehl, args: p.args }) };
  if (Object.keys(p.env).length || Object.keys(p.headers).length) tresor.ablegen('mcp:' + c.id, { env: p.env, headers: p.headers });
  einst.mcp.push(c); einstSpeichern(); geaendert();
  try { await verbinden(c.id, interaktiv); } catch (e) { await entfernen(c.id); throw e; }      // was beim Einrichten nicht geht, bleibt nicht liegen
  return c;
}
export async function entfernen(id) { einst.mcp = einst.mcp.filter(x => x.id !== id); await trennen(id); tresor.ablegen('mcp:' + id, null); tresor.ablegen('mcpauth:' + id, null); einstSpeichern(); geaendert(); }
export async function schalten(id, an) { const c = einst.mcp.find(x => x.id === id); if (!c) return; c.an = an; einstSpeichern(); if (an) await verbinden(id, true); else { await trennen(id); geaendert(); } }
export const liste = () => einst.mcp.map(c => { const v = laufend.get(c.id); return { id: c.id, name: c.name, kurz: kurzName(c.name), an: c.an, ziel: c.url || [c.befehl, ...(c.args || [])].join(' '), stand: v?.stand || 'aus', fehler: v?.fehler || '', log: v?.log || '', tools: (v?.tools || []).map(t => ({ name: t.name, info: String(t.description || t.title || '').slice(0, 160), liest: !!t.annotations?.readOnlyHint })) }; });

// ---------- Fuer den Agenten ----------
// Schlichte Namen wie lager_bestand_lesen. Gemessen: die sonst uebliche Form mcp__lager__bestand_lesen traf das Modell nach dem Nachladen nur
// in 1 von 8 Versuchen, die schlichte mit dem Hinweistext aus ToolSearch in 8 von 8.
const toolName = (s, t) => { const k = kurzName(s).replaceAll('-', '_'), n = String(t).replace(/[^a-zA-Z0-9_]/g, '_'); return (n.toLowerCase().startsWith(k) ? n : `${k}_${n}`).slice(0, 64); };
const an = c => c.an && laufend.get(c.id)?.stand === 'an';
const paare = () => einst.mcp.filter(an).flatMap(c => laufend.get(c.id).tools.map(t => ({ c, t, name: toolName(c.name, t.name) })));
// Nachladbar (defer_loading): der Anfang des Prompts bleibt gleich, egal wie viele Server verbunden sind
export const defs = () => paare().map(({ c, t, name }) => ({ name, description: `[${c.name}] ${String(t.description || t.title || t.name).slice(0, 1200)}`, input_schema: { ...t.inputSchema, type: 'object', properties: t.inputSchema?.properties || {}, required: t.inputSchema?.required || [] }, defer_loading: true }));
export const ist = name => paare().some(x => x.name === name);
export const gruppen = () => einst.mcp.filter(an).map(c => ({ name: c.name, kurz: kurzName(c.name), tools: paare().filter(p => p.c === c).map(p => p.name) }));
export function info(name) { const p = paare().find(x => x.name === name); return p && { server: p.c.name, tool: p.t.name, liest: !!p.t.annotations?.readOnlyHint, zerstoert: p.t.annotations?.destructiveHint === true }; }
export async function rufen(name, eingabe, signal) {
  const p = paare().find(x => x.name === name); if (!p) throw new Error(tx('Der MCP-Server dazu ist nicht verbunden. Der Nutzer kann ihn in den Einstellungen unter Plugins verbinden.'));
  const r = await laufend.get(p.c.id).client.callTool({ name: p.t.name, arguments: eingabe }, undefined, { timeout: 180000, signal, resetTimeoutOnProgress: true, onprogress: () => {} }), text = [], bilder = [];
  for (const b of r.content || []) {
    if (b.type === 'text') text.push(b.text); else if (b.type === 'image') bilder.push(Buffer.from(b.data, 'base64'));
    else if (b.type === 'resource') text.push(b.resource.text || `[Datei ${b.resource.uri}]`); else if (b.type === 'resource_link') text.push(`${b.name}: ${b.uri}`);
  }
  if (!text.length && r.structuredContent) text.push(JSON.stringify(r.structuredContent, null, 1));
  return { server: p.c.name, text: kuerzen(text.join('\n') || (bilder.length ? '' : tx('(keine Ausgabe)'))), bilder: bilder.slice(0, 4), fehler: !!r.isError };
}
