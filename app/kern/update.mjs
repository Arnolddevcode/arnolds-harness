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
import { APP, DATEN, GEPACKT, einst, einstSpeichern, lesenJson } from './konfig.mjs';

const K = lesenJson(path.join(APP, 'aktualisierung.json'), {});      // { adressen: [...], schluessel: 'PEM' }
export const version = lesenJson(path.join(APP, 'package.json')).version;
const ORDNER = path.join(DATEN, 'update');
export const update = { art: 'ruhe', version: null, notizen: '', prozent: 0, fehler: '', geprueft: 0 };   // ruhe | laedt | bereit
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
export function pruefen() { return laeuft ||= pruefe().finally(() => { laeuft = null; }); }
async function pruefe() {
  if (!moeglich() || update.art === 'bereit') return update;
  let letzter = null;
  for (const a of adressen()) {
    const basis = a.endsWith('/') ? a : a + '/';
    try {
      const r = await fetch(basis + 'stand.json?t=' + Date.now(), { signal: AbortSignal.timeout(15000), cache: 'no-store' }); if (!r.ok) throw new Error(tx`Update-Server meldet ${r.status}.`);
      const d = oeffnen(await r.json());
      // Zieht der Update-Server um, steht die neue Adresse im unterschriebenen Teil
      if (d.adresse && erlaubt(d.adresse) && d.adresse !== einst.updateAdresse) { einst.updateAdresse = d.adresse; einstSpeichern(); }
      if (!neuer(d.version, version)) { try { fs.rmSync(ORDNER, { recursive: true, force: true }); } catch {} setze({ art: 'ruhe', fehler: '', geprueft: Date.now() }); return update; }
      fs.mkdirSync(ORDNER, { recursive: true }); const ziel = path.join(ORDNER, d.datei), teil = ziel + '.teil';
      for (const f of fs.readdirSync(ORDNER)) if (f !== d.datei) fs.rmSync(path.join(ORDNER, f), { force: true });
      if (!fs.existsSync(ziel) || await summe(ziel) !== d.sha512) {
        setze({ art: 'laedt', version: d.version, prozent: 0, fehler: '' });
        const x = await fetch(basis + d.datei, { signal: AbortSignal.timeout(3600000) }); if (!x.ok) throw new Error(tx`Das Update ließ sich nicht laden (${x.status}).`);
        let n = 0, t = 0;
        await pipeline(Readable.fromWeb(x.body), async function* (q) { for await (const b of q) { n += b.length; if (n > d.groesse) throw new Error(tx('Das Update ist größer als angegeben.')); if (Date.now() - t > 500) { t = Date.now(); setze({ prozent: Math.round(100 * n / d.groesse) }); } yield b; } }, fs.createWriteStream(teil));
        if (await summe(teil) !== d.sha512) { fs.rmSync(teil, { force: true }); throw new Error(tx('Das geladene Update ist beschädigt.')); }
        fs.renameSync(teil, ziel);
      }
      setze({ art: 'bereit', version: d.version, notizen: String(d.notizen || '').slice(0, 2000), prozent: 100, fehler: '', geprueft: Date.now(), datei: ziel, sha512: d.sha512 }); return update;
    } catch (e) { letzter = e; }
  }
  setze({ art: 'ruhe', fehler: letzter?.message === 'fetch failed' ? tx('Der Update-Server ist nicht erreichbar.') : letzter?.message || '', geprueft: Date.now() }); return update;
}
// Kurz vor dem Ende der App. Die Pruefsumme wird noch einmal verglichen, falls die Datei inzwischen veraendert wurde.
export async function einspielen(neuStarten) {
  if (update.art !== 'bereit' || await summe(update.datei).catch(() => '') !== update.sha512) return false;
  if (process.env.QWEN_UPDATE_NUR_PRUEFEN) return true;
  spawn(update.datei, ['/S', '--updated', ...(neuStarten ? ['--force-run'] : [])], { detached: true, stdio: 'ignore' }).unref(); return true;
}
