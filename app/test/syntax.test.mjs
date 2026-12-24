// node test/syntax.test.mjs   Syntaxpruefung nach dem Schreiben: findet Kaputtes mit Zeile, schweigt bei allem Gueltigen
import { syntax } from '../kern/syntax.mjs';
let falsch = 0; const ok = async (n, d, t, zeile) => { const f = await syntax(d, t), gut = zeile === null ? !f : f && (zeile === undefined || f.zeile === zeile); if (!gut) falsch++; console.log(gut ? 'ok    ' : 'FEHLER', n, gut ? '' : JSON.stringify(f)); };
await ok('JS gueltig', 'a.js', 'const a = 1;\nlet b = a?.c ?? 2;', null);
await ok('JS kaputt mit Zeile', 'a.js', 'const a = 1;\nlet b = _ EIN;\n', 2);
await ok('Modul: import, export, await ganz oben', 'a.mjs', "import fs, { x as y } from 'node:fs';\nimport {\n a,\n b\n} from './b.mjs';\nimport './c.mjs';\nexport default class A {}\nexport const q = await a(import.meta.url);\nexport { y };\nexport * from './d.mjs';\nexport async function z() {}\n", null);
await ok('Modul kaputt, Zeile stimmt trotz import ueber mehrere Zeilen', 'a.mjs', "import {\n a,\n b\n} from './b.mjs';\nexport const q = (1;\n", 5);
await ok('Modul-Schreibweise in .js ist erlaubt', 'a.js', "import a from 'a';\nexport default a;\n", null);
await ok('import als Text im Code stoert nicht', 'a.mjs', "const t = `\nimport x from 'y'\n`;\nconst u = import('./z.mjs');", null);
await ok('HTML gueltig, JSON-Block und fremdes Skript bleiben aussen vor', 'a.html', '<script src="x.js"></script><script type="application/ld+json">{kein js}</script><script>let a = 1;</script>', null);
await ok('HTML: Zeile zaehlt ab Dateianfang', 'a.html', '<!doctype html>\n<body>\n<script>\nlet a = 1;\nlet a2 = (;\n</script>', 5);
await ok('HTML: Skript mitten im Text zu Ende', 'a.html', '<body><script>let a = 1;', undefined);
await ok('JSON gueltig', 'a.json', '{"a":[1,2]}', null); await ok('JSON kaputt', 'a.json', '{"a":[1,2}', undefined); await ok('tsconfig darf Kommentare haben', 'tsconfig.json', '{ // ja\n}', null);
await ok('unbekannte Endung bleibt still', 'a.rs', 'fn main( {', null);
const { execFileSync } = await import('node:child_process'); let hat = false; try { hat = /^3/.test(execFileSync('python', ['-c', 'import sys;print(sys.version)'], { encoding: 'utf8' })); } catch {}
if (hat) { await ok('Python gueltig', 'a.py', 'def f():\n    return "ä"\n', null); await ok('Python Einrueckung', 'a.py', 'def f():\n    a = 1\n      b = 2\n', 3); await ok('Python Leerzeichen im Namen', 'a.py', 'x = 1\nif x not in _ EINHEITEN:\n    pass\n', 2); } else console.log('ok     Python fehlt hier, uebersprungen');
// Mitgelieferte Bausteine: lesbar, und alles, was die Anleitung nennt, gibt es auch
{ const fs = await import('node:fs'), d = new URL('../kern/anleitungen/3d-szene/', import.meta.url), js = fs.readFileSync(new URL('szene.js', d), 'utf8'), md = fs.readFileSync(new URL('SKILL.md', d), 'utf8'); await ok('3D-Baukasten: Syntax', 'szene.js', js, null); const da = /w\.Teile = \{([^}]*)\}/.exec(js)[1].split(',').map(x => x.trim()), soll = /const \{([^}]*)\} = Teile/.exec(md)[1].split(',').map(x => x.trim()), fehlt = soll.filter(x => !da.includes(x)), m = [...md.matchAll(/\bS\.(\w+)\(/g)].map(x => x[1]).filter(x => !new RegExp('^  ' + x + '\\(', 'm').test(js)); const gut = !fehlt.length && !m.length && !js.includes('</script'); if (!gut) falsch++; console.log(gut ? 'ok    ' : 'FEHLER', '3D-Baukasten: Anleitung und Teile passen zusammen', gut ? '' : fehlt.join() + ' ' + m.join()); }
process.exit(falsch ? 1 : 0);
