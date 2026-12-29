// Syntaxpruefung gleich nach dem Schreiben. Anlass (23.12.2026): Von 17 falschen Loesungen des lokalen Modells waren 5 nur an der Form kaputt (falsche
// Einrueckung, Leerzeichen mitten im Namen). Das Modell sieht so etwas im eigenen Text nicht, ein Parser findet es sofort und nennt die Zeile.
// Gemeldet wird nur, was sicher kaputt ist: Laesst sich etwas nicht beurteilen (Python fehlt, unbekannte Endung), bleibt die Pruefung still.
import { tx } from './sprache.mjs';
import vm from 'node:vm';
import path from 'node:path';
import { execFile } from 'node:child_process';

const leerZeilen = t => '\n'.repeat(t.split('\n').length - 1);
// ES-Module kann vm.Script nicht lesen: import und export so ersetzen, dass die Zeilennummern bleiben, und in eine Funktion packen (await ganz oben)
function alsSkript(t) {
  return '(async()=>{' + t.replace(/^#!.*/, '')
    .replace(/^[ \t]*import\s+(?:[\w$*{][^'";]*?\bfrom\s*)?['"][^'"\n]*['"](?:\s*with\s*\{[^}]*\})?[ \t]*;?/gm, leerZeilen)
    .replace(/^[ \t]*export\s*(?:\*(?:\s*as\s+[\w$]+)?|\{[^}]*\})(?:\s*from\s*['"][^'"\n]*['"])?[ \t]*;?/gm, leerZeilen)
    .replace(/^([ \t]*)export\s+default\s+/gm, '$1globalThis._=').replace(/^([ \t]*)export\s+(?=const|let|var|function|class|async)/gm, '$1')
    .replace(/\bimport\.meta\b/g, '({})') + '\n})';
}
// "Unexpected token '}'" sagt dem Modell nicht, WELCHE Klammer fehlt; es zaehlt Klammern schlecht (27.12.2026: drei Anlaeufe fuer eine fehlende ]).
// Geht Zeichen fuer Zeichen durch, laesst Texte, Vorlagen, Kommentare und Muster aus und meldet das erste Paar, das nicht zusammenpasst
export const klammern = t => klammerStelle(t)?.text ?? null;
function klammerStelle(t) {
  const st = [], ZU = { ')': '(', ']': '[', '}': '{' }, AUF = { '(': ')', '[': ']', '{': '}' }; let z = 1, an = 0, vor = '';
  for (let i = 0; i < t.length; i++) {
    const c = t[i]; if (c === '\n') { z++; an = i + 1; continue; } if (/\s/.test(c)) continue;
    if (c === '/' && t[i + 1] === '/') { while (i < t.length && t[i] !== '\n') i++; i--; continue; }
    if (c === '/' && t[i + 1] === '*') { const e = t.indexOf('*/', i + 2); if (e < 0) return null; for (let k = i; k < e; k++) if (t[k] === '\n') { z++; an = k + 1; } i = e + 1; continue; }
    if (c === '"' || c === "'") { for (i++; i < t.length && t[i] !== c && t[i] !== '\n'; i++) if (t[i] === '\\') i++; vor = c; continue; }
    if (c === '`' || (c === '}' && st.at(-1)?.c === '$')) { if (c === '}') st.pop(); for (i++; i < t.length && t[i] !== '`'; i++) { if (t[i] === '\\') i++; else if (t[i] === '\n') { z++; an = i + 1; } else if (t[i] === '$' && t[i + 1] === '{') { st.push({ c: '$', z, s: i - an + 1, i }); i++; break; } } vor = t[i] === '`' ? '`' : '{'; continue; }
    if (c === '/' && /^$|[=(,:;!&|?{}[+\-*%~^<>]/.test(vor)) { let k = false, j = i + 1; for (; j < t.length && t[j] !== '\n' && (k || t[j] !== '/'); j++) { if (t[j] === '\\') j++; else if (t[j] === '[') k = true; else if (t[j] === ']') k = false; } if (t[j] === '/') { i = j; vor = '/'; continue; } }
    if (AUF[c]) st.push({ c, z, s: i - an + 1, i }); else if (ZU[c]) { const o = st.pop(); if (!o) return { art: 'zuviel', i, z, was: c, text: tx`Zeile ${z}, Zeichen ${i - an + 1}: ${c} ist zu viel, dazu gibt es keine offene Klammer.` }; if (o.c !== ZU[c]) return { art: 'fehlt', i, z, was: AUF[o.c] || '}', da: c, unten: st.some(x => x.c === ZU[c] || (c === '}' && x.c === '$')), text: tx`Zeile ${z}, Zeichen ${i - an + 1}: Hier steht ${c}, vorher fehlt aber ${AUF[o.c] || '}'} fuer das ${o.c === '$' ? '${' : o.c} aus Zeile ${o.z}, Zeichen ${o.s}.` }; }
    vor = c;
  }
  const o = st.at(-1); return o ? { art: 'offen', i: t.length, z, was: AUF[o.c] || '}', text: tx`Das ${o.c === '$' ? '${' : o.c} aus Zeile ${o.z}, Zeichen ${o.s} wird nie geschlossen, es fehlt ${AUF[o.c] || '}'}.` } : null;
}
// Ergaenzt fehlende und streicht ueberzaehlige Klammern, aber nur, wenn die Datei DANACH nachweislich gueltig ist. Gemessen am 27.12.2026: Das kleine Modell
// vergass in verschachtelten Zahlenlisten immer dieselbe letzte ], auch nach genauer Zeilenangabe und beim Neuschreiben. Nur Klammern hinter einer Klammer oder Zahl
// am Ende einer Liste, hoechstens 12. Gibt { text, was: ['Zeile 113: ]'] } zurueck oder null
// Zahlenlisten ohne Kommas: Die Kaesten stehen in der Analyse als ".10 .10 .60 .14", das Modell schreibt daraus kasten: [.10 .10 .60 .14] (27.12.2026, 60 Stellen auf einmal).
// Nur wenn die Datei kaputt ist und danach gueltig
export async function kommasHeilen(datei, t) {
  if (!/\.(m?js|cjs|html?)$/i.test(datei) || t.length > 3e6) return null; let n = 0; const Z = '-?(?:\\d+\\.?\\d*|\\.\\d+)', neu = t.replace(new RegExp(`\\[(\\s*${Z}(?:[ \\t,]+${Z})+\\s*)\\]`, 'g'), (g, q) => { const r = '[' + q.trim().split(/[\s,]+/).join(', ') + ']'; if (/\d\s+-?[.\d]/.test(q)) n++; else return g; return r; });
  return n && !await syntax(datei, neu) ? { text: neu, was: [tx`${n} Zahlenlisten ohne Kommas`] } : null;
}
export async function klammernHeilen(datei, t) {
  const e = path.extname(datei).toLowerCase(); if (!['.js', '.mjs', '.cjs', '.html', '.htm'].includes(e) || t.length > 3e6) return null; const was = [];
  const teil = q => { for (let n = 0; n < 13; n++) { const s = klammerStelle(q); if (!s) return q; if (n === 12) return null;
    if (s.art === 'fehlt' && s.was !== '}' && s.da !== '}' && s.unten) { q = q.slice(0, s.i) + s.was + q.slice(s.i); was.push([s.z, '+' + s.was]); }
    else if (s.art === 'fehlt' && s.was !== '}' && s.da === '}' && s.unten && /[\])\w'"]\s*$/.test(q.slice(0, s.i))) { const k = q.slice(0, s.i).search(/\s*$/); q = q.slice(0, k) + s.was + q.slice(k); was.push([s.z, '+' + s.was]); }
    else if ((s.art === 'zuviel' || s.art === 'fehlt') && s.i > 0 && (s.da || s.was) !== '}') { q = q.slice(0, s.i) + q.slice(s.i + 1); was.push([s.z, '-' + (s.da || s.was)]); }
    else return null; } };
  let neu = t; if (e === '.html' || e === '.htm') { let ok = true; neu = t.replace(/(<script\b[^>]*>)([\s\S]*?)(<\/script\s*>)/gi, (g, a, q, z, ab) => { if (/\bsrc\s*=/i.test(a) || !q.trim() || !klammerStelle(q)) return g; const n0 = was.length, r = teil(q); if (r === null) { ok = false; return g; } const v = t.slice(0, ab + a.length).split('\n').length - 1; for (let i = n0; i < was.length; i++) was[i][0] += v; return a + r + z; }); if (!ok) return null; } else { neu = teil(t); if (neu === null) return null; }
  if (!was.length || await syntax(datei, neu)) return null; return { text: neu, was: was.map(([z, w]) => tx`Zeile ${z}: ${w[0] === '+' ? tx`${w[1]} ergaenzt` : tx`${w[1]} gestrichen`}`) };
}
function js(t, modul) {
  const lesen = x => { try { new vm.Script(x, { filename: 'datei.js' }); return null; } catch (e) { return e instanceof SyntaxError || e?.name === 'SyntaxError' ? e : null; } };
  if (/@flow\b/.test(t.slice(0, 600))) return null;
  let f = modul ? lesen(alsSkript(t)) : lesen(t);
  if (f && !modul && /import statement|import declarations|Unexpected token 'export'|import\.meta|await is only valid|Illegal return/i.test(f.message)) f = lesen(alsSkript(t));      // return ganz oben ist in Node-Skripten erlaubt
  if (!f || /import statement|import declarations|Unexpected token '(?:export|import)'/i.test(f.message)) return null;      // zusammengedraengte Module: nicht zu beurteilen
  const s = String(f.stack || ''), z = Number(/datei\.js:(\d+)/.exec(s)?.[1]) || 0;
  let k = null; if (/Unexpected|missing|Invalid|expected/i.test(f.message)) try { k = klammern(t); } catch {}
  return { zeile: z, text: f.message, klammer: k };
}
function html(t) {
  for (const m of t.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)) {
    if (/\bsrc\s*=/i.test(m[1]) || !m[2].trim()) continue;
    const art = /\btype\s*=\s*["']?([^"'\s>]+)/i.exec(m[1])?.[1].toLowerCase();
    if (art && !['module', 'text/javascript', 'application/javascript'].includes(art)) continue;
    const f = js(m[2], art === 'module'); if (f) { const ab = t.slice(0, m.index + m[0].indexOf('>') + 1).split('\n').length - 1; return { zeile: f.zeile ? ab + f.zeile : 0, text: f.text, klammer: f.klammer?.replace(/(Zeile|line) (\d+)/g, (_, w, n) => `${w} ${ab + Number(n)}`) }; }
  }
  // <script> offen, aber nie geschlossen: Die Datei ist mitten im Skript zu Ende
  const auf = (t.match(/<script\b/gi) || []).length, zu = (t.match(/<\/script/gi) || []).length;
  return auf > zu ? { zeile: 0, text: '<script> ohne </script>' } : null;
}
let python;                                                   // undefined = noch nicht gesucht, null = nicht da
const PY = "import ast,sys\ntry:\n ast.parse(sys.stdin.buffer.read())\n print('GUT')\nexcept SyntaxError as e:\n print('FEHLER|%s|%s: %s' % (e.lineno or 0, type(e).__name__, e.msg))\nexcept Exception:\n print('GUT')";
const pyLauf = (exe, t) => new Promise(res => {
  const p = execFile(exe, ['-c', PY], { windowsHide: true, timeout: 6000, encoding: 'utf8', env: { ...process.env, PYTHONIOENCODING: 'utf8' } }, (e, aus) => res(/^(GUT|FEHLER)/.test(aus || '') ? aus.trim() : null));
  p.stdin?.on('error', () => {}); p.stdin?.end(t);
});
async function py(t) {
  let r = null;
  if (python === undefined) { python = null; for (const x of ['python', 'py']) if ((r = await pyLauf(x, t))) { python = x; break; } } else if (python) r = await pyLauf(python, t);
  const m = /^FEHLER\|(\d+)\|(.*)/.exec(r || ''); return m ? { zeile: +m[1], text: m[2] } : null;
}
// { zeile, text, stelle } oder null
export async function syntax(datei, t) {
  const e = path.extname(datei).toLowerCase(); let f = null;
  if (t.length > 3e6) return null;
  try {
    if (e === '.js' || e === '.cjs') f = js(t, false); else if (e === '.mjs') f = js(t, true);
    else if (e === '.html' || e === '.htm') f = html(t); else if (e === '.py') f = await py(t);
    else if (e === '.json' && !/^(ts|js)config.*\.json$|\.code-workspace$/i.test(path.basename(datei)) && !/[\\/]\.vscode[\\/]/i.test(datei) && t.trim()) { try { JSON.parse(t.replace(/^\ufeff/, '')); } catch (x) { const p = Number(/position (\d+)/.exec(x.message)?.[1]); f = { zeile: p >= 0 ? t.slice(0, p).split('\n').length : 0, text: x.message.slice(0, 160) }; } }
  } catch { return null; }
  if (f?.klammer) f.text += '. ' + f.klammer;
  if (f?.zeile) f.stelle = (t.split('\n')[f.zeile - 1] || '').trim().slice(0, 160);
  return f;
}
