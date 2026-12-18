// Werkzeug fuer Entwickler: Texte in kern/en.mjs oder ui/en.js setzen, ohne das Format zu aendern.
// node test/uebersetzen.mjs <kern|ui> <json-datei>   json: [{ "alt": "alter deutscher Schluessel oder null", "de": "neuer Schluessel", "en": "English" }]
// Ohne "de" wird "alt" geloescht. Ohne "en" bleibt die englische Fassung von "alt".
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url';
const app = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const datei = path.join(app, process.argv[2] === 'ui' ? 'ui/en.js' : 'kern/en.mjs');
const EN = { ...(await import(pathToFileURL(datei) + '?' + Date.now())).default };
const liste = JSON.parse(fs.readFileSync(process.argv[3], 'utf8'));
for (const { alt, de, en } of liste) {
  let wert = en;
  if (alt != null) { if (!Object.hasOwn(EN, alt)) throw new Error('Nicht gefunden: ' + alt.slice(0, 80)); wert ??= EN[alt]; delete EN[alt]; }
  if (de != null) { if (wert == null) throw new Error('Englisch fehlt: ' + de.slice(0, 80)); EN[de] = wert; }
}
const kopf = fs.readFileSync(datei, 'utf8').split('\n')[0];
fs.writeFileSync(datei, kopf + '\nexport default {\n' + Object.entries(EN).map(([k, v]) => ` ${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n') + '\n};\n');
console.log(`${path.basename(datei)}: ${liste.length} Aenderungen, ${Object.keys(EN).length} Texte`);
