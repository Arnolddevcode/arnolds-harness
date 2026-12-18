// node firefox.mjs   Baut aus diesem Ordner die Firefox-Fassung in ..\browser-erweiterung-firefox.
// Gleicher Code; nur das Manifest unterscheidet sich (Hintergrundskript statt Service Worker, feste Gecko-Kennung, kein "key").
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const hier = path.dirname(fileURLToPath(import.meta.url)), ziel = path.join(hier, '..', 'browser-erweiterung-firefox');
fs.rmSync(ziel, { recursive: true, force: true }); fs.mkdirSync(ziel, { recursive: true });
for (const f of ['hintergrund.js', 'seite.js', 'optionen.html', 'optionen.js', 'icon.png']) fs.copyFileSync(path.join(hier, f), path.join(ziel, f));
fs.cpSync(path.join(hier, '_locales'), path.join(ziel, '_locales'), { recursive: true });
const m = JSON.parse(fs.readFileSync(path.join(hier, 'manifest.json'), 'utf8'));
delete m.key; delete m.minimum_chrome_version;
m.background = { scripts: ['seite.js', 'hintergrund.js'] };
m.browser_specific_settings = { gecko: { id: 'arnolds-harness@arnolddevcode', strict_min_version: '128.0' } };
m.options_ui = { page: 'optionen.html' };
fs.writeFileSync(path.join(ziel, 'manifest.json'), JSON.stringify(m, null, 2) + '\n');
// Dazu eine einzelne Datei arnolds-harness.xpi (ein ZIP, manifest.json ganz oben). Ohne Unterschrift von Mozilla nimmt normales Firefox sie
// nur als temporaeres Add-on; dauerhaft geht sie in Developer Edition, Nightly oder ESR mit xpinstall.signatures.required = false.
import zlib from 'node:zlib';
function zip(ordner, datei) {
  const eintraege = [], teile = []; let pos = 0;
  const alle = (d, vor = '') => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? alle(path.join(d, e.name), vor + e.name + '/') : [[vor + e.name, path.join(d, e.name)]]);
  for (const [name, voll] of alle(ordner).filter(([n]) => !n.endsWith('.xpi')).sort((a, b) => a[0] === 'manifest.json' ? -1 : b[0] === 'manifest.json' ? 1 : a[0].localeCompare(b[0]))) {
    const roh = fs.readFileSync(voll), dicht = zlib.deflateRawSync(roh, { level: 9 }), crc = zlib.crc32(roh), n = Buffer.from(name, 'utf8');
    const k = Buffer.alloc(30); k.writeUInt32LE(0x04034b50, 0); k.writeUInt16LE(20, 4); k.writeUInt16LE(0x0800, 6); k.writeUInt16LE(8, 8); k.writeUInt16LE(0, 10); k.writeUInt16LE(0x21, 12);
    k.writeUInt32LE(crc, 14); k.writeUInt32LE(dicht.length, 18); k.writeUInt32LE(roh.length, 22); k.writeUInt16LE(n.length, 26); k.writeUInt16LE(0, 28);
    eintraege.push({ n, crc, d: dicht.length, r: roh.length, pos }); teile.push(k, n, dicht); pos += 30 + n.length + dicht.length;
  }
  const start = pos;
  for (const e of eintraege) {
    const z = Buffer.alloc(46); z.writeUInt32LE(0x02014b50, 0); z.writeUInt16LE(20, 4); z.writeUInt16LE(20, 6); z.writeUInt16LE(0x0800, 8); z.writeUInt16LE(8, 10); z.writeUInt16LE(0, 12); z.writeUInt16LE(0x21, 14);
    z.writeUInt32LE(e.crc, 16); z.writeUInt32LE(e.d, 20); z.writeUInt32LE(e.r, 24); z.writeUInt16LE(e.n.length, 28); z.writeUInt32LE(e.pos, 42);
    teile.push(z, e.n); pos += 46 + e.n.length;
  }
  const ende = Buffer.alloc(22); ende.writeUInt32LE(0x06054b50, 0); ende.writeUInt16LE(eintraege.length, 8); ende.writeUInt16LE(eintraege.length, 10); ende.writeUInt32LE(pos - start, 12); ende.writeUInt32LE(start, 16);
  teile.push(ende); fs.writeFileSync(datei, Buffer.concat(teile));
}
zip(ziel, path.join(ziel, 'arnolds-harness.xpi'));
console.log('Firefox-Fassung gebaut:', ziel, '+ arnolds-harness.xpi');
