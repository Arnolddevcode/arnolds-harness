// Spricht mit jedem Server nach OpenAI-Art (Chat Completions: Ollama, LM Studio, llama.cpp, OpenAI, OpenRouter ...) oder nach
// Anthropic-Art (Messages). Strata laeuft weiter ueber modell.mjs. Auch die Linux-Fassung nutzt diese Datei.
// z = Ziel: { wire: 'chat'|'anthropic', base, model, key, effort, maxOutput, images, strata, retries }
import { tx } from './sprache.mjs';
import fs from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import crypto from 'node:crypto';
import { LEVEL, ANTWORT, level } from './denken.mjs';

export class ServerWeg extends Error {}
export class Status extends Error { constructor(status, text, wait) { super(tx`Der Modell-Server antwortet ${status}: ${text.slice(0, 600)}`); this.status = status; this.text = text; this.wait = wait; } }
const STILL = 20 * 60 * 1000;                                 // so lange kein Byte: Verbindung tot (langsames Einlesen lokal bleibt weit darunter)

// ---------- Nachrichten ----------
function bild(z, b) {
  if (!z.images) return { type: 'text', text: tx('(Hier ist ein Bild, aber dieses Modell nimmt keine Bilder.)') };
  let d; try { d = fs.readFileSync(b.datei); } catch { return { type: 'text', text: tx('(Bild nicht mehr vorhanden)') }; }
  return { type: 'image', art: d[0] === 0xff ? 'image/jpeg' : 'image/png', daten: d.toString('base64') };
}
// Felder mit Unterstrich sind Notizen des Agenten; _raus markiert Gedanken, die das Gespraech verlassen haben
const bloecke = m => typeof m.content === 'string' ? [{ type: 'text', text: m.content }] : m.content.filter(b => !b._raus);
const wertVon = z => b => b.type === 'bild' ? bild(z, b) : b;
const inhaltVon = (z, c) => (typeof c === 'string' ? [{ type: 'text', text: c }] : c || []).map(wertVon(z)).filter(b => b.type === 'text' || b.type === 'image');

export function anthropic(z, messages) {
  const eins = b => {
    b = wertVon(z)(b);
    if (b.type === 'image') return { type: 'image', source: { type: 'base64', media_type: b.art, data: b.daten } };
    if (b.type === 'tool_result') return { type: 'tool_result', tool_use_id: b.tool_use_id, content: inhaltVon(z, b.content).map(eins), ...(b.is_error ? { is_error: true } : {}) };
    if (b.type === 'tool_reference') return { type: 'text', text: b.tool_name };
    const n = {}; for (const k in b) if (k[0] !== '_') n[k] = b[k]; return n;
  };
  return messages.map(m => {
    // Gedanken ohne Unterschrift (von Strata oder einem anderen Server) lehnt die echte Anthropic-Schnittstelle ab
    const l = bloecke(m).filter(b => b.type !== 'thinking' || b.signature).map(eins);
    return { role: m.role, content: l.length ? l : [{ type: 'text', text: '...' }] };
  });
}
export function chat(z, system, messages) {
  const aus = [{ role: 'system', content: system }], teil = b => b.type === 'image' ? { type: 'image_url', image_url: { url: `data:${b.art};base64,${b.daten}` } } : { type: 'text', text: b.text };
  for (const m of messages) {
    const l = bloecke(m);
    if (m.role === 'assistant') {
      const text = l.filter(b => b.type === 'text').map(b => b.text).join('\n'), rufe = l.filter(b => b.type === 'tool_use'), denk = l.filter(b => b.type === 'thinking' && b.thinking && b._feld);
      const n = { role: 'assistant', content: text || (rufe.length ? null : '...') };
      if (denk.length) n[denk[0]._feld] = denk.map(b => b.thinking).join('\n');      // nur Server, die Gedanken geschickt haben, bekommen sie zurueck, im selben Feld
      if (rufe.length) n.tool_calls = rufe.map(b => ({ id: b.id, type: 'function', function: { name: b.name, arguments: JSON.stringify(b.input) } }));
      aus.push(n); continue;
    }
    // Werkzeug-Nachrichten tragen nur Text; Bilder aus Werkzeugen folgen in einer Nutzer-Nachricht
    const rest = [];
    for (const b of l) {
      if (b.type !== 'tool_result') { const w = wertVon(z)(b); if (w.type === 'text' || w.type === 'image') rest.push(teil(w)); continue; }
      const c = inhaltVon(z, b.content); aus.push({ role: 'tool', tool_call_id: b.tool_use_id, content: c.filter(x => x.type === 'text').map(x => x.text).join('\n') || tx('(Bild folgt)') });
      rest.push(...c.filter(x => x.type === 'image').map(teil));
    }
    if (rest.length) aus.push({ role: 'user', content: rest.every(x => x.type === 'text') ? rest.map(x => x.text).join('\n\n') : rest });
  }
  return aus;
}

