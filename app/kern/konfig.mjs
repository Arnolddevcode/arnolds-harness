// Pfade, Einstellungen und kleine Helfer
import { tx } from './sprache.mjs';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

export const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const GEPACKT = /app\.asar$/.test(APP);               // installiert mit dem Setup (sonst: laeuft aus dem Quellordner)
// SYSTEM = wo Werkzeuge, Freigabe-Regeln und Browser-Erweiterung liegen
export const SYSTEM = GEPACKT ? process.resourcesPath : path.resolve(APP, '..');
// Gespraeche und Einstellungen: installiert ausserhalb des Programmordners, damit Updates sie nie anfassen
export const DATEN = process.env.QWEN_APP_DATEN || (GEPACKT ? path.join(process.env.LOCALAPPDATA, 'Qwen Lokal') : path.join(APP, 'daten'));
export const CHATS = path.join(DATEN, 'chats');
export const BILDER = path.join(DATEN, 'bilder');
export const ABLAGE = path.join(DATEN, 'ablage');          // Arbeitsordner fuer Chats ohne Projekt
export const SICHERUNG = path.join(DATEN, 'sicherung');    // Kopien vor jeder Dateiaenderung (Rueckgaengig)
export const ANHAENGE = path.join(DATEN, 'anhaenge');     // Mails und ihre Anhaenge, je Gespraech
export const ACODE = path.join(DATEN, 'Acode.md');          // Anweisungen des Nutzers fuer alle Gespraeche
export const TMP = path.join(DATEN, 'tmp');
export const WERKZEUGE = path.join(SYSTEM, 'werkzeuge');
for (const d of [CHATS, BILDER, ABLAGE, SICHERUNG, TMP]) fs.mkdirSync(d, { recursive: true });

export const QWEN = `http://127.0.0.1:${process.env.QWEN_PORT || 8080}`;
export const APP_PORT = Number(process.env.QWEN_APP_PORT || 8098);
export const WA = 'http://127.0.0.1:8097';

// Geheimes Wort fuer die WhatsApp-Bruecke (liegt nur in dieser Datei)
const tokenDatei = path.join(DATEN, 'token.txt');
if (!fs.existsSync(tokenDatei)) fs.writeFileSync(tokenDatei, crypto.randomBytes(24).toString('hex'));
export const TOKEN = fs.readFileSync(tokenDatei, 'utf8').trim();

const einstDatei = path.join(DATEN, 'einstellungen.json');
export const einst = Object.assign({ modus: 'mittel', denken: 'high', ctx: '256k', tiefTrim: true, letzterOrdner: null, breite: 1180, hoehe: 800, waMeldung: 'weg', zuletzt: [],
  meldungen: true, onlydelOk: false, browserGefragt: false, aussehen: 'system', schrift: 100, sendenMit: 'enter', claudeMd: true, regeln: [], skillsAn: [], skillsAus: [], mcp: [], mail: [], suche: { art: 'exa', id: '' } },
  fs.existsSync(einstDatei) ? { sprache: 'de', ...lesenJson(einstDatei) } : { sprache: '' });      // vor 1.3.0 gab es nur Deutsch; '' = noch nicht gefragt
export function einstSpeichern() { schreibenJson(einstDatei, einst); }

export function lesenJson(d, ersatz = {}) { try { return JSON.parse(fs.readFileSync(d, 'utf8')); } catch { return ersatz; } }
// Erst daneben schreiben, dann umbenennen: ein Absturz hinterlaesst nie eine halbe Datei
export function schreibenJson(d, o) { const t = d + '.neu'; fs.writeFileSync(t, JSON.stringify(o)); fs.renameSync(t, d); }
export const neueId = () => Date.now().toString(36) + crypto.randomBytes(3).toString('hex');
export function imOrdner(datei, ordner) {
  const a = path.resolve(datei).toLowerCase(), b = path.resolve(ordner).toLowerCase();
  return a === b || a.startsWith(b.endsWith(path.sep) ? b : b + path.sep);
}
// Der Datenordner der App ist fuer das Modell tabu (Token, Tresor, Gespraeche, Sicherungen, Einstellungen). Frei sind nur die Teile,
// mit denen es arbeiten soll. Im Benchmark las das Modell sonst token.txt, weil der Pfad von Acode.md im Prompt steht.
const FREI = ['Acode.md', 'ablage', 'bilder', 'anhaenge', 'skills'];
export function gesperrt(datei) {
  if (!imOrdner(datei, DATEN)) return false;
  const teil = path.relative(path.resolve(DATEN), path.resolve(datei)).split(/[\\/]/)[0];
  return !FREI.some(f => f.toLowerCase() === teil.toLowerCase());
}
// Erwaehnt ein Befehl den Datenordner, dann nur mit einem freien Teil dahinter
export function befehlGesperrt(befehl) {
  const d = path.resolve(DATEN).toLowerCase(), b = String(befehl).toLowerCase();
  for (const form of new Set([d, d.replace(/\\/g, '/')])) {
    let i = b.indexOf(form);
    while (i >= 0) {
      const rest = b.slice(i + form.length).replace(/^["']/, ''), naechster = /^[\\/]+([^\\/\s"';|&)]+)/.exec(rest)?.[1];
      if (!naechster || !FREI.some(f => f.toLowerCase() === naechster)) return true;
      i = b.indexOf(form, i + 1);
    }
  }
  return false;
}
export function kuerzen(t, max = 30000) {
  if (t.length <= max) return t;
  const k = Math.floor(max * 0.7), e = max - k;
  return t.slice(0, k) + tx`\n\n[... ${t.length - max} Zeichen gekuerzt ...]\n\n` + t.slice(-e);
}
