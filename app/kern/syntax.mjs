// Syntaxpruefung gleich nach dem Schreiben. Anlass (23.12.2026): Von 17 falschen Loesungen des lokalen Modells waren 5 nur an der Form kaputt (falsche
// Einrueckung, Leerzeichen mitten im Namen). Das Modell sieht so etwas im eigenen Text nicht, ein Parser findet es sofort und nennt die Zeile.
// Gemeldet wird nur, was sicher kaputt ist: Laesst sich etwas nicht beurteilen (Python fehlt, unbekannte Endung), bleibt die Pruefung still.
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
function js(t, modul) {
  const lesen = x => { try { new vm.Script(x, { filename: 'datei.js' }); return null; } catch (e) { return e instanceof SyntaxError || e?.name === 'SyntaxError' ? e : null; } };
  if (/@flow\b/.test(t.slice(0, 600))) return null;
  let f = modul ? lesen(alsSkript(t)) : lesen(t);
  if (f && !modul && /import statement|import declarations|Unexpected token 'export'|import\.meta|await is only valid|Illegal return/i.test(f.message)) f = lesen(alsSkript(t));      // return ganz oben ist in Node-Skripten erlaubt
  if (!f || /import statement|import declarations|Unexpected token '(?:export|import)'/i.test(f.message)) return null;      // zusammengedraengte Module: nicht zu beurteilen
  const s = String(f.stack || ''), z = Number(/datei\.js:(\d+)/.exec(s)?.[1]) || 0;
  return { zeile: z, text: f.message };
}
function html(t) {
  for (const m of t.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)) {
    if (/\bsrc\s*=/i.test(m[1]) || !m[2].trim()) continue;
    const art = /\btype\s*=\s*["']?([^"'\s>]+)/i.exec(m[1])?.[1].toLowerCase();
    if (art && !['module', 'text/javascript', 'application/javascript'].includes(art)) continue;
    const f = js(m[2], art === 'module'); if (f) return { zeile: f.zeile ? t.slice(0, m.index + m[0].indexOf('>') + 1).split('\n').length - 1 + f.zeile : 0, text: f.text };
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
  if (f?.zeile) f.stelle = (t.split('\n')[f.zeile - 1] || '').trim().slice(0, 160);
  return f;
}
