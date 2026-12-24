// Auto-Update: nachsehen, laden, beim Beenden oder Neustart einspielen.
// Jede Version ist mit einem Schluessel unterschrieben, der nur auf dem PC des Herausgebers liegt. Stimmt die Unterschrift oder die
// Pruefsumme nicht, wird nichts ausgefuehrt. Der Server, auf dem die Dateien liegen, muss darum nicht vertrauenswuerdig sein.
import { tx } from './sprache.mjs';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import * as electron from 'electron';
import { APP, DATEN, GEPACKT, einst, einstSpeichern, lesenJson, schreibenJson } from './konfig.mjs';

const K = lesenJson(path.join(APP, 'aktualisierung.json'), {});      // { adressen: [...], schluessel: 'PEM' }
export const version = lesenJson(path.join(APP, 'package.json')).version;
const ORDNER = path.join(DATEN, 'update');
export const update = { art: 'ruhe', version: null, notizen: '', prozent: 0, fehler: '', geprueft: 0 };   // ruhe | laedt | bereit
// ---------- Protokoll: warum ein Update nicht ankam ----------
const PROTOKOLL = path.join(DATEN, 'update-protokoll.json');
export const protokoll = () => lesenJson(PROTOKOLL, []);
export function notiere(art, text = '') { try { const l = protokoll(); if (l.at(-1)?.art === art && l.at(-1)?.text === text) { l.at(-1).zahl = (l.at(-1).zahl || 1) + 1; l.at(-1).zeit = Date.now(); } else l.push({ zeit: Date.now(), art, text: String(text).slice(0, 300), version }); schreibenJson(PROTOKOLL, l.slice(-40)); } catch {} }
// Virenscanner wie Bitdefender pruefen verschluesselte Verbindungen und setzen dafuer ein eigenes Zertifikat ein. Windows kennt es, die feste Liste
// von Node nicht: fetch scheitert dann, obwohl das Internet geht. Darum zuerst ueber Chromium (kennt Zertifikate und Proxy von Windows), dann Node.
// Gefahrlos, weil jedes Update zusaetzlich mit unserem eigenen Schluessel unterschrieben ist.
export async function holen(url, o = {}) {
  let erster = null;
  for (const f of [electron.net?.fetch ? (u, x) => electron.net.fetch(u, x) : null, fetch].filter(Boolean)) { try { return await f(url, o); } catch (e) { if (o.signal?.aborted && !erster) erster = e; else erster ||= e; } }
  throw erster;
}
// Aus einem Netzwerkfehler einen Satz machen, der weiterhilft
export function netzFehler(e) {
  const t = [e?.message, e?.code, e?.cause?.code, e?.cause?.message].filter(Boolean).join(' ');
  if (/CERT|certificate|SELF_SIGNED|UNABLE_TO_VERIFY|SSL|TLS/i.test(t)) return tx('Die sichere Verbindung wurde abgelehnt. Meist prüft ein Virenscanner oder eine Firma die Verbindung mit.');
  if (/NAME_NOT_RESOLVED|ENOTFOUND|EAI_AGAIN|INTERNET_DISCONNECTED/i.test(t)) return tx('Der Update-Server wurde nicht gefunden. Besteht eine Internetverbindung?');
  if (/BLOCKED|ECONNREFUSED|CONNECTION_REFUSED|CONNECTION_RESET|ECONNRESET|ACCESS_DENIED/i.test(t)) return tx('Die Verbindung zum Update-Server wurde blockiert, zum Beispiel von einem Virenscanner oder einer Firewall.');
  if (/abort|timeout|TIMED_OUT/i.test(t)) return tx('Der Update-Server hat nicht rechtzeitig geantwortet.');
  if (/fetch failed|ERR_/i.test(t)) return tx('Der Update-Server ist nicht erreichbar.');
  return String(e?.message || t);
}
const weg = () => tx('Die geladene Update-Datei ist verschwunden. Sehr wahrscheinlich hat sie ein Virenscanner entfernt.');
let melden = () => {}; export const beiUpdate = f => { melden = f; };
const setze = w => { Object.assign(update, w); melden(update); };
export const moeglich = () => (GEPACKT || !!process.env.QWEN_UPDATE_TEST) && !!K.schluessel && adressen().length > 0;
const erlaubt = u => /^https:\/\//.test(u) || (!!process.env.QWEN_UPDATE_TEST && /^http:\/\/127\.0\.0\.1:/.test(u));
const adressen = () => [...new Set([process.env.QWEN_UPDATE_TEST, einst.updateAdresse, ...(K.adressen || [])].filter(Boolean))].filter(erlaubt);
const teile = v => String(v).split('.').map(Number);
export const neuer = (a, b) => { const x = teile(a), y = teile(b); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };

