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
import { SYSTEM, GEPACKT, QWEN, TMP, einst, einstSpeichern, lesenJson, schreibenJson } from './konfig.mjs';
import * as klick from './klickmodell.mjs';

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
  // Empfohlen: das groesste, das ganz auf die Karte passt, sonst eins der beiden kleinen, je nach RAM
  const e = vram >= 14.4 ? l.find(m => m.ganz && m.passt) : l.find(m => m.passt && (m.id === 'GSQ-RCO-IQ2_S' || (m.id === 'GSQ-RCO-Q3_K_XXS' && hw.ram > 30)));
  return l.map(m => ({ ...m, empfohlen: m === (e || null) }));
}

// ---------- Ordner ----------
const EIGEN = !GEPACKT && !process.env.QWEN_STRATA_TEST && fs.existsSync(path.join(SYSTEM, 'strata_neu', 'control', 'strata.py'));
export function ort() {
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

function umgebung(o) {
  const e = { ...process.env, LOCALAPPDATA: o.lokal, APPDATA: o.roaming, STRATA_HOME: o.home, PYTHONUTF8: '1', PYTHONNOUSERSITE: '1', STRATA_NO_PROMPT: '1' };
  for (const k of ['PYTHONHOME', 'PYTHONPATH', 'VIRTUAL_ENV', 'ELECTRON_RUN_AS_NODE']) delete e[k];
  // Ab Werk haelt Strata so viel RAM frei, dass bei 24 GB das halbe Modell staendig von der SSD kommt (gemessen 15-35 statt 70-110 tok/s)
  if (o.marke === 'amd') e.STRATA_COMPONENTS_DIR = engineOrdner(o.ordner);
  if (os.totalmem() < 28 * 2 ** 30) e.STRATA_RESIDENT_HEADROOM_GIB = '1';
  return e;
}
// Strata meldet den Download nur dann laufend, wenn es sich in einem Fenster glaubt (sonst in 10-%-Schritten)
const LIVE = "import os,sys,runpy\nf=sys.argv[1]\nsys.argv=sys.argv[1:]\nsys.path[0]=os.path.dirname(f)\nif 'launch' in sys.argv and '--stop' not in sys.argv: sys.stdout.isatty=lambda:True\n" + (GEPACKT ? '' : process.env.QWEN_PY_TEST || '') + "\nrunpy.run_path(f,run_name='__main__')";
function strata(o, args) {
  for (const d of [o.lokal, o.roaming, o.home, o.daten]) fs.mkdirSync(d, { recursive: true });
  return spawn(path.join(o.control, 'python', 'python.exe'), ['-c', LIVE, path.join(o.control, 'strata.py'), ...args], { cwd: o.control, env: umgebung(o), windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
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
function bildAufloesung(o) {                                  // Strata-Standard 300 Bild-Tokens ist zu grob fuer Text in Bildschirmfotos
  const e = erweitert(), f = installDatei(o), j = fs.existsSync(f) && lesenJson(f, null), gpu = e.bild === 'gpu';
  if (j?.vision && (j.vision.max_tokens !== e.bildTokens || !!j.vision.gpu !== gpu)) { j.vision.max_tokens = e.bildTokens; j.vision.gpu = gpu; schreibenJson(f, j); }
}

// ---------- Erweiterte Einstellungen (fuer Leute, die wissen, was sie tun) ----------
// Gemessen auf diesem PC: VRAM-Reserve 256 statt Strata-Standard 640 brachte +45 % Tempo; DFlash2 als Drafter. Anderswo bleibt Stratas Wahl.
export const KONTEXTE = ['32k', '64k', '128k', '256k'];
// Frei waehlbar in 1K-Schritten von 8K bis 256K (mehr ist mit Qwen4 ueber Strata nicht getestet und passt nicht in 24 GB RAM)
export const kontextOk = v => typeof v === 'string' && /^\d{1,3}k$/.test(v) && +v.slice(0, -1) >= 8 && +v.slice(0, -1) <= 256;
export const ERWEITERT = { kv: ['standard', 'int8', 'q4_0', 'k8v4', 'fp16'], bild: ['cpu', 'gpu', 'off'], drafting: ['standard', 'auto', 'mtp', 'dflash2', 'off'] };
export const standardErweitert = () => ({ kv: 'standard', bild: 'cpu', bildTokens: 1024, drafting: EIGEN ? 'dflash2' : 'standard', vramReserve: EIGEN ? 256 : 0, zusatz: '' });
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
  if (w.bildTokens !== undefined) { const v = Math.round(Number(w.bildTokens)); if (!(v >= 256 && v <= 4096)) throw new Error(tx('Bild-Tokens: 256 bis 4096.')); n.bildTokens = v; }
  if (w.vramReserve !== undefined) { const v = Math.round(Number(w.vramReserve)); if (!(v === 0 || (v >= 64 && v <= 4096))) throw new Error(tx('VRAM-Reserve: 0 (Strata entscheidet) oder 64 bis 4096 MiB.')); n.vramReserve = v; }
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
const installDatei = o => path.join(o.lokal, 'Strata', 'install', `strata-${FAMILIE}-${o.modell.toLowerCase()}.json`);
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
export async function starten({ tief = false, einrichten: neu = false, zusatz = [] } = {}) {
  if (kind || abbruch || ['raeumt', 'startet', 'laedt'].includes(lage.art)) return;
  const o = ort(); if (!o) throw new Error(tx('Das Modell ist noch nicht eingerichtet.'));
  const da = await gesund(); if (da) { setze({ art: 'an', text: '' }); return; }
  abbruch = new AbortController(); protokoll.length = 0; lage.fehlerZeile = null; seit = Date.now();
  setze({ art: neu ? 'laedt' : 'startet', text: neu ? tx('Wird vorbereitet') : tx('Wird gestartet'), prozent: null, resident: null, tps: null, gestartet: true, marke: o.marke });
  try {
    if (!o.eigen) await controlHolen(o, abbruch.signal);
    if (o.eigen && !process.env.QWEN_OHNE_AUFRAEUMEN) {
      // Gehoert nur zu diesem PC: Hintergrundprogramme beenden und RAM trimmen, wie beim Start ueber start_qwen4.cmd
      setze({ art: 'raeumt', text: tief ? tx('RAM wird aufgeräumt. Bestätige die Windows-Abfrage mit „Ja“.') : tx('RAM wird aufgeräumt') });
      await new Promise(res => { const p = spawn('powershell.exe', ['-NoProfile', '-File', path.join(SYSTEM, 'start_qwen4.ps1'), '-NurAufraeumen', ...(tief ? [] : ['-NoTiefTrim'])], { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] }); p.stdout.on('data', d => zeile(String(d).trim())); p.on('error', res); p.on('close', res); });
    }
    abbruch.signal.throwIfAborted(); bildAufloesung(o);
    setze({ art: neu ? 'laedt' : 'startet', text: tx('Das Modell wird in den Speicher geladen'), prozent: null });
    await engineUmziehen(o);
    if (o.marke === 'amd') hipSetzen(o, await hipFragen(o));
    const gpu = o.marke === 'nvidia' ? await cudaNummer(einst.strata?.karte) : null;
    const e = erweitert();
    const args = ['launch', '--family', FAMILIE, '--model', o.modell, '--data-dir', o.daten, '--context', kontextOk(einst.ctx) ? einst.ctx : '128k', '--parallel', '1', '--vision', e.bild, '--tune', 'skip', '--access', 'local', '--port', PORT, '--no-tui', '--yes',
      ...(o.marke ? ['--backend', o.marke] : []), ...(gpu !== null ? ['--gpu', gpu] : []), ...(e.drafting !== 'standard' ? ['--drafting', e.drafting] : []), ...(e.kv !== 'standard' ? ['--kv', e.kv] : []),
      ...(reserve(e) ? ['--set', `vram-reserve-mib=${reserve(e)}`] : []), ...zusatzTeile(e.zusatz), ...zusatz];
    const einmal = () => new Promise((res, rej) => {
      kind = strata(o, args); let rest = '';
      const lies = d => { rest += d; const l = rest.split(/\r?\n|\r/); rest = l.pop(); if (rest.length > 4000) rest = ''; l.filter(x => x.trim()).forEach(deuten); };
      kind.stdout.setEncoding('utf8').on('data', lies); kind.stderr.setEncoding('utf8').on('data', lies);
      kind.on('error', rej); kind.on('close', code => { kind = null; if (rest.trim()) deuten(rest); code === 0 ? res() : rej(new Error(lage.fehlerZeile || tx('Strata ist nicht gestartet.'))); });
    });
    for (let versuch = 1; ; versuch++) {
      try { await einmal(); break; } catch (e) {
        if (abbruch.signal.aborted) throw e;
        if (o.marke === 'amd' && await naechsteKarte(o, versuch)) { lage.fehlerZeile = null; seit = Date.now(); setze({ text: tx('Die andere Grafikkarte wird versucht'), prozent: null }); continue; }
        e.message += await speicherHinweis(o); throw e;
      }
    }
    if (!(await warten(60000))) throw new Error(lage.fehlerZeile || tx('Der Server antwortet nicht.'));
    if (!o.eigen) { einst.strata.fertig = true; einstSpeichern(); }
    setze({ art: 'an', text: '', prozent: null }); logLesen(true); brueckeStarten(o);
  } catch (e) {
    const gestoppt = abbruch?.signal.aborted; setze({ art: gestoppt ? 'aus' : 'fehler', text: gestoppt ? '' : e.message, prozent: null });
    if (!gestoppt) throw e;
  } finally { abbruch = null; }
}
async function warten(ms) { const e = Date.now() + ms; do { if (await gesund()) return true; await new Promise(r => setTimeout(r, 1000)); } while (Date.now() < e); return false; }
function baumBeenden(pid) { return ruf(path.join(SYS32, 'taskkill.exe'), ['/PID', String(pid), '/T', '/F']); }
export async function stoppen() {
  if (abbruch) { abbruch.abort(); if (kind) await baumBeenden(kind.pid); }
  bruecke?.kill(); bruecke = null;
  const o = ort(); if (!o || !fs.existsSync(path.join(o.control, 'strata.py'))) return;
  setze({ art: 'stoppt', text: tx('Wird beendet') });
  await new Promise(res => { const p = strata(o, ['launch', '--stop']), t = setTimeout(() => p.kill(), 60000); p.stdout.on('data', d => zeile(String(d).trim())); p.on('error', res); p.on('close', () => { clearTimeout(t); res(); }); });
  // Wurde er ueber start_qwen4.cmd mit der alten Engine gestartet, kennt der Aufruf oben ihn nicht
  if (o.eigen && await gesund()) await ruf('powershell.exe', ['-NoProfile', '-File', path.join(SYSTEM, 'stop_qwen4.ps1')], { timeout: 60000 });
  setze({ art: 'aus', text: '', resident: null, tps: null, gestartet: false });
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
  const f = path.join(o.lokal, 'Strata', 'launch', `${o.modell.toLowerCase()}-${einst.ctx}.engine.log`);
  if (f !== logDatei || vonVorn) { logDatei = f; logPos = 0; }
  let gr; try { gr = fs.statSync(f).size; } catch { return; }
  if (gr === logPos) return; if (gr < logPos) logPos = 0;
  const von = Math.max(logPos, gr - 400000), b = Buffer.alloc(gr - von), h = fs.openSync(f, 'r'); fs.readSync(h, b, 0, b.length, von); fs.closeSync(h); logPos = gr;
  let t = b.toString('utf8'); const i = t.lastIndexOf('engine started'), neu = {}; if (i > 0) t = t.slice(i);      // nur der laufende Server zaehlt
  const r = [...t.matchAll(/resident RAM(?: mode)?: ([\d.]+) GiB of experts in RAM/g)].at(-1), s = [...t.matchAll(/(\d+) generated in (\d+) ms \(([\d.]+) tok\/s\)/g)].filter(m => m[1] > 20).at(-1);
  if (r) neu.resident = Number(r[1]); if (s) neu.tps = Number(s[3]); if (r || s) setze(neu);
}
