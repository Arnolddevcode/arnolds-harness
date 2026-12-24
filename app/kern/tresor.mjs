// Passwoerter, Schluessel und Anmeldungen: mit Windows (DPAPI) verschluesselt, nur dieses Windows-Konto kann sie lesen.
// Die Oberflaeche erfaehrt nie einen Wert, nur ob einer da ist.
import { tx } from './sprache.mjs';
import path from 'node:path';
import { safeStorage } from 'electron';
import { DATEN, lesenJson, schreibenJson } from './konfig.mjs';
const D = path.join(DATEN, 'tresor.json'), alle = lesenJson(D, {});
export const hat = k => Object.hasOwn(alle, k);
export function lesen(k) { if (!hat(k)) return null; try { return JSON.parse(safeStorage.decryptString(Buffer.from(alle[k], 'base64'))); } catch { return null; } }
// Gibt es Eintraege, die sich nicht mehr entschluesseln lassen (anderes Windows-Konto, neu installiertes Windows)?
export const kaputt = () => Object.keys(alle).length > 0 && Object.keys(alle).some(k => lesen(k) === null);
export function ablegen(k, wert) {
  if (wert === null || wert === undefined || wert === '') delete alle[k];
  else { if (!safeStorage.isEncryptionAvailable()) throw new Error(tx('Windows kann gerade nichts verschlüsselt speichern.')); alle[k] = safeStorage.encryptString(JSON.stringify(wert)).toString('base64'); }
  schreibenJson(D, alle);
}