// ---------- Leitung ----------
const kopfVon = z => z.wire === 'anthropic' ? { 'anthropic-version': '2023-06-01', ...(z.key ? { 'x-api-key': z.key } : {}) } : z.key ? { authorization: 'Bearer ' + z.key } : {};
const adresse = (z, pfad) => new URL(z.base.replace(/\/+$/, '') + pfad);
function post(z, pfad, body, signal) {
  return new Promise((res, rej) => {
    const u = adresse(z, pfad), daten = Buffer.from(JSON.stringify(body));
    const r = (u.protocol === 'https:' ? https : http).request(u, { method: 'POST', signal, headers: { 'content-type': 'application/json', accept: 'text/event-stream', 'content-length': daten.length, ...kopfVon(z) } }, a => {
      a.setEncoding('utf8'); if (a.statusCode < 300) return res(a);
      let t = ''; a.on('data', d => { if (t.length < 20000) t += d; }); a.on('end', () => rej(new Status(a.statusCode, t, Number(a.headers['retry-after']) || 0))); a.on('error', rej);
    });
    r.setTimeout(STILL, () => r.destroy(new Error(tx('20 Minuten keine Daten')))); r.on('error', rej); r.end(daten);
  });
}
// Welche Modelle bietet der Server an? Fuer den Knopf "Modelle abrufen"
export async function modelle(z, signal = AbortSignal.timeout(15000)) {
  const pfad = z.wire === 'anthropic' ? '/v1/models?limit=200' : '/models';
  const r = await fetch(adresse(z, pfad), { headers: kopfVon(z), signal });
  if (!r.ok) throw new Status(r.status, await r.text());
  const j = await r.json(), l = Array.isArray(j.data) ? j.data : Array.isArray(j.models) ? j.models : [];
  return l.map(m => ({ id: String(m.id || m.name || m.model || ''), kontext: Number(m.context_length || m.max_context_length || m.context_window || m.max_input_tokens || 0) || null })).filter(m => m.id).sort((a, b) => a.id.localeCompare(b.id));
}
async function* ereignisse(strom) {
  let rest = '';
  for await (const d of strom) {
    rest = (rest + d).replace(/\r\n/g, '\n'); let i;
    while ((i = rest.indexOf('\n\n')) >= 0) {
      const t = rest.slice(0, i).split('\n').filter(x => x.startsWith('data:')).map(x => x.slice(5).trimStart()).join('\n'); rest = rest.slice(i + 2);
      if (t === '[DONE]') return; if (t) yield JSON.parse(t);
    }
  }
}
const fehlerImStrom = e => { throw new Status(Number(e.code) || Number(e.status) || 500, e.message || JSON.stringify(e)); };

