// Pruefen und reparieren: geht alles durch, was die App zum Laufen braucht (Dateien, Einstellungen, Updates, Dienste, Modell-Server), und behebt, was
// sich gefahrlos beheben laesst. Laeuft kurz nach dem Start von selbst (schnell), nach Fehlern, oder auf Knopfdruck (gruendlich).
// An Virenscanner, Firewall und fremden Programmen aendert sie nie etwas: Dort erklaert sie nur, was zu tun ist.
import { tx } from './sprache.mjs';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { execFile } from 'node:child_process';
const SYS32 = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32');
// original-fs sieht app.asar als Datei; das normale fs von Electron zeigt ein Archiv als Ordner
let ofs = fs; try { ofs = createRequire(import.meta.url)('original-fs'); } catch {}
const ruf = (exe, args, ms = 15000) => new Promise(res => execFile(exe, args, { windowsHide: true, timeout: ms, maxBuffer: 4e6 }, (e, out, err) => res({ ok: !e, code: e?.code, text: String(out || '') + String(err || '') })));

// Ein Befund: stand 'ok' | 'hinweis' | 'fehler'; auto = darf ohne Rueckfrage behoben werden; tun() behebt und gibt einen Satz zurueck
export const befund = (id, name, stand, text = '', mehr = {}) => ({ id, name, stand, text, ...mehr });

// ---------- Dateien der App ----------
// liste: { 'pfad': { g: Groesse (0 = egal), s?: sha256 } }. Gibt { fehlt: [], anders: [] } zurueck
export async function dateienVergleichen(wurzel, liste, gruendlich = false) {
  const fehlt = [], anders = [];
  for (const [n, { g, s }] of Object.entries(liste)) { const p = path.join(wurzel, n); let st; try { st = ofs.statSync(p); } catch { fehlt.push(n); continue; } if (g && st.size !== g) { anders.push(n); continue; }
    if (gruendlich && s) { const h = crypto.createHash('sha256'); try { for await (const b of ofs.createReadStream(p)) h.update(b); if (h.digest('hex') !== s) anders.push(n); } catch { anders.push(n); } } }
  return { fehlt, anders };
}
// ---------- Einstellungen ----------
// pruef: { name: wert => bool }. Gibt die Namen der unbrauchbaren Werte zurueck
export const falscheWerte = (einst, pruef) => Object.entries(pruef).filter(([k, f]) => { if (einst[k] === undefined || einst[k] === null) return false; try { return !f(einst[k]); } catch { return true; } }).map(([k]) => k);

const kurzListe = l => l.slice(0, 4).map(x => path.basename(x)).join(', ') + (l.length > 4 ? tx` und ${l.length - 4} weitere` : '');
export async function virenscanner() {
  const r = await ruf(path.join(SYS32, 'WindowsPowerShell', 'v1.0', 'powershell.exe'), ['-NoProfile', '-Command', "(Get-CimInstance -Namespace root/SecurityCenter2 -ClassName AntiVirusProduct).displayName -join '|'"]);
  return r.ok ? [...new Set(r.text.trim().split('|').map(x => x.trim()).filter(Boolean))] : [];
}
export const portBesetzer = async port => {
  const r = await ruf(path.join(SYS32, 'netstat.exe'), ['-ano', '-p', 'TCP']), z = r.text.split(/\r?\n/).map(x => x.trim().split(/\s+/)).find(x => x[1]?.endsWith(':' + port) && x[2]?.endsWith(':0')); if (!z) return null;
  const t = await ruf(path.join(SYS32, 'tasklist.exe'), ['/FI', `PID eq ${z[4]}`, '/FO', 'CSV', '/NH']); return { pid: Number(z[4]), name: /^"([^"]+)"/.exec(t.text.trim())?.[1] || tx('unbekanntes Programm') };
};

