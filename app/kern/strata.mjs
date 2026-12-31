// Der Modell-Server (Strata) gehoert zur App: Hardware erkennen, Modell waehlen, installieren, starten, stoppen.
// Auf dem PC, auf dem die App gebaut wird, liegt schon alles in ..\strata_neu und ..\strata_trial\data ("eigen"). Auf jedem anderen PC
// liegt alles in EINEM Ordner, den der Nutzer bei der Einrichtung waehlt. Geladen wird nur von den Originalseiten.
import { tx, englisch } from './sprache.mjs';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { spawn, execFile } from 'node:child_process';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { SYSTEM, GEPACKT, QWEN, TMP, DATEN, einst, einstSpeichern, lesenJson, schreibenJson } from './konfig.mjs';
import * as klick from './klickmodell.mjs';
import * as schnell from './schnellstart.mjs';

const PORT = new URL(QWEN).port, SYS32 = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32');
// Fest eingetragen und geprueft. Eine neue Strata-Version kommt mit einem App-Update, nachdem sie hier getestet wurde.
export const CONTROL = { version: '0.1.83', mb: 64, url: 'https://github.com/Niko1221/Strata/releases/download/v0.2.33/strata-control-0.1.83-windows-x86_64.zip', sha256: '1fc43802429150967a2bcbe511162e4c9ae7ba058a46c331e453eddb69ba6382' };
const FAMILIE = 'qwen4-35b-a3b';
// gb = Groesse des Modells, laden = kompletter Download, platz = waehrend der Einrichtung noetig, karte = ab so viel Grafikspeicher
// empfiehlt Strata es. treffer = wie oft das Modell dasselbe naechste Wort waehlt wie das ungekuerzte Original.
export const MODELLE = [
  { id: 'GSQ-RCO-Q4_K_S', gb: 20.9, laden: 44, platz: 64, karte: 22, treffer: 97.1 },
  { id: 'GSQ-RCO-Q3_K_XL', gb: 18.8, laden: 42, platz: 61, karte: 20, treffer: 96.6 },
  { id: 'GSQ-RCO-Q3_K', gb: 16.6, laden: 40, platz: 58, karte: 18, treffer: 95.7 },
  { id: 'GSQ-RCO-Q3_K_XXS', gb: 14.5, laden: 37, platz: 55, karte: 15, treffer: 94.2 },
  { id: 'GSQ-RCO-IQ2_S', gb: 13.4, laden: 36, platz: 52, karte: 8, treffer: null }
];

// Neue Nutzer waehlen zwischen drei Modellen (Nutzerwunsch 22.12.2026). Alle drei sind dasselbe Qwen4-35B-A3B, nur verschieden stark gekuerzt.
// Die uebrigen Fassungen bleiben unter "Erweitert": wer eine davon benutzt, behaelt sie.
export const ARNOLD = [
  { stufe: 'fast', name: 'Arnold Fast', id: 'GSQ-RCO-IQ2_S', ab: 0 },
  { stufe: 'standard', name: 'Arnold Standard', id: 'GSQ-RCO-Q3_K_XXS', ab: 14.4 },
  { stufe: 'quality', name: 'Arnold Quality', id: 'GSQ-RCO-Q4_K_S', ab: 22 }
];
export const GRUND = 'Qwen4-35B-A3B';
// ---------- Inkling 2 Mini, das zweite lokale Modell ----------
// Nutzerwunsch 30.12.2026. Klickt auf Bildschirmfotos genauer als Qwen (13 statt 8 von 16), schreibt aber dreimal langsamer. Liegt in ..\\inkling, mit eigenen Ordnern
// fuer Strata, damit Qwens Profile unberuehrt bleiben. Es laeuft immer nur eines der beiden, auf demselben Port. Werte gemessen, siehe ..\\inkling\\TEMPO.md:
// karte = GB Experten auf der Karte. Mehr Experten sind LANGSAMER, dann passt der Gespraechsspeicher nicht mehr daneben. haeppchen = Tokens je Leseschritt.
export const INKLING = { id: 'INKLING-2-MINI-IQ2_S', name: 'Inkling 2 Mini', echt: 'Inkling-2-Mini 26B, IQ2_S', datei: 'Inkling-2-Mini-GSQ-RCO-IQ2_S.gguf', label: 'Inkling IQ2_S', kontext: 48, karte: 2.4, haeppchen: 2048, platte: 2, lesen: 0.57 };
const INK_ORDNER = path.join(SYSTEM, 'inkling'), inkEngine = l => path.join(l, 'Strata', 'components', 'shapes', 'inkling2', 'engine');
const quant = id => String(id || '').replace('GSQ-RCO-', '');
// { name: 'Arnold Fast', echt: 'Qwen4-35B-A3B, IQ2_S' }; andere Fassungen heissen wie das Grundmodell
export const modellName = id => id === INKLING.id ? { name: INKLING.name, echt: INKLING.echt, kurz: 'Inkling', lesen: INKLING.lesen } : ({ name: ARNOLD.find(a => a.id === id)?.name || GRUND, echt: id ? `${GRUND}, ${quant(id)}` : GRUND });
const ruf = (exe, args, o = {}) => new Promise(res => execFile(exe, args, { windowsHide: true, maxBuffer: 4e6, timeout: 30000, ...o }, (e, out) => res(e ? '' : out)));

// ---------- Hardware ----------
// aktiv = [{ vendorId, deviceId }] von Electron: die Registry kennt auch Karten, die laengst ausgebaut sind
export async function hardware(aktiv = []) {
  const schl = 'HKLM\\SYSTEM\\CurrentControlSet\\Control\\Class\\{4d36e968-e325-11ce-bfc1-08002be10318}';
  let karten = [];
  for (const t of await Promise.all(Array.from({ length: 12 }, (_, i) => ruf(path.join(SYS32, 'reg.exe'), ['query', `${schl}\\${String(i).padStart(4, '0')}`])))) {
    if (!t) continue;
    const w = n => new RegExp(`^\\s*${n}\\s+REG_\\w+\\s+(.+?)\\s*$`, 'mi').exec(t)?.[1];
    const id = /ven_([0-9a-f]{4})&dev_([0-9a-f]{4})/i.exec(w('MatchingDeviceId') || ''); if (!id) continue;
    karten.push({ name: w('DriverDesc') || tx('Grafikkarte'), vendor: parseInt(id[1], 16), device: parseInt(id[2], 16), vram: Number(w('HardwareInformation\\.qwMemorySize') || 0) / 2 ** 30 });
  }
  const da = karten.filter(k => aktiv.some(a => a.vendorId === k.vendor && a.deviceId === k.device)); if (da.length) karten = da;
  karten = karten.map(k => ({ ...k, marke: { 0x10de: 'nvidia', 0x1002: 'amd', 0x8086: 'intel' }[k.vendor] || 'andere', ...geht(k) }));
  karten.sort((a, b) => b.geht - a.geht || b.vram - a.vram);
  return { karte: karten[0] || null, karten, ram: os.totalmem() / 2 ** 30, cpu: os.cpus()[0]?.model.trim() || '', kerne: os.cpus().length };
}
export function geht(k) {
  if (k.vram < 5.5) return { geht: false, warum: tx('Diese Karte hat zu wenig eigenen Speicher. Nötig sind mindestens 6 GB.') };
  if (k.vendor === 0x10de) return { geht: true };
  if (k.vendor === 0x1002) return /RX\s*(9[0-9]{3}|7[0-9]{3}|6[0-9]{3})|R9700|W7[0-9]00|W6[0-9]00/i.test(k.name) ? { geht: true } : { geht: false, warum: tx('Strata unterstützt bei AMD die Radeon-Reihen RX 6000, 7000 und 9000.') };
  return { geht: false, warum: tx('Strata läuft hier nur mit einer NVIDIA- oder AMD-Karte.') };
}
// Passt ein Modell? Was nicht auf die Karte passt, liegt im RAM; 12 GB davon brauchen Windows und andere Programme.
// Geeicht an RTX 5060 8 GB + 24 GB RAM: IQ2_S laeuft schnell, das naechstgroessere nicht mehr ganz aus dem RAM.
export function modelle(hw) {
  const vram = hw.karte?.geht ? hw.karte.vram : 0, platz = vram * 0.85 + Math.max(0, hw.ram - 12);
  const l = MODELLE.map(m => ({ ...m, passt: vram > 0 && m.gb + 4.5 <= platz, ganz: vram + 0.6 >= m.karte }));
  // Empfohlen: das groesste der drei, fuer das die Karte gemacht ist und das in Karte und RAM passt
  const e = ARNOLD.filter(a => vram >= a.ab).map(a => l.find(m => m.id === a.id)).filter(m => m.passt).at(-1);
  return l.map(m => ({ ...m, ...modellName(m.id), stufe: ARNOLD.find(a => a.id === m.id)?.stufe || null, empfohlen: m === (e || null) }));
}