// ---------- Die beiden Formate ----------
const gelernt = new Map();                                    // je Server: { feldMax, zwang }, aus seinen Antworten gelernt
const lernen = z => { const k = z.base + '|' + z.model; if (!gelernt.has(k)) gelernt.set(k, { feldMax: 'max_tokens', zwang: true }); return gelernt.get(k); };
const werkzeuge = tools => tools?.filter(t => t.name !== 'ToolSearch').map(({ name, description, input_schema }) => ({ name, description, input_schema }));
async function ueberChat(z, o, signal, melden) {
  const g = lernen(z), body = { model: z.model, stream: true, stream_options: { include_usage: true }, messages: chat(z, o.system, o.messages) };
  const tools = werkzeuge(o.tools); if (tools?.length) body.tools = tools.map(t => ({ type: 'function', function: { name: t.name, description: t.description, parameters: t.input_schema } }));
  if (z.effort && z.effort !== 'default') body.reasoning_effort = z.effort === 'off' ? 'none' : z.effort;
  if (o.max) body[g.feldMax] = o.max;
  if (o.muss && g.zwang) body.tool_choice = { type: 'function', function: { name: o.muss } };
  if (o.budget && z.strata) body.reasoning_budget_tokens = o.budget;
  const strom = await post(z, '/chat/completions', body, signal), l = [], rufe = new Map(), usage = {}; let stop = null;
  const letzter = (typ, neu) => { let b = l.at(-1); if (b?.type !== typ) { b = neu; l.push(b); melden({ art: 'block', index: l.length - 1, typ }); } return b; };
  for await (const j of ereignisse(strom)) {
    if (j.error) fehlerImStrom(j.error);
    if (j.usage) { const c = j.usage.prompt_tokens_details?.cached_tokens || 0; Object.assign(usage, { input_tokens: Math.max(0, (j.usage.prompt_tokens || 0) - c), cache_read_input_tokens: c, output_tokens: j.usage.completion_tokens || 0 }); melden({ art: 'liest', tokens: j.usage.prompt_tokens || 0 }); }
    const w = j.choices?.[0]; if (!w) continue; const d = w.delta || {};
    const feld = typeof d.reasoning_content === 'string' && d.reasoning_content ? 'reasoning_content' : typeof d.reasoning === 'string' && d.reasoning ? 'reasoning' : null;
    if (feld) { const b = letzter('thinking', { type: 'thinking', thinking: '', signature: '', _feld: feld }); b.thinking += d[feld]; melden({ art: 'delta', index: l.indexOf(b), text: d[feld] }); }
    if (typeof d.content === 'string' && d.content) { const b = letzter('text', { type: 'text', text: '' }); b.text += d.content; melden({ art: 'delta', index: l.indexOf(b), text: d.content }); }
    for (const c of d.tool_calls || []) {
      const nr = c.index ?? (c.id ? 'x' + c.id : rufe.size ? [...rufe.keys()].at(-1) : 0); let b = rufe.get(nr);
      if (!b) { b = { type: 'tool_use', id: c.id || 'call_' + crypto.randomBytes(8).toString('hex'), name: '', _json: '' }; rufe.set(nr, b); l.push(b); melden({ art: 'block', index: l.length - 1, typ: 'tool_use', name: c.function?.name, id: b.id }); }
      if (c.function?.name && b.name !== c.function.name) b.name += c.function.name;
      if (c.function?.arguments) { b._json += c.function.arguments; melden({ art: 'delta', index: l.indexOf(b), text: c.function.arguments }); }
    }
    if (w.finish_reason) stop = w.finish_reason;
  }
  return { l, usage, stop: stop && ({ length: 'max_tokens', tool_calls: 'tool_use', stop: 'end_turn' }[stop] || stop) };
}
async function ueberAnthropic(z, o, signal, melden) {
  const g = lernen(z), max = o.max, budget = Math.min(o.budget || LEVEL[o.denken].budget, max - Math.min(4000, Math.ceil(max / 2)));
  const body = { model: z.model, stream: true, max_tokens: max, system: o.system, tools: werkzeuge(o.tools), messages: anthropic(z, o.messages) };
  body.thinking = z.effort === 'off' || budget < 1024 ? { type: 'disabled' } : { type: 'enabled', budget_tokens: budget };
  if (!['default', 'off'].includes(z.effort || 'default')) body.output_config = { effort: z.effort };
  if (o.muss && g.zwang) body.tool_choice = { type: 'tool', name: o.muss };
  if (o.budget && z.strata) body.reasoning_budget_tokens = o.budget;
  const strom = await post(z, '/v1/messages', body, signal), l = [], usage = {}; let stop = null;
  for await (const j of ereignisse(strom)) {
    if (j.type === 'error') fehlerImStrom(j.error || {});
    else if (j.type === 'message_start') { Object.assign(usage, j.message?.usage); melden({ art: 'liest', tokens: (usage.input_tokens || 0) + (usage.cache_read_input_tokens || 0) + (usage.cache_creation_input_tokens || 0) }); }
    else if (j.type === 'content_block_start') { const c = j.content_block; l[j.index] = c.type === 'tool_use' ? { type: 'tool_use', id: c.id, name: c.name, _json: '' } : c.type === 'thinking' ? { type: 'thinking', thinking: c.thinking || '', signature: c.signature || '' } : { ...c }; melden({ art: 'block', index: j.index, typ: c.type, name: c.name, id: c.id }); }
    else if (j.type === 'content_block_delta') {
      const b = l[j.index], d = j.delta; if (!b) continue; if (d.type === 'signature_delta') { b.signature += d.signature; continue; }
      const t = d.text ?? d.thinking ?? d.partial_json ?? ''; if (b.type === 'text') b.text += t; else if (b.type === 'thinking') b.thinking += t; else if (b.type === 'tool_use') b._json += t;
      if (t) melden({ art: 'delta', index: j.index, text: t });
    } else if (j.type === 'message_delta') { stop = j.delta?.stop_reason || stop; for (const k in j.usage) if (j.usage[k] !== null) usage[k] = j.usage[k]; }
  }
  return { l, usage, stop };
}

