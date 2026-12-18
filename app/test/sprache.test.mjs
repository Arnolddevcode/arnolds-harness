// node test/sprache.test.mjs   Every text in tx() needs an English translation with the same placeholders.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const app = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), lies = f => fs.readFileSync(path.join(app, f), 'utf8'); let falsch = 0;
const platz = s => (s.match(/\{\d+\}/g) || []).sort().join();
for (const [ordner, datei, quellen] of [['ui', 'en.js', ['app.js', 'einstellungen.js', 'markdown.js', 'takt.js', 'browser.js', 'kontext.js']], ['kern', 'en.mjs', ['../main.mjs', ...fs.readdirSync(path.join(app, 'kern')).filter(f => f.endsWith('.mjs') && f !== 'en.mjs' && f !== 'sprache.mjs')]]]) {
  const EN = (await import('../' + ordner + '/' + datei)).default; let n = 0;
  for (const [de, en] of Object.entries(EN)) if (platz(de) !== platz(en)) { falsch++; console.log('PLACEHOLDER', datei, JSON.stringify(de)); }
  for (const q of quellen) for (const m of lies(path.join(ordner, q)).matchAll(/\btx\(('(?:[^'\\]|\\.)*')\)/g)) { n++; const k = new Function('return ' + m[1])(); if (!Object.hasOwn(EN, k)) { falsch++; console.log('MISSING', q, JSON.stringify(k)); } }
  console.log(`${datei}: ${n} texts checked`);
}
process.exit(falsch ? 1 : 0);