// ---------- Ordner ----------
const EIGEN = !GEPACKT && !process.env.QWEN_STRATA_TEST && fs.existsSync(path.join(SYSTEM, 'strata_neu', 'control', 'strata.py'));
// Welches der beiden lokalen Modelle ist gewaehlt? Fehlt Inkling auf der Platte, gilt immer Qwen
export const inklingDa = () => EIGEN && fs.existsSync(path.join(INK_ORDNER, 'modell', INKLING.datei)) && fs.existsSync(inkEngine(path.join(INK_ORDNER, 'localappdata')));
export const lokalesModell = () => einst.lokalModell === 'inkling' && inklingDa() ? 'inkling' : 'qwen';
export function ort() {
  if (EIGEN && lokalesModell() === 'inkling') { const i = INK_ORDNER; return { eigen: true, inkling: true, control: path.join(SYSTEM, 'strata_neu', 'control'), lokal: path.join(i, 'localappdata'), roaming: path.join(i, 'appdata'), home: path.join(i, 'home'), daten: path.join(i, 'daten'), datei: path.join(i, 'modell', INKLING.datei), modell: INKLING.id }; }
  if (EIGEN) { const s = path.join(SYSTEM, 'strata_neu'); return { eigen: true, control: path.join(s, 'control'), lokal: path.join(s, 'localappdata'), roaming: path.join(s, 'appdata'), home: path.join(s, 'home'), daten: path.join(SYSTEM, 'strata_trial', 'data'), modell: 'GSQ-RCO-IQ2_S' }; }
  const s = einst.strata; if (!s?.ordner) return null;
  const p = path.join(s.ordner, 'programm');
  return { eigen: false, ordner: s.ordner, control: path.join(p, 'control-' + CONTROL.version), lokal: path.join(p, 'localappdata'), roaming: path.join(p, 'appdata'), home: path.join(p, 'home'), daten: path.join(s.ordner, 'modelle'), modell: s.modell, marke: s.marke };
}
export const eingerichtet = () => EIGEN || (!!einst.strata?.fertig && fs.existsSync(einst.strata.ordner));
export const eigenerPc = EIGEN;
// Das mitgelieferte Python der Engine fuehrt auch die Freigabe-Regeln aus
export const python = () => { const o = ort(), p = o && path.join(o.control, 'python', 'python.exe'); return p && fs.existsSync(p) ? p : null; };
export async function frei(ordner) { let p = path.resolve(ordner); while (!fs.existsSync(p) && path.dirname(p) !== p) p = path.dirname(p); try { const s = await fs.promises.statfs(p); return s.bavail * s.bsize / 1e9; } catch { return 0; } }
export async function vorschlag() {
  let best = null;
  for (const b of 'CDEFGHIJKLMNOPQRSTUVWXYZ') { const w = b + ':\\'; try { if (!fs.existsSync(w)) continue; const g = await frei(w); if (!best || g > best.g * (best.b === 'C' ? 1.5 : 1)) best = { b, g }; } catch {} }
  return best?.b === 'C' || !best ? path.join(os.homedir(), 'Arnolds Harness Modell') : `${best.b}:\\Arnolds Harness Modell`;
}

// ---------- Zustand ----------
// art: aus | laedt (Einrichtung) | raeumt | startet | an | fehler
const komma = z => englisch() ? z : z.replace('.', ',');
export const lage = { art: 'aus', text: '', prozent: null, resident: null, tps: null, gestartet: false };
let melden = () => {}, kind = null, abbruch = null, bruecke = null, seit = 0;
export const beiAenderung = f => { melden = f; };
function setze(w) { Object.assign(lage, w); melden(lage); }
const protokoll = [];
function zeile(z) { protokoll.push(z); if (protokoll.length > 300) protokoll.shift(); }
export const letzteZeilen = () => protokoll.slice(-40).join('\n');

// Das AMD-Paket enthaelt Dateien mit bis zu 149 Zeichen langem Namen. Wird der ganze Pfad laenger als 259, oeffnet Windows sie nicht, und
// AMDs Bibliothek stuerzt dann mit 0xC0000005 ab (ROCm/rocm-libraries#9962). Darum liegt die Engine bei AMD in einem kurzen Ordner.
// Platz brauchen: 149 + "\\shapes\\q4_lite\\engine\\0.1.83-windows-x86_64-hip-rx9070\\" + etwas Luft fuer laengere Versionsnummern
const KURZ = 48;
export function engineOrdner(ordner) { const hier = path.join(ordner, 'engine'); return hier.length <= KURZ ? hier : path.join(path.parse(ordner).root, 'Arnolds-Engine'); }
// Schon geladene Engine umziehen (gleiches Laufwerk, also sofort). Am alten Platz bleibt ein Verweis, weil Strata sich dort Pfade gemerkt hat
export async function engineUmziehen(o) {
  if (o.marke !== 'amd') return;
  const alt = path.join(o.lokal, 'Strata', 'components'), neu = engineOrdner(o.ordner);
  const st = fs.lstatSync(alt, { throwIfNoEntry: false });
  if (st && !st.isSymbolicLink() && !fs.existsSync(neu)) {
    for (let i = 0; ; i++) try { fs.renameSync(alt, neu); break; } catch (e) { if (i > 9) throw new Error(tx`Die Engine ließ sich nicht nach ${neu} verschieben. Starte den PC neu und versuch es noch einmal.`); await new Promise(r => setTimeout(r, 500)); }
  }
  fs.mkdirSync(neu, { recursive: true });
  if (!fs.lstatSync(alt, { throwIfNoEntry: false })) { fs.mkdirSync(path.dirname(alt), { recursive: true }); fs.symlinkSync(neu, alt, 'junction'); }
}

