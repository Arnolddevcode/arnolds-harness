// Spricht mit dem Strata-Server (Anthropic-Schnittstelle, Streaming)
import { tx } from './sprache.mjs';
import fs from 'node:fs';
import { QWEN } from './konfig.mjs';
import { LEVEL, ANTWORT, level } from './denken.mjs';
import * as F from './fremd.mjs';

// Eine Klasse fuer beide Wege, damit der Agent "Server weg" immer gleich erkennt
export const ServerWeg = F.ServerWeg;

function bildBlock(b) {
  const daten = fs.existsSync(b.datei) ? fs.readFileSync(b.datei).toString('base64') : null;
  if (!daten) return { type: 'text', text: tx('(Bild nicht mehr vorhanden)') };
  return { type: 'image', source: { type: 'base64', media_type: b.datei.endsWith('.png') ? 'image/png' : 'image/jpeg', data: daten } };
}
// Interne Felder (_ui, _zeit ...) entfernen und Bild-Verweise durch die Bilddaten ersetzen
function sauber(b) {
  if (b.type === 'bild') return bildBlock(b);
  const n = {};
  for (const k in b) if (k[0] !== '_') n[k] = b[k];
  if (Array.isArray(n.content)) { n.content = n.content.filter(b => !b._nurAnzeige).map(sauber); if (!n.content.length) n.content = [{ type: 'text', text: tx('(Bild von vorhin, nicht mehr geladen)') }]; }
  return n;
}
export const fuersModell = messages => messages.map(m => ({ role: m.role, content: typeof m.content === 'string' ? m.content : ohneRaus(m.content) }));
function ohneRaus(l) { const n = l.filter(b => !b._raus && !b._nurAnzeige).map(sauber); return n.length ? n : [{ type: 'text', text: '...' }]; }

// Alte Werkzeug-Bilder beiseitelegen: Der Nutzer sieht sie weiter, das Modell bekommt nur die letzten. Nach einem Neuladen muss der Prozessor sonst jedes Bild
// des Gespraechs neu lesen: 10 Bilder waren 100 Sekunden Stille und sahen aus wie ein Haenger (29.12.2026). Bilder des Nutzers bleiben immer. Ergebnis: Tokens, die frei werden
export function bilderWeglegen(messages, behalten = 2) {
  const l = messages.flatMap(m => m.role === 'user' && Array.isArray(m.content) ? m.content.filter(b => b.type === 'tool_result' && Array.isArray(b.content)).flatMap(b => b.content.filter(x => x.type === 'bild' && !x._nurAnzeige)) : []), gross = l.filter(b => !b._folge), bleibt = new Set(gross.slice(-behalten)), folgeAb = l.map(b => !!b._folge).lastIndexOf(false), weg = l.filter((b, i) => b._folge ? i < folgeAb : !bleibt.has(b));
  for (const b of weg) b._nurAnzeige = true; return weg.reduce((n, b) => n + (b._folge ? 115 : 1050), 0);
}

export async function gesundheit(ms = 2500) {
  try { const r = await fetch(QWEN + '/health', { signal: AbortSignal.timeout(ms) }); return r.ok ? await r.json() : null; } catch { return null; }
}

// Wichtig fuer Tempo: das Wort der Denkstufe und "tools" muessen in einem Gespraech immer gleich bleiben. Ein Wechsel aendert den Anfang
// des Prompts, dann liest der Server das ganze Gespraech neu ein (gemessen 8 s bei 13.700 Tokens statt 0,2 s).
// frei = so viele Tokens passen noch ins Gespraech; Denken und Antwort werden darauf begrenzt.
// ziel gesetzt: ein anderer Server als Strata (kern/anbieter.mjs), dann uebernimmt fremd.mjs
export async function anfrage({ ziel, ...o }, melden = () => {}) {
  if (ziel) return F.anfrage(ziel, o, melden);
  return strata(o, melden);
}
async function strata({ system, tools, messages, denken, maxTokens, frei = Infinity, signal, zusatz = {} }, melden) {
  const l = LEVEL[level(denken)];
  maxTokens = Math.max(1000, Math.min(maxTokens || l.budget + ANTWORT, frei));
  const budget = Math.max(200, Math.min(l.budget, maxTokens - 4000));
  const body = { model: 'qwen4', stream: true, max_tokens: maxTokens, system, tools, messages: fuersModell(messages),
    ...(l.wort ? { thinking: { type: 'enabled', budget_tokens: budget }, output_config: { effort: l.wort } } : { thinking: { type: 'disabled' } }), ...zusatz };
  let r;
  try { r = await fetch(QWEN + '/v1/messages', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal }); }
  catch (e) { if (signal?.aborted) throw e; throw new ServerWeg(tx('Der Qwen-Server antwortet nicht.')); }
  if (!r.ok) throw new Error(tx`Server meldet ${r.status}: ${(await r.text()).slice(0, 600)}`);
  const inhalt = []; const usage = {}; let stop = null, rest = '';
  const dec = new TextDecoder();
  const teilergebnis = () => inhalt.filter(Boolean).map(b => {
    if (b.type === 'tool_use') { const { _json, ...x } = b; try { x.input = JSON.parse(_json || '{}'); } catch { x.input = {}; x._kaputt = true; } return x; }
    return b;
  });
  try {
    for await (const stueck of r.body) {
      rest += dec.decode(stueck, { stream: true });
      let i;
      while ((i = rest.indexOf('\n\n')) >= 0) {
        const ev = rest.slice(0, i); rest = rest.slice(i + 2);
        const zeile = ev.split('\n').find(z => z.startsWith('data:'));
        if (!zeile) continue;
        const j = JSON.parse(zeile.slice(5));
        if (j.type === 'error') throw new Error(j.error?.message || tx('Fehler vom Server'));
        if (j.type === 'message_start') melden({ art: 'liest', tokens: j.message.usage?.input_tokens || 0 });
        else if (j.type === 'content_block_start') {
          const c = j.content_block;
          inhalt[j.index] = c.type === 'tool_use' ? { type: 'tool_use', id: c.id, name: c.name, _json: '' }
            : c.type === 'thinking' ? { type: 'thinking', thinking: '', signature: '' } : { type: 'text', text: c.text || '' };
          melden({ art: 'block', index: j.index, typ: c.type, name: c.name, id: c.id });
        } else if (j.type === 'content_block_delta') {
          const b = inhalt[j.index], d = j.delta, t = d.text ?? d.thinking ?? d.partial_json ?? '';
          if (b.type === 'text') b.text += t; else if (b.type === 'thinking') b.thinking += t; else b._json += t;
          if (t) melden({ art: 'delta', index: j.index, text: t });
        } else if (j.type === 'message_delta') { stop = j.delta.stop_reason; Object.assign(usage, j.usage); }
      }
    }
  } catch (e) {
    if (signal?.aborted) { const x = new Error('abgebrochen'); x.abgebrochen = true; x.teil = teilergebnis(); throw x; }
    if (e.cause || /terminated|fetch failed/i.test(e.message)) throw new ServerWeg(tx('Die Verbindung zum Qwen-Server ist abgerissen.'));
    throw e;
  }
  if (!stop) throw new ServerWeg(tx('Der Server hat die Antwort vorzeitig beendet.'));
  return { inhalt: teilergebnis(), stop, usage };
}
