// Einmalig: Schluesselpaar fuer die Updates anlegen. Der geheime Teil bleibt in geheim\ auf diesem PC.
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import { fileURLToPath } from 'node:url';
const hier = path.dirname(fileURLToPath(import.meta.url)), g = path.join(hier, 'geheim', 'update-schluessel.pem'), a = path.join(hier, '..', 'app', 'aktualisierung.json');
if (fs.existsSync(g)) { console.log('Es gibt schon einen Schluessel, nichts geaendert.'); process.exit(0); }
const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519'); fs.mkdirSync(path.dirname(g), { recursive: true });
fs.writeFileSync(g, privateKey.export({ type: 'pkcs8', format: 'pem' }), { mode: 0o600 });
fs.writeFileSync(a, JSON.stringify({ adressen: [], schluessel: publicKey.export({ type: 'spki', format: 'pem' }) }, null, 2)); console.log('Schluessel angelegt.');