// Strata holt sich sonst bei jedem Start still die neueste Engine. Wir bleiben bei der, die zum App-Update getestet wurde: Ist mindestens
// ENGINE_AB da, zeigt die Update-Quelle auf einen leeren Ordner. Dieselbe Quelle liefert aber auch Modelle und Drafter: Darum gilt das nur, wenn genau
// diese Zusammenstellung hier schon einmal lief (einst.engineLief), nie beim Einrichten.
export const ENGINE_AB = '0.1.89', INK_ENGINE_AB = '0.1.83';      // Inkling hat eine eigene Engine mit eigener Zaehlung
const zahl = v => String(v).split('.').reduce((n, x) => n * 1000 + Number(x), 0);
export function engineVersion(namen) { return namen.map(n => /^(\d+\.\d+\.\d+)-/.exec(n)?.[1]).filter(Boolean).sort((a, b) => zahl(b) - zahl(a))[0] || null; }
const engineWurzel = o => o.inkling ? inkEngine(o.lokal) : path.join(o.marke === 'amd' ? engineOrdner(o.ordner) : path.join(o.lokal, 'Strata', 'components'), 'shapes', 'q4_lite', 'engine');
// Was der neuesten Engine laut ihrer eigenen Liste fehlt. Virenscanner loeschen gern nur strata.exe: Der Ordner bleibt stehen, Strata haelt die Engine
// fuer vorhanden und laedt sie nicht nach. Gibt { ordner, version, fehlt: [Dateien] } zurueck
export function engineTeile(wurzel = ort() && engineWurzel(ort())) {
  let n = []; try { n = fs.readdirSync(wurzel); } catch {} const v = engineVersion(n); if (!v) return { ordner: null, version: null, fehlt: [] };
  const l = n.filter(x => x.startsWith(v + '-')).map(x => { const d = path.join(wurzel, x); let f; try { f = JSON.parse(fs.readFileSync(path.join(d, 'engine-component.json'), 'utf8')).files; } catch {} return { ordner: d, version: v, fehlt: !Array.isArray(f) ? ['engine-component.json'] : f.filter(y => { try { return fs.statSync(path.join(d, y.path)).size !== y.bytes; } catch { return true; } }).map(y => y.path) }; });
  return l.find(x => !x.fehlt.length) || l[0];
}
function engineFest(o) { const t = engineTeile(engineWurzel(o)); return !!t.version && !t.fehlt.length && zahl(t.version) >= zahl(o.inkling ? INK_ENGINE_AB : ENGINE_AB); }
// So viel RAM bleibt neben dem Modell frei. Mit 1 GB laeuft 128K gut; bei 256K fehlte am 22.12.2026 danach der Platz fuer die Lesepuffer der
// Engine ("host buffers or events for a chunk"), sie brach beim Laden ab. mehr: zweiter Versuch nach einem Fehlstart
export const freihalten = (ctx, mehr = 0) => (kZahl(ctx) > kZahl(KLEIN) ? 2 : 1) + mehr;
function umgebung(o, fest, frei = 1) {
  const e = { ...process.env, LOCALAPPDATA: o.lokal, APPDATA: o.roaming, STRATA_HOME: o.home, PYTHONUTF8: '1', PYTHONNOUSERSITE: '1', STRATA_NO_PROMPT: '1' };
  for (const k of ['PYTHONHOME', 'PYTHONPATH', 'VIRTUAL_ENV', 'ELECTRON_RUN_AS_NODE']) delete e[k];
  // Ab Werk haelt Strata so viel RAM frei, dass bei 24 GB das halbe Modell staendig von der SSD kommt (gemessen 15-35 statt 70-110 tok/s)
  if (o.marke === 'amd') e.STRATA_COMPONENTS_DIR = engineOrdner(o.ordner);
  if (os.totalmem() < 28 * 2 ** 30) e.STRATA_RESIDENT_HEADROOM_GIB = String(frei);
  if (fest && engineFest(o)) e.STRATA_UPDATE_FEED = path.join(TMP, 'keine-engine-updates');
  // EXACT=0: ausgelagerte Teile rechnet der Prozessor. Ohne die Vorgabe misst die Engine das bei jedem Start neu (gut 20 s), hier war er in allen 28 Messlaeufen rund doppelt so schnell
  if (o.inkling) e.STRATA_INK_EXACT = '0';
  if (o.inkling) e.STRATA_INK_THREADS = String(os.cpus().length);      // ab Werk rechnet nur die Haelfte der Kerne mit (gemessen: 6,1 -> 4,8 s Prozessorzeit)
  if (o.marke !== 'amd') try { Object.assign(e, schnell.hilfe(path.join(DATEN, 'strata-hilfe'))); } catch {}      // ohne geht es auch, nur langsamer
  return e;
}
// Strata meldet den Download nur dann laufend, wenn es sich in einem Fenster glaubt (sonst in 10-%-Schritten)
const LIVE = "import os,sys,runpy\nf=sys.argv[1]\nsys.argv=sys.argv[1:]\nsys.path[0]=os.path.dirname(f)\nif 'launch' in sys.argv and '--stop' not in sys.argv: sys.stdout.isatty=lambda:True\n" + (GEPACKT ? '' : process.env.QWEN_PY_TEST || '') + "\nrunpy.run_path(f,run_name='__main__')";
function strata(o, args, fest = false, frei = 1) {
  for (const d of [o.lokal, o.roaming, o.home, o.daten]) fs.mkdirSync(d, { recursive: true });
  return spawn(path.join(o.control, 'python', 'python.exe'), ['-c', LIVE, path.join(o.control, 'strata.py'), ...args], { cwd: o.control, env: umgebung(o, fest, frei), windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
}

// Stratas Meldungen auf Deutsch
const WORTE = [[/downloading the engine/i, tx('Die Engine für deine Grafikkarte wird geladen')], [/checking the engine|engine for .* is installed/i, tx('Die Engine wird geprüft')], [/picture reader/i, tx('Die Bilderkennung wird geladen')],
  [/draft/i, tx('Der Vorausrater wird geladen (macht Antworten schneller)')], [/download.*\d of [\d.]+ GB|downloading/i, tx('Das Modell wird geladen')], [/checking (them|the files)|verif/i, tx('Die Dateien werden geprüft')],
  [/prepar|convert|pack|split|ready \(a download/i, tx('Das Modell wird für deinen PC vorbereitet')], [/starting the engine|loading the model/i, tx('Das Modell wird in den Speicher geladen')], [/checking your computer/i, tx('Dein PC wird geprüft')]];
function deuten(z) {
  z = z.replace(/\x1b\[[0-9;?]*[A-Za-z]/g, ''); if (protokoll.at(-1)?.split(/\d/)[0] === z.split(/\d/)[0]) protokoll.pop(); zeile(z);
  const t = z.replace(/^\s*(\[[!X]\])?\s*/, ''), p = /(\d+)\s?%\s*$/.exec(t), g = /([\d.]+) of ([\d.]+) GB/.exec(t), w = WORTE.find(([r]) => r.test(t));
  if (/^\s*\[X\]/.test(z)) { lage.fehlerZeile = t; return; }
  // Ohne Engine wuerde Strata trotzdem erst 37 GB laden
  if (/couldn't find an engine|has no engine for/i.test(t)) { lage.fehlerZeile = tx('Strata hat für diese Grafikkarte keine passende Engine gefunden. Es wurde nichts weiter geladen. Oft hilft ein aktueller Grafiktreiber.'); if (kind) baumBeenden(kind.pid); return; }
  if (w) { const text = g ? tx`${w[1]}: ${komma(g[1])} von ${komma(g[2])} GB` : w[1], prozent = g ? 100 * g[1] / g[2] : p ? Number(p[1]) : null; if (text !== lage.text || prozent !== lage.prozent) setze({ text, prozent }); }
}

// ---------- Einrichten ----------
async function laden(url, ziel, sha256, signal, text) {
  if (!url.startsWith('https://')) throw new Error(tx('Unsichere Adresse.'));
  const r = await fetch(url, { signal }); if (!r.ok) throw new Error(tx`Download fehlgeschlagen (${r.status}).`);
  const ges = Number(r.headers.get('content-length')) || 0, h = crypto.createHash('sha256'); let n = 0, t = 0;
  await pipeline(Readable.fromWeb(r.body), async function* (q) { for await (const b of q) { h.update(b); n += b.length; if (ges && Date.now() - t > 400) { t = Date.now(); setze({ text, prozent: 100 * n / ges }); } yield b; } }, fs.createWriteStream(ziel), { signal });
  if (h.digest('hex') !== sha256) { fs.rmSync(ziel, { force: true }); throw new Error(tx('Die geladene Datei ist beschädigt oder verändert. Versuch es noch einmal.')); }
}
async function controlHolen(o, signal) {
  if (fs.existsSync(path.join(o.control, 'strata.py'))) return;
  const zip = path.join(TMP, 'strata-control.zip'), neu = o.control + '.neu';
  setze({ text: tx('Strata wird geladen'), prozent: 0 }); await laden(CONTROL.url, zip, CONTROL.sha256, signal, tx('Strata wird geladen'));
  setze({ text: tx('Strata wird entpackt'), prozent: null }); fs.rmSync(neu, { recursive: true, force: true }); fs.mkdirSync(neu, { recursive: true });
  const ok = await new Promise(res => { const p = spawn(path.join(SYS32, 'tar.exe'), ['-xf', zip, '-C', neu], { windowsHide: true, stdio: 'ignore' }); p.on('error', () => res(false)); p.on('close', c => res(c === 0)); });
  fs.rmSync(zip, { force: true }); if (!ok || !fs.existsSync(path.join(neu, 'strata.py'))) throw new Error(tx('Strata ließ sich nicht entpacken.'));
  fs.renameSync(neu, o.control);
}
export async function einrichten({ ordner, modell, marke, ctx, karte }) {
  if (EIGEN) throw new Error(tx('Hier ist schon alles eingerichtet.'));
  if (kind || abbruch) throw new Error(tx('Es läuft schon eine Einrichtung.'));
  const m = MODELLE.find(x => x.id === modell); if (!m) throw new Error(tx('Unbekanntes Modell.'));
  ordner = path.resolve(String(ordner)); fs.mkdirSync(ordner, { recursive: true });
  const schon = einst.strata?.ordner === ordner && einst.strata.modell === modell;
  const g = await frei(ordner); if (!schon && g < m.platz) throw new Error(tx`Auf diesem Laufwerk sind ${Math.round(g)} GB frei, nötig sind rund ${m.platz} GB. Wähle einen anderen Ordner.`);
  einst.strata = { ordner, modell, marke: marke === 'amd' ? 'amd' : 'nvidia', karte: karte || null, fertig: schon && !!einst.strata.fertig }; einst.ctx = ctx || einst.ctx; einstSpeichern();
  return starten({ einrichten: true });
}

// ---------- Starten und Stoppen ----------
const gesund = async () => { try { const r = await fetch(QWEN + '/health', { signal: AbortSignal.timeout(2000) }); return r.ok ? await r.json() : null; } catch { return null; } };
// Die Engine merkt sich, welche Experten dieser Nutzer wirklich braucht, und beginnt beim naechsten Laden mit ihnen auf der Karte (Strata:
// expert_profile_save, ab Werk aus). Gemessen am 22.12.2026 im Wechsel, je zwei Starts: kein
// Unterschied (102 mit, 103 tok/s ohne), weil die Engine sich ohnehin waehrend der Arbeit anpasst. Darum aus. Die Datei enthaelt nur eine Rangliste und bleibt auf dem PC.
const gelernt = o => path.join(o.lokal, 'Strata', `experten-gelernt-${o.modell.toLowerCase()}.bin`);
function lernenSetzen(o) {
  const f = installDatei(o), j = fs.existsSync(f) && lesenJson(f, null); if (!j) return;
  const soll = erweitert().lernen ? gelernt(o) : undefined; if (j.expert_profile_save === soll) return;
  if (soll) Object.assign(j, { expert_profile_save: soll, expert_profile_save_every: 5 }); else { delete j.expert_profile_save; delete j.expert_profile_save_every; }
  schreibenJson(f, j);
}
export function gelerntesLoeschen() { const o = ort(); if (o) fs.rmSync(gelernt(o), { force: true }); }
const BILD_PAUSE = 180;                                       // Sekunden ohne Bild, dann gibt der Bildleser seinen RAM frei
function bildAufloesung(o) {                                  // Strata-Standard 300 Bild-Tokens ist zu grob fuer Text in Bildschirmfotos
  const e = erweitert(), f = installDatei(o), j = fs.existsSync(f) && lesenJson(f, null), gpu = e.bild === 'gpu';
  if (!j?.vision || e.bild === 'off') return false;
  // Der Bildleser auf der CPU belegt 1 GB RAM. Mit "elastic" startet Strata ihn beim ersten Bild und beendet ihn nach einer Pause; der Platz
  // geht so lange an das Modell (gemessen 22.12.2026: 256K 57 -> 74 tok/s ohne staendigen Bildleser). Fehlt der Abschnitt (erste Einrichtung,
  // oder Bilder waren aus), legt nur Strata ihn an, mit 300 Bild-Tokens und staendigem Bildleser. Ein eigener halber Abschnitt bricht den Start ab
  // (KeyError 'exe'). starten() traegt unsere Werte darum nach dem Start ein und laedt dieses eine Mal neu.
  const v = j.vision, soll = { max_tokens: e.bildTokens, gpu, elastic: !gpu && e.bildBedarf, elastic_idle_s: BILD_PAUSE };
  if (Object.keys(soll).some(k => v[k] !== soll[k])) { Object.assign(v, soll); schreibenJson(f, j); return true; }
  return false;
}

// ---------- Adapter ----------
// Von uns trainierte Attention-Teile fuer Arnold Fast (23.12.2026). Strata liest sie aus einer eigenen Datei, die 13 GB grosse Modelldatei bleibt unveraendert.
// Strata merkt sich den Pfad an drei Stellen (args, args_written, user_args) in der Install-Datei UND in einer Datei je Kontextgroesse. Darum hier immer alle setzen,
// sonst laesst sich der Adapter nicht mehr abschalten (gemessen: "aus" lud weiter den Adapter).
const DICHT = '--native-dense-gguf', ADAPTER_FUER = 'GSQ-RCO-IQ2_S';
export const adapterDatei = o => path.join(o.daten, 'models', 'qwen4-35b-a3b', 'arnold-adapter.gguf');
export function mitAdapter(d, datei) {
  const ohne = l => { const r = []; for (let i = 0; i < (l || []).length; i++) { if (l[i] === DICHT) { i++; continue; } r.push(l[i]); } return r; };
  const n = d?.args?.indexOf('--native') ?? -1; if (n < 0) return d; const modell = d.args[n + 1], neu = { ...d };
  for (const k of ['args', 'args_written']) if (d[k]) { const l = ohne(d[k]), j = l.indexOf('--native') + 2; neu[k] = [...l.slice(0, j), DICHT, modell, ...l.slice(j)]; }
  const u = [...ohne(d.user_args), ...(datei ? [DICHT, datei] : [])]; if (u.length) neu.user_args = u; else delete neu.user_args; return neu;
}
export function adapterSetzen(o) {
  const datei = o.modell === ADAPTER_FUER && einst.adapter !== false && fs.existsSync(adapterDatei(o)) ? adapterDatei(o) : null, dir = path.join(o.lokal, 'Strata', 'launch'); let l = [installDatei(o)];
  try { l.push(...fs.readdirSync(dir).filter(f => f.endsWith('.json') && !/\.(choices|tune)\.json$/.test(f)).map(f => path.join(dir, f))); } catch {}
  for (const f of l) { const j = fs.existsSync(f) && lesenJson(f, null); if (!j?.args?.includes(DICHT)) continue; const n = mitAdapter(j, datei); if (JSON.stringify(n) !== JSON.stringify(j)) schreibenJson(f, n); }
  return !!datei;
}

// ---------- Erweiterte Einstellungen (fuer Leute, die wissen, was sie tun) ----------
// kerne: 0 = Strata entscheidet (ein Arbeiter je echtem Kern, nie der zweite Thread). Auf dem Core Ultra 7 255H nimmt es 10; gemessen am
// 22.12.2026 waren 7 schneller, weil am Ende jeder Schicht alle auf den langsamsten Kern warten.
// Gemessen auf diesem PC: VRAM-Reserve 256 statt Strata-Standard 640 brachte +45 % Tempo; DFlash2 als Drafter. Anderswo bleibt Stratas Wahl.
export const KONTEXTE = ['32k', '64k', '128k', '256k', '512k', '1024k'];
// Frei waehlbar in 1K-Schritten von 8K bis 1024K, so weit reicht das Modell. Der Gespraechsspeicher liegt im RAM: rund 2,6 GB bei 256K, 5,2 bei 512K,
// 10,3 bei 1 Mio. Gemessen am 23.12.2026 mit 24 GB RAM und 8 GB VRAM: 512K laedt, 1 Mio nicht. Passt es nicht, nimmt starten() die naechste Stufe darunter
export const kontextOk = v => typeof v === 'string' && /^\d{1,4}k$/.test(v) && +v.slice(0, -1) >= 8 && +v.slice(0, -1) <= 1024;
// Der Kontext waechst mit: Gewaehlt sind z.B. 256K, geladen wird mit 128K. Der Gespraechsspeicher fuer 256K kostet 1,3 GB RAM mehr, die dann
// dem Modell fehlen. Wird ein Gespraech zu lang, startet die App Qwen einmal mit dem vollen Kontext neu (agent.mjs, kontextWachsen).
export const KLEIN = '128k';
const kZahl = v => parseInt(v, 10) || 0;
export const kText = v => kZahl(v) >= 1024 ? tx('1 Mio') : kZahl(v) + 'K';
export const waechstAn = () => einst.kontextWaechst ?? os.totalmem() < 40 * 2 ** 30;
// Gewachsen wird in Stufen, damit ein Gespraech mit 150K Tokens nicht gleich den Speicher fuer 1 Mio belegt.
// deckel: So viel ging wirklich. Klappte eine Stufe nicht, bleibt es bis zum naechsten Laden durch den Nutzer dabei
let deckel = null; export const wachsenSperren = v => { deckel = v === true ? KLEIN : v || null; };
const zielK = () => lokalesModell() === 'inkling' ? INKLING.kontext : Math.min(kontextOk(einst.ctx) ? kZahl(einst.ctx) : 128, deckel ? kZahl(deckel) : Infinity);
export const waechst = () => waechstAn() && zielK() > kZahl(KLEIN);
export const vollKontext = () => zielK() * 1024;
export const WACHSEN_AB = 0.8;                                // so voll darf der kleine Kontext werden (Rest: Denken und Antwort)
const STUFEN = [128, 256, 512];
// ueber: groesser als dieser geladene Kontext muss es werden (z.B. '128k'), sonst zaehlt nur der Bedarf
export const startKontext = (bedarf = 0, ueber = null) => { const z = zielK(); if (!waechst()) return z + 'k'; return (STUFEN.find(s => s < z && s > kZahl(ueber) && bedarf < s * 1024 * WACHSEN_AB) || z) + 'k'; };
export const kleinereStufe = ctx => { const k = kZahl(ctx); return k > 512 ? '512k' : k > 256 ? '256k' : k > 128 ? '128k' : null; };
let geladen = null;                                           // Kontext des laufenden Servers, z.B. '128k'
export const kontextGeladen = tokens => { if (tokens) geladen = Math.round(tokens / 1024) + 'k'; };
export const geladenerKontext = () => geladen;
export const ERWEITERT = { kv: ['standard', 'int8', 'q4_0', 'k8v4', 'fp16'], bild: ['cpu', 'gpu', 'off'], drafting: ['standard', 'auto', 'mtp', 'dflash2', 'off'] };
export const standardErweitert = () => ({ kv: 'standard', bild: 'cpu', bildBedarf: true, lernen: false, bildTokens: 1024, drafting: EIGEN ? 'dflash2' : 'standard', vramReserve: EIGEN ? 256 : 0, kerne: EIGEN ? 7 : 0, zusatz: '' });
export const erweitert = () => ({ ...standardErweitert(), ...(einst.erweitert || {}) });
// Diese Schalter setzt die App selbst; sie aus dem Zusatzfeld zu aendern, wuerde Adresse, Zugang oder Datenordner verbiegen
const FEST = /^--(port|access|listen|api-key|api-key-env|new-key|no-api-key|show-key|data-dir|move-data|model|model-path|family|context|stop|status|restart|open|feed|output|save-preset|delete-preset|preset|plan|engine-path|pack-path)(=|$)/;
export function zusatzTeile(text) {
  const teile = [...String(text || '').matchAll(/"([^"]*)"|(\S+)/g)].map(m => m[1] ?? m[2]);
  for (const x of teile) {
    if (/[;&|<>`$\r\n]/.test(x)) throw new Error(tx`Nicht erlaubtes Zeichen in: ${x}`);
    if (FEST.test(x)) throw new Error(tx`${x.split('=')[0]} setzt die App selbst.`);
  }
  if (teile.length > 40) throw new Error(tx('Zu viele Zusatzangaben.'));
  return teile;
}
// w: Teilmenge von erweitert(); wirft bei ungueltigen Werten
export function erweitertPruefen(w) {
  const n = {}, e = erweitert();
  for (const k of ['kv', 'bild', 'drafting']) if (w[k] !== undefined) { if (!ERWEITERT[k].includes(w[k])) throw new Error(tx`Unbekannter Wert: ${w[k]}`); n[k] = w[k]; }
  if (w.bildBedarf !== undefined) n.bildBedarf = !!w.bildBedarf;
  if (w.lernen !== undefined) n.lernen = !!w.lernen;
  if (w.bildTokens !== undefined) { const v = Math.round(Number(w.bildTokens)); if (!(v >= 256 && v <= 4096)) throw new Error(tx('Bild-Tokens: 256 bis 4096.')); n.bildTokens = v; }
  if (w.vramReserve !== undefined) { const v = Math.round(Number(w.vramReserve)); if (!(v === 0 || (v >= 64 && v <= 4096))) throw new Error(tx('VRAM-Reserve: 0 (Strata entscheidet) oder 64 bis 4096 MiB.')); n.vramReserve = v; }
  if (w.kerne !== undefined) { const v = Math.round(Number(w.kerne)); if (!(v >= 0 && v <= 64)) throw new Error(tx('CPU-Kerne: 0 (Strata entscheidet) bis 64.')); n.kerne = v; }
  if (w.zusatz !== undefined) { zusatzTeile(w.zusatz); n.zusatz = String(w.zusatz).trim().slice(0, 1000); }
  return { ...e, ...n };
}
export function engineInfo() {
  const o = ort(); if (!o) return null;
  let version = ''; try { version = fs.readFileSync(path.join(o.control, 'VERSION'), 'utf8').trim(); } catch {}
  return { version: version || CONTROL.version, ordner: o.control, daten: o.daten, modell: o.modell, eigen: o.eigen };
}
// ---------- Welche Grafikkarte ----------
// Strata merkt sich bei AMD die Nummer, die Windows der Karte gibt. Die Engine zaehlt anders: Steckt im Prozessor noch eine Grafikeinheit
// (Ryzen 7000/9000), ist die ihre Nummer 0, und der Start bricht ab. Darum fragen wir das Werkzeug der Engine selbst.
const INTERN = /^gfx(90c|103[567]|1103|115[0-2])$/, gleich = x => String(x || '').toLowerCase().replace(/\((r|tm)\)|amd|radeon|\s+/g, '');
export function hipNummer(text, name) {
  const l = []; for (const z of String(text).split(/\r?\n/).map(x => x.trim())) {
    const g = /^device\s+(\d+):\s*(.*)$/.exec(z); if (g) { l.push({ nr: Number(g[1]), name: g[2], arch: '', gb: 0, intern: false, geht: true }); continue; }
    const k = l.at(-1); if (!k) continue; const a = /^arch\s+(gfx[0-9a-f]+)\s*,\s*([\d.]+)\s*GiB(.*)$/.exec(z);
    if (a && !k.arch) { k.arch = a[1]; k.gb = Number(a[2]); k.intern = /integrated/.test(a[3]) || INTERN.test(a[1]); } else if (z.startsWith('cannot run:')) k.geht = false;
  }
  const da = l.filter(k => k.geht), gut = da.filter(k => !k.intern), reihe = (gut.length ? gut : da).sort((a, b) => b.gb - a.gb || a.nr - b.nr);
  return (reihe.find(k => name && gleich(k.name) === gleich(name)) || reihe[0])?.nr ?? null;
}
const installDatei = o => path.join(o.lokal, 'Strata', 'install', o.inkling ? 'strata-inkling-2-mini-custom-inkling-iq2-s.json' : `strata-${FAMILIE}-${o.modell.toLowerCase()}.json`);
async function hipFragen(o) {
  const w = engineOrdner(o.ordner); if (!fs.existsSync(w)) return null;
  const l = (await fs.promises.readdir(w, { recursive: true }).catch(() => [])).filter(f => /hip[^\\/]*[\\/]strata-device\.exe$/i.test(f)).map(f => path.join(w, f)).sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs);
  const env = { ...process.env }; delete env.HIP_VISIBLE_DEVICES; delete env.ROCR_VISIBLE_DEVICES;
  return l[0] ? hipNummer(await ruf(l[0], ['--list-devices'], { cwd: path.dirname(l[0]), env, timeout: 60000 }), einst.strata?.karte) : null;
}
// "env" in Stratas Konfiguration hat Vorrang vor der gemerkten Nummer. Gibt true zurueck, wenn sich etwas geaendert hat
function hipSetzen(o, nr) {
  const f = installDatei(o), j = nr !== null && fs.existsSync(f) && lesenJson(f, null); if (!j || j.env?.HIP_VISIBLE_DEVICES === String(nr)) return false;
  j.env = { ...j.env, HIP_VISIBLE_DEVICES: String(nr) }; schreibenJson(f, j); return true;
}
function engineProtokoll(o) {                                  // nur das Protokoll dieses Starts
  const d = path.join(o.lokal, 'Strata', 'launch'); if (!fs.existsSync(d)) return '';
  const l = fs.readdirSync(d).filter(f => f.endsWith('.engine.log')).map(f => path.join(d, f)).filter(f => fs.statSync(f).mtimeMs >= seit - 2000).sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs);
  return l[0] ? fs.readFileSync(l[0], 'utf8').split('engine started:').slice(1).pop() || '' : '';
}
// Die letzten Zeilen, wenn der Engine beim Laden der Speicher ausgeht
export const speicherKnapp = log => /host buffers or events for a chunk|out of memory|bad_alloc|cannot allocate|not enough (RAM|memory) (for|to) (?!the expert arena)/i.test(String(log).trim().split(/\r?\n/).slice(-6).join('\n'));
export const falscheKarte = log => /GPU \d+ \([^)]*(?:\([^)]*\)[^)]*)*\) is not an architecture this Strata engine was compiled for/.test(log);
async function naechsteKarte(o, versuch) {
  if (!falscheKarte(engineProtokoll(o))) return false;
  if (hipSetzen(o, await hipFragen(o))) return true;
  return versuch < 4 && hipSetzen(o, Number(lesenJson(installDatei(o), {}).env?.HIP_VISIBLE_DEVICES ?? 0) + 1);
}
// Mehrere NVIDIA-Karten: Nummer wie nvidia-smi, das versteht Strata direkt
async function cudaNummer(name) {
  const l = (await ruf('nvidia-smi', ['--query-gpu=index,name', '--format=csv,noheader'])).split(/\r?\n/).map(z => /^(\d+),\s*(.+)$/.exec(z.trim())).filter(Boolean);
  return l.length > 1 && name ? l.find(m => gleich(m[2]) === gleich(name))?.[1] ?? null : null;
}
// Der Grafikspeicher braucht unter Windows auch Platz in der Auslagerungsdatei. Waechst sie erst bei Bedarf, scheitern AMD-Karten daran (Strata #60)
export const auslagerungKlein = text => !(String(text).match(/\.sys\s+(\d+)\s+\d+/gi) || []).some(z => Number(/\s(\d+)\s/.exec(z)[1]) >= 32000);
async function speicherHinweis(o) {
  if (o.marke !== 'amd' || !engineProtokoll(o)) return '';
  const t = await ruf(path.join(SYS32, 'reg.exe'), ['query', 'HKLM\\SYSTEM\\CurrentControlSet\\Control\\Session Manager\\Memory Management', '/v', 'PagingFiles']);
  return auslagerungKlein(t) ? (/[.!?]\s*$/.test(lage.fehlerZeile || '') ? ' ' : '. ') + tx('Bei AMD-Karten hilft oft eine größere Auslagerungsdatei: Drück Windows + R, gib SystemPropertiesPerformance ein, dann Erweitert, Ändern. Schalte „Automatisch verwalten“ aus, trag bei „Benutzerdefinierte Größe“ zweimal 65536 ein, klick auf Festlegen und starte Windows neu.') : '';
}
// Mit Klick-Modell laesst Qwen Grafikspeicher dafuer frei
const reserve = e => klick.an() ? Math.max(e.vramReserve || 0, klick.RESERVE) : e.vramReserve;
// Bitdefender hielt start_qwen4.ps1 schon einmal fuer schaedlich. Dann laeuft das Aufraeumen nicht, und Qwen bekommt weniger RAM
export const aufraeumStand = (code, err) => /ScriptContainedMaliciousContent|malicious|sch(ä|ae|.)dliche[nr]? Inhalt|0x800700E1/i.test(err) ? 'blockiert' : code ? 'fehler' : 'ok';
export async function starten({ tief = false, einrichten: neu = false, zusatz = [], ctx = null, aufraeumen = true, werte = {} } = {}) {
  if (kind || abbruch || ['raeumt', 'startet', 'laedt'].includes(lage.art)) return;
  const o = ort(); if (!o) throw new Error(tx('Das Modell ist noch nicht eingerichtet.'));
  const da = await gesund(); if (da) { setze({ art: 'an', text: '' }); return; }
  ctx = kontextOk(ctx) && !o.inkling ? ctx : startKontext(); const ctx0 = ctx, feld = n => o.inkling ? n + 'Inkling' : n, stelle = c => (o.inkling ? 'inkling-' : '') + c;      // beide Modelle merken sich ihren Start getrennt
  abbruch = new AbortController(); protokoll.length = 0; lage.fehlerZeile = null; lage.zuGross = null; seit = Date.now();
  setze({ art: neu ? 'laedt' : 'startet', text: neu ? tx('Wird vorbereitet') : tx('Wird gestartet'), prozent: null, resident: null, tps: null, gestartet: true, marke: o.marke, seit, dauer: einst[feld('startDauer')] || (o.inkling ? 50000 : 35000) });
  try {
    if (!o.eigen) await controlHolen(o, abbruch.signal);
    if (o.eigen && aufraeumen && !process.env.QWEN_OHNE_AUFRAEUMEN) {
      // Gehoert nur zu diesem PC: Hintergrundprogramme beenden und RAM trimmen, wie beim Start ueber start_qwen4.cmd
      setze({ art: 'raeumt', text: tief ? tx('RAM wird aufgeräumt. Bestätige die Windows-Abfrage mit „Ja“.') : tx('RAM wird aufgeräumt') });
      // Ohne Windows-Abfrage laeuft es neben den ersten Sekunden des Starts her: Strata misst den freien RAM erst danach. Vorher wartete der Start 5 bis 8 s darauf (29.12.2026)
      const sauber = new Promise(res => { const p = spawn('powershell.exe', ['-NoProfile', '-File', path.join(SYSTEM, 'start_qwen4.ps1'), '-NurAufraeumen', '-OhneWarten', ...(tief ? [] : ['-NoTiefTrim'])], { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] }); let err = ''; p.stdout.on('data', d => zeile(String(d).trim())); p.stderr.on('data', d => { err = (err + d).slice(-6000); });
        const fertig = c => { lage.aufraeumen = aufraeumStand(c, err); if (lage.aufraeumen !== 'ok') zeile(tx('RAM-Aufräumen fehlgeschlagen: ') + (err.trim().split(/\r?\n/)[0] || c)); res(); }; p.on('error', e => { err = e.message; fertig(1); }); p.on('close', fertig); });
      if (tief) await sauber; else await Promise.race([sauber, new Promise(r => setTimeout(r, 1500))]);
    }
    abbruch.signal.throwIfAborted(); if (o.inkling) lage.adapter = false; else { bildAufloesung(o); lernenSetzen(o); lage.adapter = adapterSetzen(o); }
    seit = Date.now(); setze({ art: neu ? 'laedt' : 'startet', text: tx('Das Modell wird in den Speicher geladen'), prozent: null, seit });      // erst ab hier laeuft der Balken, nicht waehrend der Windows-Abfrage
    await engineUmziehen(o);
    if (o.marke === 'amd') hipSetzen(o, await hipFragen(o));
    const gpu = o.marke === 'nvidia' ? await cudaNummer(einst.strata?.karte) : null;
    const e = { ...erweitert(), ...werte };                      // werte: Versuch von „Für diesen PC optimieren“, nicht gespeichert
    const inkArgs = () => ['launch', '--family', 'inkling-2-mini', '--model-path', o.datei, '--custom-label', INKLING.label, '--data-dir', o.daten, '--context', ctx, '--parallel', '1', '--vision', e.bild === 'off' ? 'off' : 'cpu', '--drafting', 'off',
      '--set', `vram-experts-gb=${(INKLING.karte - (klick.an() ? klick.RESERVE / 1024 : 0)).toFixed(2)}`, '--set', `chunk=${INKLING.haeppchen}`, '--set', `conversation-cache-gb=${INKLING.platte}`, '--tune', 'skip', '--access', 'local', '--port', PORT, '--no-tui', '--yes', ...zusatz];
    const args = () => o.inkling ? inkArgs() : ['launch', '--family', FAMILIE, '--model', o.modell, '--data-dir', o.daten, '--context', ctx, '--parallel', '1', '--vision', e.bild, '--tune', 'skip', '--access', 'local', '--port', PORT, '--no-tui', '--yes',
      ...(o.marke ? ['--backend', o.marke] : []), ...(gpu !== null ? ['--gpu', gpu] : []), ...(e.drafting !== 'standard' ? ['--drafting', e.drafting] : []), ...(e.kv !== 'standard' ? ['--kv', e.kv] : []),
      ...(reserve(e) ? ['--set', `vram-reserve-mib=${reserve(e)}`] : []), ...(e.kerne ? ['--set', `pool-workers=${e.kerne}`] : []), ...zusatzTeile(e.zusatz), ...zusatz];
    const wach = o.marke !== 'amd' && process.platform === 'win32' ? spawn(path.join(SYS32, 'nvidia-smi.exe'), ['--query-gpu=index', '--format=csv,noheader', '-lms', '500'], { windowsHide: true, stdio: 'ignore' }).on('error', () => {}) : null;      // haelt die Karte wach, sonst schlaeft sie zwischen Stratas Fragen immer wieder ein
    wecker = wach; let mehr = 0; const satz = [o.modell, e.drafting, e.bild].join('/'), fest = !neu && einst[feld('engineLief')] === satz;
    const kurzweg = !zusatz.length && !Object.keys(werte).length && !(einst.schnellFehler?.zahl > 1 && einst.schnellFehler.engine === engineTeile(engineWurzel(o)).version), karten = await kartenKennung(), teile = () => { const t = engineTeile(engineWurzel(o)); return { args: args(), lokal: o.lokal, roaming: o.roaming, control: o.control, installDatei: installDatei(o), engine: [t.version, t.ordner], dateien: modellDateien().map(x => x.p), ram: os.totalmem(), karten }; };
    const merk = einst.schnellstart?.[stelle(ctx)], istGleich = () => { try { return schnell.erlaubt(merk, schnell.finger(merk.profil, teile())); } catch { return false; } };
    const einmal = (befehl = null) => new Promise((res, rej) => {
      kind = strata(o, befehl || args(), fest, freihalten(ctx, mehr)); let rest = '';
      const lies = d => { rest += d; const l = rest.split(/\r?\n|\r/); rest = l.pop(); if (rest.length > 4000) rest = ''; l.filter(x => x.trim()).forEach(deuten); };
      kind.stdout.setEncoding('utf8').on('data', lies); kind.stderr.setEncoding('utf8').on('data', lies);
      kind.on('error', rej); kind.on('close', code => { kind = null; if (rest.trim()) deuten(rest); code === 0 ? res() : rej(new Error(lage.fehlerZeile || tx('Strata ist nicht gestartet.'))); });
    });
    // Schnellstart: Hat sich nichts geaendert, fuehrt Stratas Dienst das gemerkte Profil direkt aus. Liegt ein Rest vom letzten Mal da (PC bei geladenem Modell ausgeschaltet, Absturz), raeumt Strata ihn vorher selbst auf. Klappt das nicht, laeuft der ausfuehrliche Weg
    let schonDa = false; if (kurzweg && fest && istGleich() && await resteWeg(o, merk.profil)) {
      setze({ dauer: merk.dauer }); try { schonDa = await dienst(o, merk.profil, freihalten(ctx)); } catch (e) { if (abbruch.signal.aborted) throw e; }
      if (!schonDa) { zeile(tx('Der Schnellstart ging nicht, jetzt der ausführliche Start')); delete einst.schnellstart[stelle(ctx)]; const ev = engineTeile(engineWurzel(o)).version; einst.schnellFehler = { zahl: (einst.schnellFehler?.engine === ev ? einst.schnellFehler.zahl : 0) + 1, engine: ev }; await anhalten(o); /* zweimal gescheitert: mit dieser Engine nicht mehr versuchen */ lage.fehlerZeile = null; seit = Date.now(); setze({ dauer: einst[feld('startDauer')] || (o.inkling ? 50000 : 35000), seit }); }
    }
    for (let versuch = 1; !schonDa; versuch++) {
      try { await einmal(); break; } catch (e) {
        if (abbruch.signal.aborted) throw e;
        if (!mehr && !neu && speicherKnapp(engineProtokoll(o)) && os.totalmem() < 40 * 2 ** 30) { mehr = 2; lage.fehlerZeile = null; seit = Date.now(); setze({ text: tx('Der RAM war zu knapp, zweiter Versuch mit mehr Reserve'), prozent: null }); continue; }
        // Mehr als 256K gewaehlt und der Speicher reicht nicht: eine Stufe kleiner, statt mit einem Fehler aufzugeben
        if (kZahl(ctx) > 256 && /smaller --max-context|no VRAM is left|not enough (RAM|memory)|out of memory|bad_alloc|cannot allocate/i.test(e.message + '\n' + protokoll.slice(-30).join('\n'))) { const war = ctx; ctx = kleinereStufe(ctx); deckel = ctx; lage.zuGross = { gewollt: war, statt: ctx }; mehr = 0; lage.fehlerZeile = null; seit = Date.now(); setze({ text: tx`${kText(war)} Kontext passen nicht in den Speicher, jetzt mit ${kText(ctx)}`, prozent: null }); continue; }
        if (o.marke === 'amd' && await naechsteKarte(o, versuch)) { lage.fehlerZeile = null; seit = Date.now(); setze({ text: tx('Die andere Grafikkarte wird versucht'), prozent: null }); continue; }
        e.message += await speicherHinweis(o); throw e;
      }
    }
    if (!(await warten(60000))) throw new Error(lage.fehlerZeile || tx('Der Server antwortet nicht.'));
    if (!o.inkling && bildAufloesung(o)) {
      setze({ text: tx('Die Bilderkennung wird eingestellt, dafür lädt das Modell noch einmal'), prozent: null });
      await anhalten(o); abbruch.signal.throwIfAborted(); await einmal();
      if (!(await warten(60000))) throw new Error(lage.fehlerZeile || tx('Der Server antwortet nicht.'));
    }
    kontextGeladen((await gesund())?.max_context);
    if (einst[feld('engineLief')] !== satz) { einst[feld('engineLief')] = satz; einstSpeichern(); }
    if (!o.eigen) { einst.strata.fertig = true; einstSpeichern(); }
    // Diesen Start merken: naechstes Mal genuegt der kurze Weg
    if (kurzweg && ctx === ctx0) try { const profil = schonDa ? merk.profil : schnell.profilSuchen(o.lokal, o.roaming, seit); if (profil) { (einst.schnellstart ||= {})[stelle(ctx)] = { profil, finger: schnell.finger(profil, teile()), zeit: schonDa ? merk.zeit : Date.now(), dauer: Date.now() - seit }; if (schonDa) delete einst.schnellFehler; else einst[feld('startDauer')] = Date.now() - seit; einstSpeichern(); } } catch (e) { console.error('schnellstart: ' + e.message); }
    setze({ art: 'an', text: '', prozent: null }); logLesen(true); brueckeStarten(o);
  } catch (e) {
    const gestoppt = abbruch?.signal.aborted; setze({ art: gestoppt ? 'aus' : 'fehler', text: gestoppt ? '' : e.message, prozent: null });
    if (!gestoppt) throw e;
  } finally { abbruch = null; wecker?.kill(); wecker = null; }
}
// Stratas Dienst ohne den Vorpruefer: dieselbe Zeile, die Strata am Ende von "launch" selbst startet. true = Modell antwortet
async function dienst(o, profil, frei) {
  const e = umgebung(o, true, frei), log = path.join(o.lokal, 'Strata', 'runtime', profil + '.server.log'); let aus; try { if (fs.statSync(log).size > 1e7) fs.renameSync(log, log + '.1'); } catch {} aus = fs.openSync(log, 'a');
  const p = spawn(path.join(o.control, 'python', 'python.exe'), ['-m', 'strata_control.runtime', '--host', profil, '--shutdown-timeout', '30', '--startup-wait', '600'], { cwd: o.control, env: e, detached: true, windowsHide: true, stdio: ['ignore', aus, aus] }); fs.closeSync(aus); let tot = false; p.on('error', () => { tot = true; }); p.on('exit', () => { tot = true; }); kind = p;
  try { const ende = Date.now() + 240000; while (!tot && Date.now() < ende) { abbruch.signal.throwIfAborted(); const g = await gesund(); if (g?.loaded !== false && g) return true; await new Promise(r => setTimeout(r, 250)); } return false; } finally { kind = null; p.unref(); }
}
// Strata vermerkt jeden laufenden Dienst in runtime\<Profil>.json. Bleibt der Vermerk liegen, prueft Strata Prozessnummer, Startzeit und Sperre: Lebt der Dienst noch, bleibt alles, sonst raeumt es auf
async function resteWeg(o, profil) {
  const f = path.join(o.lokal, 'Strata', 'runtime', profil + '.json'); if (!fs.existsSync(f)) return true;
  await new Promise(res => { const p = spawn(path.join(o.control, 'python', 'python.exe'), ['-c', 'import sys; from strata_control import runtime; print(runtime.recover_lost(sys.argv[1]))', profil], { cwd: o.control, env: umgebung(o, true, 0), windowsHide: true, stdio: 'ignore' }), t = setTimeout(() => p.kill(), 25000); p.on('error', () => { clearTimeout(t); res(); }); p.on('close', () => { clearTimeout(t); res(); }); });
  return !fs.existsSync(f);
}
// Welche Grafikkarten sind da? Electron weiss es sofort. Eine neue Karte braucht den ausfuehrlichen Start
let wecker = null; async function kartenKennung() { try { const { app } = await import('electron'), i = await Promise.race([app.getGPUInfo('basic'), new Promise(r => setTimeout(() => r(null), 1500))]); return (i?.gpuDevice || []).map(g => g.vendorId + ':' + g.deviceId).sort().join(','); } catch { return ''; } }
async function warten(ms) { const e = Date.now() + ms; do { if (await gesund()) return true; await new Promise(r => setTimeout(r, 1000)); } while (Date.now() < e); return false; }
function baumBeenden(pid) { return ruf(path.join(SYS32, 'taskkill.exe'), ['/PID', String(pid), '/T', '/F']); }
const anhalten = o => new Promise(res => { const p = strata(o, ['launch', '--stop']), t = setTimeout(() => p.kill(), 60000); p.stdout.on('data', d => zeile(String(d).trim())); p.on('error', res); p.on('close', () => { clearTimeout(t); res(); }); });
// Was die Engine beim letzten Start meldete: Zahl der CPU-Arbeiter, und ob das ganze Modell auf der Karte liegt
export function startLesen(text) {
  const l = r => Number([...text.matchAll(r)].at(-1)?.[1] || 0), slots = l(/expert cache (\d+) slots/g), alle = l(/(\d+) ranked pairs/g);
  return { arbeiter: l(/strata generate: (\d+) expert-pool workers/g), ganzAufKarte: alle > 0 && slots >= alle };
}
// ---------- Fuer die Reparatur ----------
export const serverPort = Number(PORT), serverGesund = () => gesund();
export function modellDateien() { const o = ort(); if (o?.inkling) { const d = path.dirname(o.datei); try { return fs.readdirSync(d).filter(f => /\.(gguf|strata|safetensors)$/i.test(f)).map(f => ({ p: path.join(d, f), g: fs.statSync(path.join(d, f)).size })); } catch { return []; } } const l = [], geh = (d, t = 0) => { let e; try { e = fs.readdirSync(d, { withFileTypes: true }); } catch { return; } for (const x of e) { const p = path.join(d, x.name); if (x.isDirectory() && t < 4) geh(p, t + 1); else if (/\.(gguf|strata)$/i.test(x.name)) l.push({ p, g: fs.statSync(p).size }); } }; if (o) geh(path.join(o.daten, 'models')); return l; }
export async function engineNeu() { const o = ort(); if (!o || o.eigen) throw new Error(tx('Auf diesem PC wird die Engine von Hand gepflegt.')); const t = engineTeile(); await stoppen().catch(() => {}); if (t.fehlt.length) fs.rmSync(t.ordner, { recursive: true, force: true }); if (!t.fehlt.length || !fs.existsSync(path.join(o.control, 'strata.py')) || !python()) fs.rmSync(o.control, { recursive: true, force: true }); delete einst.engineLief; einstSpeichern(); starten().catch(() => {}); return tx('Die Engine wird neu geladen, danach startet das Modell.'); }
export const startInfo = () => { const o = ort(); return startLesen(o ? engineProtokoll(o) : ''); };
export async function stoppen() {
  if (abbruch) { abbruch.abort(); if (kind) await baumBeenden(kind.pid); }
  bruecke?.kill(); bruecke = null;
  const o = ort(); if (!o || !fs.existsSync(path.join(o.control, 'strata.py'))) return;
  setze({ art: 'stoppt', text: tx('Wird beendet') });
  await anhalten(o);
  // Wurde er ueber start_qwen4.cmd mit der alten Engine gestartet, kennt der Aufruf oben ihn nicht
  if (o.eigen && await gesund()) await ruf('powershell.exe', ['-NoProfile', '-File', path.join(SYSTEM, 'stop_qwen4.ps1')], { timeout: 60000 });
  setze({ art: 'aus', text: '', resident: null, tps: null, gestartet: false });
}
// ---------- Zwischen den lokalen Modellen wechseln ----------
export const lokale = () => inklingDa() ? [{ id: 'qwen', ...modellName('GSQ-RCO-IQ2_S') }, { id: 'inkling', ...modellName(INKLING.id) }].map(m => ({ ...m, an: m.id === lokalesModell() })) : [];
// Gibt true zurueck, wenn gewechselt wurde. Das alte Modell verlaesst zuerst den Speicher, denn stoppen() fragt ort(), und das zeigt danach schon auf das neue
export async function lokalWaehlen(id) {
  if (!lokale().some(m => m.id === id)) throw new Error(tx('Unbekanntes Modell.')); if (id === lokalesModell()) return false;
  if (kind || abbruch || await gesund()) await stoppen();
  einst.lokalModell = id; geladen = null; deckel = null; logDatei = null; einstSpeichern(); return true;
}
// Laeuft schon ein Server (von Hand oder von einem frueheren Start), zaehlt, was er meldet
export function lokalErkennen(g) {
  const ist = !g?.family ? null : /inkling/i.test(g.family) ? 'inkling' : 'qwen'; if (!ist || ist === lokalesModell() || ist === 'inkling' && !inklingDa() || kind || abbruch || lage.art === 'stoppt') return false;
  einst.lokalModell = ist; geladen = null; logDatei = null; einstSpeichern(); return true;
}
function brueckeStarten(o) {                                  // WhatsApp gibt es nur auf diesem PC, und nur nach eigener Anmeldung
  const wa = path.join(SYSTEM, 'whatsapp'); if (!o.eigen || process.env.QWEN_OHNE_WA || !fs.existsSync(path.join(wa, 'bot.mjs')) || !fs.existsSync(path.join(wa, 'anmeldung', 'creds.json'))) return;
  fetch('http://127.0.0.1:8097/status', { signal: AbortSignal.timeout(1500) }).catch(() => {
    const log = fs.openSync(path.join(SYSTEM, 'logs', 'whatsapp.log'), 'a'); bruecke = spawn('node', ['bot.mjs'], { cwd: wa, windowsHide: true, stdio: ['ignore', log, log] }); bruecke.on('error', () => {}); fs.closeSync(log);
  });
}

// ---------- Messwerte aus Stratas Protokoll ----------
let logDatei = null, logPos = 0;
export function logLesen(vonVorn) {
  const o = ort(); if (!o) return;
  const f = o.inkling ? path.join(o.lokal, 'Strata', 'runtime', `launch-sq-10-${INKLING.kontext}k.server.log`) : path.join(o.lokal, 'Strata', 'launch', `${o.modell.toLowerCase()}-${geladen || startKontext()}.engine.log`);
  if (f !== logDatei || vonVorn) { logDatei = f; logPos = 0; }
  let gr; try { gr = fs.statSync(f).size; } catch { return; }
  if (gr === logPos) return; if (gr < logPos) logPos = 0;
  const von = Math.max(logPos, gr - 400000), b = Buffer.alloc(gr - von), h = fs.openSync(f, 'r'); fs.readSync(h, b, 0, b.length, von); fs.closeSync(h); logPos = gr;
  let t = b.toString('utf8'); if (o.inkling) { const s = [...t.matchAll(/done: (\d+) tokens in [\d.]+ s \(([\d.]+) tok\/s\)/g)].filter(m => m[1] > 20).at(-1); if (s) { lage.zuletzt = Date.now(); setze({ tps: Number(s[2]) }); } return; } const i = t.lastIndexOf('engine started'), neu = {}; if (i > 0) t = t.slice(i);      // nur der laufende Server zaehlt
  const r = [...t.matchAll(/resident RAM(?: mode)?: ([\d.]+) GiB of experts in RAM/g)].at(-1), s = [...t.matchAll(/(\d+) generated in (\d+) ms \(([\d.]+) tok\/s\)/g)].filter(m => m[1] > 20).at(-1);
  if (r) neu.resident = Number(r[1]); if (s) { neu.tps = Number(s[3]); lage.zuletzt = Date.now(); } if (r || s) setze(neu);
}
