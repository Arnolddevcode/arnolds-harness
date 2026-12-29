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
const SICHER = path.join(DATEN, 'einstellungen.sicher.json');
// Ist die Datei beschaedigt (Absturz, Virenscanner), gilt die letzte Sicherung. Die kaputte bleibt zum Nachsehen liegen
export const einstZustand = { kaputt: false, ausSicherung: false };
function einstLesen() {
  const lies = p => { try { const j = JSON.parse(fs.readFileSync(p, 'utf8')); return j && typeof j === 'object' && !Array.isArray(j) ? j : null; } catch { return null; } };
  const da = fs.existsSync(einstDatei), j = da ? lies(einstDatei) : null; if (j) return { sprache: 'de', ...j };                  // vor 1.3.0 gab es nur Deutsch
  const s = lies(SICHER); if (!da && !s) return { sprache: '' };                                                                  // '' = noch nicht gefragt
  einstZustand.kaputt = true; einstZustand.ausSicherung = !!s; if (da) try { fs.copyFileSync(einstDatei, path.join(DATEN, 'einstellungen.beschaedigt.json')); } catch {}
  return s ? { sprache: 'de', ...s } : { sprache: '' };
}
export const einstSichern = () => { try { fs.copyFileSync(einstDatei, SICHER); } catch {} };
export const STANDARD = { modus: 'mittel', denken: 'auto', ctx: '256k', tiefTrim: true, letzterOrdner: null, breite: 1180, hoehe: 800, waMeldung: 'weg', zuletzt: [],
  meldungen: true, onlydelOk: false, browserGefragt: false, aussehen: 'system', schrift: 100, sendenMit: 'enter', claudeMd: true, regeln: [], skillsAn: [], skillsAus: [], mcp: [], mail: [], suche: { art: 'exa', id: '' } };
export const einst = Object.assign(structuredClone(STANDARD), einstLesen());
if (!einst.autoStandard) { einst.denken = 'auto'; einst.autoStandard = true; }      // ab 1.6.1 einmalig fuer alle: neue Gespraeche beginnen mit Auto. Wer etwas anderes will, stellt es in den Einstellungen ein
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
const FREI = ['anleitungen', 'Acode.md', 'ablage', 'bilder', 'anhaenge', 'skills'];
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
// Datendateien haben Zeilen mit Millionen Zeichen (Base64, 3D-Modelle). Ein Blick auf den Anfang kostete 12.000 Tokens (29.12.2026): Von solchen Zeilen bleiben Anfang und Ende
export const langeZeilen = (t, max = 2500) => { t = String(t ?? ''); return t.length <= max ? t : t.split('\n').map(z => z.length > max ? `${z.slice(0, 700)} [... ${z.length - 820} ...] ${z.slice(-120)}` : z).join('\n'); };
export function kuerzen(t, max = 30000) {
  if (t.length <= max) return t;
  const k = Math.floor(max * 0.7), e = max - k;
  return t.slice(0, k) + tx`\n\n[... ${t.length - max} Zeichen gekuerzt ...]\n\n` + t.slice(-e);
}
