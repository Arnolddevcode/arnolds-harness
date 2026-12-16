// Websuche: der Nutzer waehlt die Suchmaschine in den Einstellungen. Faellt sie aus, springen Exa und dann Bing ohne Schluessel ein,
// danach sagt die Suche dem Modell, welche Umwege es gibt.
import { tx } from './sprache.mjs';
import { einst } from './konfig.mjs';
import * as tresor from './tresor.mjs';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36';
const ohneTags = x => String(x || '').replace(/<[^>]+>/g, '').replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d)).replace(/&(amp|lt|gt|quot|nbsp|ensp);/g, (_, n) => ({ amp: '&', lt: '<', gt: '>', quot: '"', nbsp: ' ', ensp: ' ' }[n])).replace(/\s+/g, ' ').trim();
async function hol(url, o, signal) {
  const r = await fetch(url, { ...o, signal: AbortSignal.any([signal, AbortSignal.timeout(20000)].filter(Boolean)) });
  if (!r.ok) throw new Error({ 401: tx('Der Schlüssel wird nicht angenommen.'), 403: tx('Der Schlüssel wird nicht angenommen oder darf das nicht.'), 422: tx('Der Schlüssel wird nicht angenommen.'), 429: tx('Das Kontingent ist aufgebraucht oder es waren zu viele Anfragen.') }[r.status] || tx`Die Suchmaschine meldet Fehler ${r.status}.`);
  return r;
}
const key = a => { const k = tresor.lesen('suche:' + a); if (!k) throw new Error(tx('Es fehlt der Schlüssel.')); return k; };
// Bing schickt Programmen ohne Schluessel oft voellig unpassende Treffer ("python version" ergibt Nachrichten). Solche fliegen raus.
function passend(q, l) {
  const w = [...new Set(q.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) || [])]; if (!w.length) return l;
  return l.filter(r => { const t = `${r.titel} ${r.url} ${r.text}`.toLowerCase(); return w.filter(x => t.includes(x)).length > w.length / 2; });
}
export const ARTEN = {
  exa: { name: 'Exa', info: tx('Geht sofort ohne Anmeldung, bis zu einer Obergrenze. Mit eigenem Schlüssel mehr.'), schluessel: true, frei: true, seite: 'https://dashboard.exa.ai/api-keys', async los(q, n, s) {
    const k = tresor.lesen('suche:exa'), t = await (await hol('https://mcp.exa.ai/mcp', { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', ...(k ? { 'x-api-key': k } : {}) }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'web_search_exa', arguments: { query: q, objective: q, numResults: n } } }) }, s)).text();
    const j = JSON.parse(/^data: (.+)$/m.exec(t)?.[1] || t); if (j.error || j.result?.isError) throw new Error(String(j.error?.message || j.result.content?.[0]?.text).slice(0, 200));
    return (j.result.content || []).map(c => c.text || '').join('\n').split(/^(?=Title: )/m).map(x => ({ titel: /^Title: (.*)$/m.exec(x)?.[1], url: /^URL: (.*)$/m.exec(x)?.[1], text: (x.split(/^(?:Highlights|Text):\s*$/m)[1] || '').replace(/\s+/g, ' ').trim().slice(0, 700) })).filter(r => r.titel && r.url); } },
  bing: { name: 'Bing', info: tx('Ohne Anmeldung, aber unzuverlässig: Programmen schickt Bing oft unpassende Treffer.'), async los(q, n, s) {
    const h = await (await hol('https://www.bing.com/search?setlang=de&q=' + encodeURIComponent(q), { headers: { 'user-agent': UA, 'accept-language': 'de,en;q=0.8' } }, s)).text(), l = [];
    for (const [, x] of h.matchAll(/<li class="b_algo"([\s\S]*?)<\/li>/g)) {
      const a = /<h2[^>]*>\s*<a[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/.exec(x); if (!a) continue;
      let url = ohneTags(a[1]); const u = /[?&]u=a1([^&]+)/.exec(url); if (u) url = Buffer.from(u[1], 'base64url').toString('utf8');
      l.push({ titel: ohneTags(a[2]), url, text: ohneTags(/<p[^>]*>([\s\S]*?)<\/p>/.exec(x)?.[1]) }); if (l.length >= n) break;
    } return passend(q, l); } },
  brave: { name: 'Brave Search', info: tx('Eigener Index, sehr gute Treffer. Braucht einen Schlüssel.'), schluessel: true, seite: 'https://api-dashboard.search.brave.com/', async los(q, n, s) {
    const j = await (await hol(`https://api.search.brave.com/res/v1/web/search?count=${n}&q=${encodeURIComponent(q)}`, { headers: { 'x-subscription-token': key('brave'), accept: 'application/json' } }, s)).json();
    return (j.web?.results || []).map(r => ({ titel: ohneTags(r.title), url: r.url, text: ohneTags(r.description) })); } },
  tavily: { name: 'Tavily', info: tx('Für KI-Agenten gemacht, liefert längere Auszüge. Braucht einen Schlüssel.'), schluessel: true, seite: 'https://app.tavily.com/', async los(q, n, s) {
    const j = await (await hol('https://api.tavily.com/search', { method: 'POST', headers: { authorization: 'Bearer ' + key('tavily'), 'content-type': 'application/json' }, body: JSON.stringify({ query: q, max_results: n }) }, s)).json();
    return (j.results || []).map(r => ({ titel: r.title, url: r.url, text: String(r.content || '').slice(0, 700) })); } },
  google: { name: 'Google', info: tx('Programmierbare Suche von Google. Braucht einen Schlüssel und eine Suchmaschinen-ID.'), schluessel: true, id: tx('Suchmaschinen-ID (cx)'), seite: 'https://programmablesearchengine.google.com/', async los(q, n, s) {
    const j = await (await hol(`https://www.googleapis.com/customsearch/v1?num=${Math.min(10, n)}&cx=${encodeURIComponent(einst.suche.id || '')}&q=${encodeURIComponent(q)}`, { headers: { 'x-goog-api-key': key('google') } }, s)).json();
    return (j.items || []).map(r => ({ titel: r.title, url: r.link, text: r.snippet })); } },
  searxng: { name: 'SearXNG', info: tx('Deine eigene Suchmaschine, zum Beispiel auf einem Heimserver. In ihren Einstellungen muss das Format json erlaubt sein.'), id: tx('Adresse, zum Beispiel http://heimserver.local:8888'), async los(q, n, s) {
    const b = String(einst.suche.id || ''); if (!/^https?:\/\//.test(b)) throw new Error(tx('Es fehlt die Adresse.'));
    const j = await (await hol(`${b.replace(/\/$/, '')}/search?format=json&q=${encodeURIComponent(q)}`, { headers: { accept: 'application/json' } }, s)).json();
    return (j.results || []).slice(0, n).map(r => ({ titel: r.title, url: r.url, text: r.content })); } }
};
export async function testen(art) { const t0 = Date.now(), l = await ARTEN[art].los(tx('Wetter Berlin'), 5); if (!l.length) throw new Error(tx('Die Suche ging durch, brachte aber keine Treffer.')); return { zahl: l.length, erster: l[0].titel, ms: Date.now() - t0 }; }
export async function suchen(q, signal) {
  const wahl = ARTEN[einst.suche?.art] ? einst.suche.art : 'exa', fehler = [];
  for (const a of new Set([wahl, 'exa', 'bing'])) {
    try { const l = await ARTEN[a].los(q, 8, signal); if (l.length) return { mit: ARTEN[a].name, text: (fehler.length ? tx`[${fehler.join(' ')} Darum mit ${ARTEN[a].name} gesucht.]\n` : '') + l.map((r, i) => `${i + 1}. ${r.titel}\n   ${r.url}\n   ${r.text || ''}`).join('\n'), zahl: l.length }; fehler.push(tx`${ARTEN[a].name}: keine Treffer.`); }
    catch (e) { if (signal?.aborted) throw e; fehler.push(`${ARTEN[a].name}: ${e.message}`); }
  }
  const w = encodeURIComponent(q);
  throw new Error(tx`${fehler.join(' ')}\nUmwege: 1. andere, kuerzere Suchbegriffe. 2. WebFetch auf eine passende Seite, die du kennst, zum Beispiel https://de.wikipedia.org/w/index.php?search=${w} 3. ToolSearch("browser") und dann BrowserOpen mit https://duckduckgo.com/?q=${w}`);
}