// Huelle: { daten: "<JSON als Text>", unterschrift: "<base64>" }. Unterschrieben ist genau der Text in "daten".
export function oeffnen(huelle, schluessel = K.schluessel) {
  if (typeof huelle?.daten !== 'string' || !crypto.verify(null, Buffer.from(huelle.daten), schluessel, Buffer.from(String(huelle.unterschrift), 'base64'))) throw new Error(tx('Die Unterschrift des Updates stimmt nicht.'));
  const d = JSON.parse(huelle.daten);
  if (d.produkt !== 'qwen-lokal' || !/^\d+\.\d+\.\d+$/.test(d.version) || !/^[0-9a-f]{128}$/.test(d.sha512) || !/^[\w.-]+\.exe$/.test(d.datei) || !(d.groesse > 0)) throw new Error(tx('Die Angaben zum Update sind unvollständig.'));
  return d;
}
async function summe(f) { const h = crypto.createHash('sha512'); for await (const b of fs.createReadStream(f)) h.update(b); return h.digest('hex'); }
let laeuft = null;
// neu: auch dieselbe Version noch einmal laden (Reparatur: App-Dateien wiederherstellen)
export function pruefen({ neu = false } = {}) { return laeuft ||= pruefe(neu).finally(() => { laeuft = null; }); }
async function pruefe(neu) {
  if (update.art === 'bereit' && !fs.existsSync(update.datei)) { notiere('verschwunden', weg()); setze({ art: 'ruhe', prozent: 0 }); }      // nachtraeglich vom Virenscanner geloescht: neu laden
  if (!moeglich() || update.art === 'bereit') return update;
  let letzter = null;
  for (const a of adressen()) {
    const basis = a.endsWith('/') ? a : a + '/';
    try {
      const r = await holen(basis + 'stand.json?t=' + Date.now(), { signal: AbortSignal.timeout(15000), cache: 'no-store' }); if (!r.ok) throw new Error(tx`Update-Server meldet ${r.status}.`);
      const d = oeffnen(await r.json());
      // Zieht der Update-Server um, steht die neue Adresse im unterschriebenen Teil
      if (d.adresse && erlaubt(d.adresse) && d.adresse !== einst.updateAdresse) { einst.updateAdresse = d.adresse; einstSpeichern(); }
      if (!neuer(d.version, version) && !(neu && d.version === version)) { try { fs.rmSync(ORDNER, { recursive: true, force: true }); } catch {} setze({ art: 'ruhe', fehler: '', geprueft: Date.now() }); return update; }
      fs.mkdirSync(ORDNER, { recursive: true }); const ziel = path.join(ORDNER, d.datei), teil = ziel + '.teil';
      for (const f of fs.readdirSync(ORDNER)) if (f !== d.datei) fs.rmSync(path.join(ORDNER, f), { force: true });
      if (!fs.existsSync(ziel) || await summe(ziel) !== d.sha512) {
        setze({ art: 'laedt', version: d.version, prozent: 0, fehler: '' });
        const x = await holen(basis + d.datei, { signal: AbortSignal.timeout(3600000) }); if (!x.ok) throw new Error(tx`Das Update ließ sich nicht laden (${x.status}).`);
        let n = 0, t = 0;
        await pipeline(Readable.fromWeb(x.body), async function* (q) { for await (const b of q) { n += b.length; if (n > d.groesse) throw new Error(tx('Das Update ist größer als angegeben.')); if (Date.now() - t > 500) { t = Date.now(); setze({ prozent: Math.round(100 * n / d.groesse) }); } yield b; } }, fs.createWriteStream(teil));
        if (!fs.existsSync(teil)) throw new Error(weg());
        if (await summe(teil) !== d.sha512) { fs.rmSync(teil, { force: true }); throw new Error(tx('Das geladene Update ist beschädigt.')); }
        fs.renameSync(teil, ziel);
        await new Promise(r => setTimeout(r, 2500)); if (!fs.existsSync(ziel)) throw new Error(weg());      // Virenscanner loeschen oft erst kurz nach dem Schreiben
      }
      setze({ art: 'bereit', version: d.version, notizen: String(d.notizen || '').slice(0, 2000), prozent: 100, fehler: '', geprueft: Date.now(), datei: ziel, sha512: d.sha512 }); return update;
    } catch (e) { letzter = ['EPERM', 'EACCES', 'EBUSY', 'ENOENT'].includes(e?.code) ? new Error(e.code === 'ENOENT' ? weg() : tx`Windows verweigert den Zugriff auf den Update-Ordner (${e.code}).`) : e; }
  }
  const fehler = letzter ? netzFehler(letzter) : ''; if (fehler) notiere('fehler', fehler);
  setze({ art: 'ruhe', fehler, geprueft: Date.now() }); return update;
}
// Kurz vor dem Ende der App. Die Pruefsumme wird noch einmal verglichen, falls die Datei inzwischen veraendert wurde.
export async function einspielen(neuStarten) {
  if (update.art !== 'bereit') return false;
  if (await summe(update.datei).catch(() => '') !== update.sha512) { notiere('verschwunden', weg()); return false; }
  if (process.env.QWEN_UPDATE_NUR_PRUEFEN) return true;
  // Beim naechsten Start sieht die App nach, ob die neue Version wirklich da ist (startPruefen)
  einst.updateVersuch = { version: update.version, von: version, zeit: Date.now(), zahl: einst.updateVersuch?.version === update.version ? (einst.updateVersuch.zahl || 1) + 1 : 1 }; einstSpeichern(); notiere('eingespielt', update.version);
  return new Promise(res => {
    const nein = e => { notiere('gesperrt', tx`Das Setup ließ sich nicht starten (${e.code || e.message}).`); res(false); };
    // Will der Nutzer gleich weiterarbeiten, zeigt das Setup sein Fenster mit Fortschritt (ohne /S). Unsichtbar sah man mit Virenscanner minutenlang nichts
    // spawn meldet manche Fehler als Ereignis, andere (gesperrte oder verstuemmelte Datei) wirft es sofort
    try { const p = spawn(update.datei, neuStarten ? ['--updated', '--force-run'] : ['/S', '--updated'], { detached: true, stdio: 'ignore' }); p.once('error', nein); p.once('spawn', () => { p.unref(); res(true); }); } catch (e) { nein(e); }
  });
}
// Beim Start: Hat das letzte Einspielen geklappt? Gibt den misslungenen Versuch zurueck oder null
export function startPruefen() {
  const v = einst.updateVersuch; if (!v) return null;
  if (!neuer(v.version, version)) { delete einst.updateVersuch; einstSpeichern(); notiere('fertig', version); return null; }
  if (!v.gemerkt) { v.gemerkt = true; einstSpeichern(); notiere('ohne-wirkung', tx`Version ${v.version} wurde gestartet, aber nicht installiert.`); } return v;
}
// Halb geladenes und Haengengebliebenes wegwerfen
export function aufraeumen() { try { fs.rmSync(ORDNER, { recursive: true, force: true }); } catch {} delete einst.updateAdresse; einstSpeichern(); setze({ art: 'ruhe', fehler: '', prozent: 0 }); }
// Jede Adresse einzeln: { adresse, ok, version, text }
export async function serverPruefen() {
  const l = []; for (const a of adressen()) { const basis = a.endsWith('/') ? a : a + '/'; try { const r = await holen(basis + 'stand.json?t=' + Date.now(), { signal: AbortSignal.timeout(12000), cache: 'no-store' }); if (!r.ok) throw new Error(tx`Update-Server meldet ${r.status}.`); const d = oeffnen(await r.json()); l.push({ adresse: a, ok: true, version: d.version, text: '' }); } catch (e) { l.push({ adresse: a, ok: false, text: netzFehler(e) }); } }
  return l;
}
