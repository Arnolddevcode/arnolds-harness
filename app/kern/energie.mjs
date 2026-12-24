// CPU-Bremse von Windows erkennen und auf Knopfdruck loesen. Gemessen am 22.12.2026: Der Energieplan hielt die CPU am Netzteil auf 50 %
// (kein Boost), Qwen schrieb dadurch 37 statt 53 tok/s. Geaendert wird nur, wenn der Nutzer den Knopf drueckt, und nur fuer das Netzteil.
import path from 'node:path';
import { execFile } from 'node:child_process';
import { einst, einstSpeichern } from './konfig.mjs';

const EXE = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'powercfg.exe');
const ruf = args => new Promise((res, rej) => execFile(EXE, args, { windowsHide: true, timeout: 15000 }, (e, out) => e ? rej(e) : res(out)));
// Die Woerter in der Ausgabe haengen von der Sprache ab. Fest ist nur: die letzten beiden Hex-Zahlen sind Netzteil und Akku.
export function netzwert(text) { const l = [...String(text).matchAll(/0x([0-9a-f]{8})/gi)].map(m => parseInt(m[1], 16)); return l.length >= 2 ? l.at(-2) : null; }
const lies = async name => { try { return netzwert(await ruf(['/qh', 'SCHEME_CURRENT', 'SUB_PROCESSOR', name])); } catch { return null; } };
const setz = async (name, v) => { await ruf(['/setacvalueindex', 'SCHEME_CURRENT', 'SUB_PROCESSOR', name, String(v)]); await ruf(['/setactive', 'SCHEME_CURRENT']); };

// { max: Prozent, boost: 0 = aus, gebremst, geaendert }
export const lage = { max: null, boost: null, gebremst: false, geaendert: false };
export async function pruefen() {
  if (process.platform !== 'win32') return lage;
  const [max, boost] = await Promise.all([lies('PROCTHROTTLEMAX'), lies('PERFBOOSTMODE')]);
  return Object.assign(lage, { max, boost, gebremst: (max !== null && max > 0 && max < 100) || boost === 0, geaendert: !!einst.cpuVorher });
}
export async function voll() {
  await pruefen(); if (!lage.gebremst) return lage;
  einst.cpuVorher ||= { max: lage.max, boost: lage.boost }; einstSpeichern();
  if (lage.max < 100) await setz('PROCTHROTTLEMAX', 100);
  if (lage.boost === 0) await setz('PERFBOOSTMODE', 2);
  return pruefen();
}
export async function zurueck() {
  const v = einst.cpuVorher; if (!v) return pruefen();
  if (Number.isInteger(v.max)) await setz('PROCTHROTTLEMAX', v.max);
  if (Number.isInteger(v.boost)) await setz('PERFBOOSTMODE', v.boost);
  delete einst.cpuVorher; einstSpeichern(); return pruefen();
}
