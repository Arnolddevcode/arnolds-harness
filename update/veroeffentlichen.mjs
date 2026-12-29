// Neue Version fuer alle bereitstellen:  veroeffentlichen.cmd 1.2.0 "Was ist neu"
// Baut das Setup, unterschreibt es und laedt es zu GitHub. Nur bauen und unterschreiben: --nur-bauen anhaengen.
// Danach genau dieses gepruefte Setup hochladen, ohne neu zu bauen: --nur-hochladen anhaengen.
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import { oeffnen, neuer } from '../app/kern/update.mjs';
const hier = path.dirname(fileURLToPath(import.meta.url)), app = path.join(hier, '..', 'app'), fertig = path.join(hier, 'fertig');
const [version, ...r] = process.argv.slice(2), nurBauen = r.includes('--nur-bauen'), nurHoch = r.includes('--nur-hochladen'), notizen = r.filter(x => !/^--nur-(bauen|hochladen)$/.test(x)).join(' ');
const K = JSON.parse(fs.readFileSync(path.join(app, 'aktualisierung.json'), 'utf8')), ziel = fs.existsSync(path.join(hier, 'ziel.json')) ? JSON.parse(fs.readFileSync(path.join(hier, 'ziel.json'), 'utf8')) : null;   // { github: 'name/arnolds-harness' }
const halt = t => { console.error('FEHLER: ' + t); process.exit(1); }, lauf = (exe, args, o = {}) => { const p = spawnSync(exe, args, { stdio: 'inherit', ...o }); if (p.status !== 0) halt(`${path.basename(exe)} ist fehlgeschlagen.`); };
if (!/^\d+\.\d+\.\d+$/.test(version || '')) halt('Version fehlt, zum Beispiel 1.2.0');
if (!nurHoch) for (const t of ['syntax', 'erkennen', 'hardware', 'update', 'bausteine', 'sprache', 'erweitert', 'reparatur', 'update-ablauf', 'film', 'form', 'zuege', 'schnellstart']) lauf(process.execPath, [path.join(app, 'test', t + '.test.mjs')]);
const pj = path.join(app, 'package.json'), p = JSON.parse(fs.readFileSync(pj, 'utf8'));
if (nurHoch && version !== p.version) halt(`Gebaut ist ${p.version}, nicht ${version}.`);
if (version !== p.version) { if (!neuer(version, p.version)) halt(`Die neue Version muss hoeher sein als ${p.version}.`); p.version = version; fs.writeFileSync(pj, JSON.stringify(p, null, 2) + '\n'); }
// Hilfsprogramm fuer die PC-Steuerung und Firefox-Fassung der Erweiterung frisch bauen (hand.exe kann von der laufenden App belegt sein, darum eigener Ordner)
fs.mkdirSync(path.join(app, '..', 'hand', 'dist'), { recursive: true });
// Nur neu bauen, wenn hand.cs sich geaendert hat: jede neue exe verliert den Ruf beim Virenschutz (gemeldete Fehlalarme gelten je Datei)
if (!nurHoch) { const exe = path.join(app, '..', 'hand', 'dist', 'hand.exe'), cs = path.join(app, '..', 'hand', 'hand.cs');
  if (!fs.existsSync(exe) || fs.statSync(cs).mtimeMs > fs.statSync(exe).mtimeMs) lauf(process.execPath, [path.join(app, '..', 'hand', 'bauen.mjs'), path.join('dist', 'hand.exe')]); }
if (!nurHoch) lauf(process.execPath, [path.join(app, '..', 'browser-erweiterung', 'firefox.mjs')]);
if (!nurHoch) lauf(process.execPath, [path.join(app, 'node_modules', 'electron-builder', 'cli.js'), '--win', '--x64', '--publish', 'never'], { cwd: app });
// Immer derselbe Dateiname: so bleibt der Link fuer Freunde gleich. ALT haelt die Links aus der Zeit als "Qwen Lokal" am Leben.
// 'produkt' bleibt qwen-lokal: Version 1.1.0 nimmt nur Updates mit diesem Wort an.
const datei = 'Arnolds-Harness-Setup.exe', ALT = 'Qwen-Lokal-Setup.exe', b = fs.readFileSync(path.join(hier, 'bau', `Arnolds-Harness-Setup-${version}.exe`));
const daten = JSON.stringify({ produkt: 'qwen-lokal', version, datei, groesse: b.length, sha512: crypto.createHash('sha512').update(b).digest('hex'), notizen, datum: new Date().toISOString().slice(0, 10), adresse: K.adressen[0] || undefined });
const huelle = { daten, unterschrift: crypto.sign(null, Buffer.from(daten), fs.readFileSync(path.join(hier, 'geheim', 'update-schluessel.pem'))).toString('base64') };
oeffnen(huelle, K.schluessel);                                // passt der Schluessel zu dem, der in der App steckt?
fs.mkdirSync(fertig, { recursive: true }); for (const d of [datei, ALT]) fs.writeFileSync(path.join(fertig, d), b); fs.writeFileSync(path.join(fertig, 'stand.json'), JSON.stringify(huelle));
console.log(`Fertig: ${path.join(fertig, datei)} (${Math.round(b.length / 1e6)} MB)`);
if (nurBauen) process.exit(0); if (!ziel) halt('ziel.json fehlt, darum nichts hochgeladen.');
// gh legt die Version erst als Entwurf an und schaltet sie frei, wenn beide Dateien oben sind: kein PC sieht je ein halbes Update
lauf(path.join(hier, 'gh', 'bin', 'gh.exe'), ['release', 'create', 'v' + version, path.join(fertig, datei), path.join(fertig, ALT), path.join(fertig, 'stand.json'), '--repo', ziel.github, '--title', 'Arnolds Harness ' + version, '--notes', notizen || 'Verbesserungen und Korrekturen', '--latest'],
  { env: { ...process.env, GH_CONFIG_DIR: path.join(hier, 'geheim', 'gh'), GH_PROMPT_DISABLED: '1' } });
for (const adr of K.adressen) { const x = oeffnen(await (await fetch(adr.replace(/\/?$/, '/') + 'stand.json', { cache: 'no-store' })).json(), K.schluessel); console.log(x.version === version ? `Online: Version ${version} ist sichtbar unter ${adr}` : 'ACHTUNG: online steht noch Version ' + x.version); }