// ---------- Was der Agent aufruft ----------
const warte = (ms, signal) => new Promise((r, j) => { const ab = () => { clearTimeout(t); j(new Error('abgebrochen')); }, t = setTimeout(() => { signal?.removeEventListener('abort', ab); r(); }, ms); signal?.addEventListener('abort', ab, { once: true }); });
const abgebrochen = teil => Object.assign(new Error('abgebrochen'), { abgebrochen: true, teil: teil || [] });
const fertig = l => l.filter(Boolean).map(b => { if (b.type !== 'tool_use') return b; const { _json, ...x } = b; try { x.input = JSON.parse(_json || '{}'); if (!x.input || typeof x.input !== 'object' || Array.isArray(x.input)) throw 0; } catch { x.input = {}; x._kaputt = true; } return x; });
export async function anfrage(z, { system, tools, messages, denken, maxTokens, frei = Infinity, signal, zusatz = {} }, melden = () => {}) {
  denken = level(denken);
  const platz = Math.max(1000, frei), wunsch = zusatz.max_tokens || maxTokens || z.maxOutput || (z.wire === 'anthropic' ? LEVEL[denken].budget + ANTWORT : 0);
  const o = { system, tools, messages, denken, budget: zusatz.reasoning_budget_tokens || 0, muss: zusatz.tool_choice?.name, max: wunsch && Math.min(wunsch, z.maxOutput || Infinity, platz) };
  const g = lernen(z);
  for (let versuch = 0; ; versuch++) {
    let l = null;
    try {
      const r = await (z.wire === 'anthropic' ? ueberAnthropic : ueberChat)(z, o, signal, melden); l = r.l; if (!r.stop) throw new Error(tx('Der Strom endete zu frueh.'));
      return { inhalt: fertig(r.l), stop: r.stop, usage: r.usage };
    } catch (e) {
      if (signal?.aborted) throw abgebrochen(l && fertig(l));
      if (e.status === 400 || e.status === 422) {
        // Manche Server lehnen ein erzwungenes Werkzeug zusammen mit Denken ab, manche wollen max_completion_tokens: einmal anpassen, dann dabei bleiben
        if (o.muss && g.zwang && /tool_choice|tool choice/i.test(e.text)) { g.zwang = false; continue; }
        if (g.feldMax === 'max_tokens' && /max_completion_tokens/.test(e.text)) { g.feldMax = 'max_completion_tokens'; continue; }
      }
      const nochmal = !e.status || [408, 409, 425, 429, 529].includes(e.status) || e.status >= 500;
      if (!nochmal || versuch >= (z.retries ?? 5)) throw e.status ? e : new ServerWeg(tx`Der Modell-Server ist nicht erreichbar oder hat die Antwort abgebrochen: ${e.message}`);
      try { await warte(Math.min(60000, e.wait ? e.wait * 1000 : 1000 * 2 ** versuch * (0.75 + Math.random() / 2)), signal); } catch { throw abgebrochen(); }
    }
  }
}
