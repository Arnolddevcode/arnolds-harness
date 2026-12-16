// Gefaelschte, veraenderte und unvollstaendige Updates muessen abgelehnt werden
import crypto from 'node:crypto'; import { oeffnen, neuer } from '../kern/update.mjs';
const a = crypto.generateKeyPairSync('ed25519'), b = crypto.generateKeyPairSync('ed25519'), pub = a.publicKey.export({ type: 'spki', format: 'pem' });
const gut = { produkt: 'qwen-lokal', version: '9.0.0', datei: 'x.exe', groesse: 5, sha512: 'a'.repeat(128) }, h = (d, k = a.privateKey) => { const t = JSON.stringify(d); return { daten: t, unterschrift: crypto.sign(null, Buffer.from(t), k).toString('base64') }; };
const muss = (name, ok, f) => { let r = true; try { f(); } catch { r = false; } console.log(r === ok ? 'ok    ' : 'FALSCH', name); if (r !== ok) process.exitCode = 1; };
muss('richtig unterschrieben', true, () => oeffnen(h(gut), pub)); muss('fremder Schluessel', false, () => oeffnen(h(gut, b.privateKey), pub));
muss('Inhalt veraendert', false, () => { const x = h(gut); x.daten = x.daten.replace('9.0.0', '9.9.9'); oeffnen(x, pub); }); muss('ohne Unterschrift', false, () => oeffnen({ daten: JSON.stringify(gut) }, pub));
muss('Pfad im Dateinamen', false, () => oeffnen(h({ ...gut, datei: '..\\x.exe' }), pub)); muss('anderes Produkt', false, () => oeffnen(h({ ...gut, produkt: 'y' }), pub));
muss('Versionen', true, () => { if (!neuer('1.10.0', '1.9.9') || neuer('1.1.0', '1.1.0') || neuer('1.0.9', '1.1.0')) throw 1; });
