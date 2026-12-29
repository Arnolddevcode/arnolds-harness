// Schnellstart des Modells. Strata prueft bei jedem "launch" den PC, die Dateien und alle Einstellungen neu (gemessen am 29.12.2026: 9 von 35 s), obwohl sich
// meist nichts geaendert hat. Den fertigen Start merkt es sich selbst als Profil, und sein Dienst (strata_control.runtime) fuehrt genau dieses Profil aus.
// Hier steht, wann das erlaubt ist: nur wenn seit dem letzten geglueckten Start nichts anders ist. Im Zweifel und bei jedem Fehler laeuft der lange Weg.
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import { fileURLToPath } from 'node:url';
export const ALTER = 14 * 86400e3;                            // alle zwei Wochen einmal der volle Weg, dann sieht Strata sich alles wieder selbst an
const kurz = b => crypto.createHash('sha1').update(b).digest('hex').slice(0, 16), inhalt = f => { try { return kurz(fs.readFileSync(f)); } catch { return ''; } }, stand = f => { try { const s = fs.statSync(f); return `${s.size}:${Math.round(s.mtimeMs)}`; } catch { return ''; } };
// Welches Profil laeuft gerade? Strata fuehrt je laufendem Dienst eine Datei runtime\<Profil>.json, frisch geschrieben beim Start
export function profilSuchen(lokal, roaming, ab) {
  const L = path.join(lokal, 'Strata'); let l = []; try { l = fs.readdirSync(path.join(L, 'runtime')).filter(f => /^launch-[\w.-]+\.json$/.test(f) && !/\.(child|ready)\.json$/.test(f)).map(f => ({ name: f.slice(0, -5), t: stempel(path.join(L, 'runtime', f)) })).filter(x => x.t >= ab - 1000).sort((a, b) => b.t - a.t); } catch {}
  return l.find(x => fs.existsSync(path.join(L, 'launch', x.name.slice(7) + '.json')) && fs.existsSync(path.join(roaming, 'Strata', 'profiles', x.name + '.json')))?.name || null;
}
const stempel = f => { try { return fs.statSync(f).mtimeMs; } catch { return 0; } };
// Alles, wovon der Start abhaengt. teile: { args, lokal, roaming, control, installDatei, engine: [version, ordner], dateien: [Modelldateien], ram, karten }
export function finger(profil, t) {
  const n = profil.slice(7); return kurz(JSON.stringify([1, profil, t.args, stand(path.join(t.control, 'VERSION')), inhalt(path.join(t.control, 'VERSION')), inhalt(t.installDatei), inhalt(path.join(t.lokal, 'Strata', 'launch', n + '.json')), inhalt(path.join(t.roaming, 'Strata', 'profiles', profil + '.json')), inhalt(path.join(t.roaming, 'Strata', 'settings.json')),
    t.engine, stand(path.join(t.engine[1] || '', 'strata.exe')), [...t.dateien].sort().map(f => [path.basename(f), stand(f)]), t.ram, t.karten]));
}
export const erlaubt = (merk, f, jetzt = Date.now()) => !!merk?.profil && merk.finger === f && jetzt - merk.zeit < ALTER && jetzt >= merk.zeit - 60000;
// Das kleine Hilfsprogramm fuer Stratas Python auf die Platte legen (aus dem gepackten Programm kann Python nicht lesen)
export function hilfe(ordner) {
  const z = path.join(ordner, 'sitecustomize.py'), q = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'strata_hilfe.py'), 'utf8'); fs.mkdirSync(ordner, { recursive: true }); if (!fs.existsSync(z) || fs.readFileSync(z, 'utf8') !== q) fs.writeFileSync(z, q);
  return { PYTHONPATH: ordner, ARNOLD_KARTEN: path.join(ordner, 'karten.json') };
}
