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
console.log('Firefox-Fassung gebaut:', ziel);