// ---------- Alle Pruefungen ----------
// d = Verbindungen zur App (aus main.mjs), damit hier nichts doppelt lebt und sich alles testen laesst
export async function allesPruefen(d, { gruendlich = false, melden = () => {} } = {}) {
  const l = [], neu = b => { l.push(b); melden(l); return b; }, sicher = async (id, name, f) => { try { for (const b of [await f()].flat().filter(Boolean)) neu(b); } catch (e) { neu(befund(id, name, 'hinweis', tx`Ließ sich nicht prüfen: ${e.message}`)); } };
  let verdacht = false;                                        // sieht etwas nach Virenscanner aus?

  await sicher('dateien', tx('Dateien der App'), async () => {
    if (!d.gepackt) return befund('dateien', tx('Dateien der App'), 'ok', tx('Diese Fassung läuft aus dem Quellordner.'));
    const p = path.join(d.system, 'pruefsummen.json'); if (!fs.existsSync(p)) { verdacht = true; return befund('dateien', tx('Dateien der App'), 'fehler', tx('Die Liste der App-Dateien fehlt.'), { tun: d.neuInstallieren, knopf: tx('App-Dateien wiederherstellen') }); }
    const { fehlt, anders } = await dateienVergleichen(path.dirname(d.system), JSON.parse(fs.readFileSync(p, 'utf8')), gruendlich); if (!fehlt.length && !anders.length) return befund('dateien', tx('Dateien der App'), 'ok', gruendlich ? tx('Alle vorhanden und unverändert.') : tx('Alle vorhanden.'));
    verdacht = true; return befund('dateien', tx('Dateien der App'), 'fehler', [fehlt.length && tx`Es fehlen: ${kurzListe(fehlt)}.`, anders.length && tx`Verändert: ${kurzListe(anders)}.`].filter(Boolean).join(' '), { tun: d.neuInstallieren, knopf: tx('App-Dateien wiederherstellen') });
  });
  await sicher('einstellungen', tx('Einstellungen'), async () => {
    const f = falscheWerte(d.einst, d.pruef); if (d.erweitertKaputt?.()) f.push('erweitert');
    return f.length ? befund('einstellungen', tx('Einstellungen'), 'fehler', tx`Unbrauchbare Werte: ${f.join(', ')}.`, { auto: true, tun: () => d.werteZuruecksetzen(f) }) : d.einst0.kaputt ? befund('einstellungen', tx('Einstellungen'), 'hinweis', d.einst0.ausSicherung ? tx('Die Datei war beschädigt. Deine letzte Sicherung wurde geladen.') : tx('Die Datei war beschädigt, es gelten die Standardwerte.')) : befund('einstellungen', tx('Einstellungen'), 'ok');
  });
  await sicher('speicherort', tx('Datenordner'), async () => {
    for (const o of d.ordner) { const p = path.join(o, `probe-${process.pid}.tmp`); try { fs.mkdirSync(o, { recursive: true }); fs.writeFileSync(p, 'x'); fs.rmSync(p); } catch (e) { verdacht = true; return befund('speicherort', tx('Datenordner'), 'fehler', tx`Die App darf hier nicht schreiben (${e.code}): ${o}`); } }
    const g = await d.frei(d.daten); return g < 2 ? befund('speicherort', tx('Datenordner'), 'hinweis', tx`Auf dem Laufwerk sind nur noch ${g.toFixed(1)} GB frei.`) : befund('speicherort', tx('Datenordner'), 'ok', tx`Beschreibbar, ${Math.round(g)} GB frei.`);
  });
  await sicher('gespraeche', tx('Gespräche'), async () => {
    const k = []; let n = 0; for (const f of fs.readdirSync(d.chats)) if (f.endsWith('.json')) { n++; try { const c = JSON.parse(fs.readFileSync(path.join(d.chats, f), 'utf8')); if (!c?.id || !Array.isArray(c.messages)) throw 0; } catch { k.push(f); } }
    return k.length ? befund('gespraeche', tx('Gespräche'), 'fehler', tx`${k.length} von ${n} Gesprächen sind beschädigt.`, { auto: true, tun: () => { const z = path.join(d.daten, 'beschaedigt'); fs.mkdirSync(z, { recursive: true }); for (const f of k) fs.renameSync(path.join(d.chats, f), path.join(z, f)); return tx`${k.length} beschädigte Gespräche nach ${z} verschoben, gelöscht wurde nichts.`; } }) : befund('gespraeche', tx('Gespräche'), 'ok', tx`${n} lesbar.`);
  });
  if (d.update.moeglich()) await sicher('update', tx('Updates'), async () => {
    const v = d.update.versuch(), s = await d.update.serverPruefen(), gut = s.filter(x => x.ok);
    if (!gut.length) { if (/Virenscanner|virus scanner|antivirus|blockiert|blocked/i.test(s[0]?.text || '')) verdacht = true; return befund('update', tx('Updates'), 'fehler', s[0]?.text || tx('Der Update-Server ist nicht erreichbar.'), { tun: d.update.zuruecksetzen, knopf: tx('Zurücksetzen und neu suchen') }); }
    if (v) { verdacht = true; return befund('update', tx('Updates'), 'fehler', tx`Version ${v.version} wurde geladen, aber nicht installiert. Der Update-Server ist erreichbar.`, { tun: d.neuInstallieren, knopf: tx('Update jetzt installieren') }); }
    const letzte = d.update.protokoll().at(-1); if (['fehler', 'verschwunden', 'gesperrt'].includes(letzte?.art) && Date.now() - letzte.zeit < 7 * 864e5) { if (letzte.art !== 'fehler' || /Virenscanner|virus scanner|antivirus/i.test(letzte.text)) verdacht = true; return befund('update', tx('Updates'), 'fehler', tx`Beim letzten Mal: ${letzte.text} Der Server ist jetzt erreichbar.`, { auto: letzte.art === 'fehler', tun: d.update.zuruecksetzen, knopf: tx('Zurücksetzen und neu suchen') }); }
    return befund('update', tx('Updates'), gut.length < s.length ? 'ok' : 'ok', d.neuer(gut[0].version, d.version) ? tx`Version ${gut[0].version} ist verfügbar und wird im Hintergrund geladen.` : tx`Server erreichbar, Version ${d.version} ist aktuell.`);
  });
  await sicher('dienst', tx('Lokale Schnittstelle'), async () => {
    if (await d.dienst.laeuft()) return befund('dienst', tx('Lokale Schnittstelle'), 'ok', tx`Läuft auf Port ${d.dienst.port}.`);
    const b = await portBesetzer(d.dienst.port); return befund('dienst', tx('Lokale Schnittstelle'), 'fehler', b ? tx`Port ${d.dienst.port} ist von ${b.name} belegt. Browser-Erweiterung und Freigaben gehen darum nicht.` : tx('Sie läuft nicht. Browser-Erweiterung und Freigaben gehen darum nicht.'), b ? {} : { auto: true, tun: d.dienst.starten });
  });
  const o = d.strata.ort();
  if (!o || !d.strata.eingerichtet()) neu(befund('modell', tx('Modell-Server'), 'hinweis', tx('Das Modell ist noch nicht eingerichtet.')));
  else if (d.strata.startet()) neu(befund('server', tx('Modell-Server'), 'ok', tx('Startet gerade.')));      // halb geladene Dateien sind jetzt kein Fehler
  else {
    await sicher('engine', tx('Engine'), async () => {
      const py = path.join(o.control, 'python', 'python.exe'), da = [path.join(o.control, 'strata.py'), py].filter(p => !fs.existsSync(p)); if (da.length) { verdacht = true; return befund('engine', tx('Engine'), 'fehler', tx`Es fehlen Teile der Engine: ${kurzListe(da)}.`, o.eigen ? {} : { tun: d.strata.engineNeu, knopf: tx('Engine neu laden') }); }
      const e = d.strata.engineTeile(); if (e.fehlt.length) { verdacht = true; return befund('engine', tx('Engine'), 'fehler', tx`Es fehlen Teile der Engine: ${kurzListe(e.fehlt)}.`, o.eigen ? {} : { tun: d.strata.engineNeu, knopf: tx('Engine neu laden') }); }
      if (gruendlich) { const r = await ruf(py, ['-c', 'print("ok")'], 20000); if (!r.text.includes('ok')) { verdacht = true; return befund('engine', tx('Engine'), 'fehler', tx`Das mitgelieferte Python startet nicht (${r.code || tx('ohne Meldung')}).`, o.eigen ? {} : { tun: d.strata.engineNeu, knopf: tx('Engine neu laden') }); } }
      return befund('engine', tx('Engine'), 'ok', gruendlich ? tx('Vollständig und startet.') : tx('Vollständig.'));
    });
    await sicher('modell', tx('Modelldateien'), async () => { const f = d.strata.modellDateien(); if (!f.length) return befund('modell', tx('Modelldateien'), 'fehler', tx('Die Modelldateien fehlen.'), { tun: d.strata.modellNeu, knopf: tx('Einrichtung öffnen') }); const leer = f.filter(x => x.g < 1e6); return leer.length ? befund('modell', tx('Modelldateien'), 'fehler', tx`Unvollständig: ${kurzListe(leer.map(x => x.p))}.`, { tun: d.strata.modellNeu, knopf: tx('Einrichtung öffnen') }) : befund('modell', tx('Modelldateien'), 'ok', tx`${(f.reduce((s, x) => s + x.g, 0) / 1e9).toFixed(1)} GB vorhanden.`); });
    await sicher('server', tx('Modell-Server'), async () => {
      let g = null; for (let i = 0; i < 3 && !g; i++) { if (i) { if (!await portBesetzer(d.strata.port)) break; await new Promise(r => setTimeout(r, 2000)); } g = await d.strata.gesund(); } if (g) return befund('server', tx('Modell-Server'), 'ok', tx`Läuft mit ${Math.round((g.max_context || 0) / 1024)}K Kontext.`);
      const b = await portBesetzer(d.strata.port); if (b) return befund('server', tx('Modell-Server'), 'fehler', /strata|python/i.test(b.name) ? tx('Der Modell-Server hängt und antwortet nicht.') : tx`Port ${d.strata.port} ist von ${b.name} belegt. Beende dieses Programm, dann startet das Modell.`, /strata|python/i.test(b.name) ? { tun: d.strata.neuStarten, knopf: tx('Modell neu starten') } : {});
      const f = d.strata.letzterFehler(); return f ? befund('server', tx('Modell-Server'), 'fehler', tx`Der letzte Start ist gescheitert: ${f}`, { tun: d.strata.neuStarten, knopf: tx('Modell neu starten') }) : befund('server', tx('Modell-Server'), 'ok', tx('Aus. Er startet, sobald du ihn lädst.'));
    });
  }
  if (d.steuerung.gewuenscht()) await sicher('steuerung', tx('PC-Steuerung'), async () => { if (d.steuerung.da()) return befund('steuerung', tx('PC-Steuerung'), 'ok'); verdacht = true; return befund('steuerung', tx('PC-Steuerung'), 'fehler', tx('Das Hilfsprogramm hand.exe fehlt.'), d.gepackt ? { tun: d.neuInstallieren, knopf: tx('App-Dateien wiederherstellen') } : {}); });
  for (const p of d.plugins()) if (p.an && p.stand === 'fehler') neu(befund('plugin:' + p.id, tx`Plugin ${p.name}`, 'fehler', p.fehler || tx('Nicht verbunden.'), { auto: true, tun: () => d.pluginVerbinden(p.id) }));
  if (d.tresorKaputt()) neu(befund('tresor', tx('Gespeicherte Schlüssel'), 'hinweis', tx('Windows kann gespeicherte Schlüssel nicht mehr entschlüsseln. Trag sie in den Einstellungen neu ein.')));
  const c = await d.cpu(); if (c?.gebremst) neu(befund('cpu', tx('CPU-Leistung'), 'hinweis', c.max < 100 ? tx`Windows bremst deine CPU auf ${c.max} %. Qwen schreibt dadurch langsamer.` : tx('Der CPU-Boost ist ausgeschaltet.'), { tun: d.cpuVoll, knopf: tx('Volle Leistung') }));
  if (verdacht || gruendlich) { const v = await virenscanner(), fremd = v.filter(x => !/^(windows|microsoft) defender/i.test(x)), name = fremd[0] || v[0]; if (verdacht) neu(befund('virenscanner', tx('Virenscanner'), 'hinweis', tx`${name || tx('Dein Virenscanner')} hat vermutlich etwas entfernt oder blockiert. Stell es dort aus der Quarantäne wieder her und lege Ausnahmen für diese Ordner an, sonst passiert es wieder. Die App ändert daran selbst nichts.`, { ordner: d.ausnahmen() })); else if (name) neu(befund('virenscanner', tx('Virenscanner'), 'ok', tx`${v.join(', ')}. Keine Anzeichen für blockierte Dateien.`)); }
  return l;
}
// Behebt der Reihe nach. nurAuto: nur, was ohne Rueckfrage erlaubt ist. Gibt [{ id, name, ok, text }] zurueck
export async function beheben(l, { nurAuto = false, nur = null, melden = () => {} } = {}) {
  const e = [], getan = new Set();
  for (const b of l) { if (!b.tun || b.stand === 'ok' || (nurAuto && !b.auto) || (nur && b.id !== nur) || (!nur && b.stand === 'hinweis')) continue; if (getan.has(b.tun)) continue; getan.add(b.tun);
    melden(b); try { e.push({ id: b.id, name: b.name, ok: true, text: String(await b.tun() || tx('Erledigt.')) }); } catch (x) { e.push({ id: b.id, name: b.name, ok: false, text: x.message }); } }
  return e;
}
// Bericht zum Weitergeben, ohne Namen und Pfade des Nutzers
export function bericht(l, kopf = [], anhang = []) {
  const heim = os.homedir(), wer = os.userInfo().username, sauber = t => String(t).replaceAll(heim, '%USERPROFILE%').replaceAll(heim.replaceAll('\\', '/'), '%USERPROFILE%').replace(new RegExp(`(?<![\\w])${wer.replace(/[^\w-]/g, '.')}(?![\\w])`, 'gi'), '<name>');
  return sauber([...kopf, '', ...l.map(b => `[${b.stand === 'ok' ? 'OK' : b.stand === 'fehler' ? 'FEHLER' : 'HINWEIS'}] ${b.name}: ${b.text || '-'}`), ...(anhang.length ? ['', ...anhang] : [])].join('\n'));
}
