// Arnolds Harness: Hauptprozess (Fenster, Tray, Meldungen, Verbindung zwischen Oberflaeche und Agent)
import { tx, sprache } from './kern/sprache.mjs';
import { app, BrowserWindow, Tray, Menu, Notification, ipcMain, dialog, shell, protocol, net, nativeImage, nativeTheme, clipboard, globalShortcut, screen, desktopCapturer } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawn } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { APP, SYSTEM, DATEN, GEPACKT, BILDER, SICHERUNG, ANHAENGE, CHATS, ACODE, einst, einstSpeichern, imOrdner } from './kern/konfig.mjs';
import { gesundheit } from './kern/modell.mjs';
import * as A from './kern/agent.mjs';
import * as S from './kern/strata.mjs';
import * as U from './kern/update.mjs';
import { rueckgaengig, hintergrundBeenden, modellHaken } from './kern/werkzeuge.mjs';
import { browser, schnittstelle, kopplungscode } from './kern/browser.mjs';
import { whatsapp } from './kern/whatsapp.mjs';
import { anhang } from './kern/dateien.mjs';
import { projektRegeln } from './kern/prompt.mjs';
import { MODI } from './kern/freigabe.mjs';
import * as skills from './kern/skills.mjs';
import * as mcp from './kern/mcp.mjs';
import * as mail from './kern/postfach.mjs';
import * as suche from './kern/suche.mjs';
import * as tresor from './kern/tresor.mjs';
import * as anbieter from './kern/anbieter.mjs';
import * as K from './kern/klickmodell.mjs';
import * as IB from './kern/innenbrowser.mjs';
import * as C from './kern/computer.mjs';

app.setPath('userData', path.join(DATEN, 'electron'));        // alles an einem Ort
app.setAppUserModelId('Qwen.Lokal');                          // interne Kennung bleibt die alte: daran haengen Updates und angeheftete Symbole
// Gemessen: ohne Grafikbeschleunigung 75-80 statt rund 135-150 MB RAM und weniger CPU-Last. Beides braucht das Modell.
app.disableHardwareAcceleration();
if (!app.requestSingleInstanceLock()) app.exit(0);
protocol.registerSchemesAsPrivileged([{ scheme: 'bild', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);

let fenster = null, tray = null, beenden = false, server = { an: false, startet: false }, taste = Date.now();
const ICON = path.join(APP, 'ui', 'icon.png');
const sende = (kanal, ...d) => { if (fenster && !fenster.isDestroyed()) fenster.webContents.send(kanal, ...d); };
// Windows nimmt Name und Symbol fuer Benachrichtigungen aus der Startmenue-Verknuepfung mit unserer Kennung.
// Aus dem Quellcode gestartet legt Electron dort "Electron.lnk" an. Die ersetzen wir, aber nie eine Verknuepfung des Setups.
function startmenue() {
  if (GEPACKT || process.env.QWEN_APP_DATEN) return;
  const dir = path.join(app.getPath('appData'), 'Microsoft', 'Windows', 'Start Menu', 'Programs'), neu = path.join(dir, 'Arnolds Harness.lnk'), alt = path.join(dir, 'Electron.lnk');
  const ziel = f => { try { return shell.readShortcutLink(f).target; } catch { return null; } }, gleich = t => !!t && path.resolve(t).toLowerCase() === process.execPath.toLowerCase();
  try {
    if (fs.existsSync(neu) && !gleich(ziel(neu))) return;
    shell.writeShortcutLink(neu, fs.existsSync(neu) ? 'replace' : 'create', { target: process.execPath, args: `"${APP}"`, cwd: APP, icon: path.join(APP, 'ui', 'icon.ico'), iconIndex: 0, appUserModelId: 'Qwen.Lokal', description: 'Arnolds Harness' });
    if (gleich(ziel(alt))) fs.unlinkSync(alt);
  } catch {}
}
const imBlick = () => !!fenster && fenster.isVisible() && fenster.isFocused();

function fensterAuf() {
  if (fenster) { if (fenster.isMinimized()) fenster.restore(); fenster.show(); fenster.focus(); return; }
  fenster = new BrowserWindow({ width: einst.breite, height: einst.hoehe, minWidth: 720, minHeight: 480, title: 'Arnolds Harness', icon: ICON, backgroundColor: '#14232a', show: false,
    titleBarStyle: 'hidden', titleBarOverlay: { color: '#00000000', symbolColor: '#93aaad', height: 44 },
    webPreferences: { preload: path.join(APP, 'preload.cjs'), contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false, backgroundThrottling: true } });
  fenster.setMenu(null);
  IB.einrichten(fenster, d => sende('innen', d));
  laden();
  fenster.webContents.on('did-finish-load', () => fenster?.webContents.setZoomFactor(einst.schrift / 100));
  fenster.once('ready-to-show', () => fenster.show());
  fenster.on('resize', () => { if (!fenster.isMaximized()) [einst.breite, einst.hoehe] = fenster.getSize(); });
  // Schliessen heisst: Oberflaeche weg (spart RAM), der Agent arbeitet im Tray weiter
  fenster.on('closed', () => { fenster = null; IB.weg(); einstSpeichern(); if (!beenden && !einst.trayHinweis) { einst.trayHinweis = true; einstSpeichern(); hinweis(tx('Arnolds Harness läuft weiter'), tx('Du findest es neben der Uhr. Rechtsklick beendet es ganz.')); } });
  fenster.webContents.setWindowOpenHandler(({ url }) => { extern(url); return { action: 'deny' }; });
  fenster.webContents.on('will-navigate', (e, url) => { e.preventDefault(); extern(url); });
  fenster.webContents.on('before-input-event', (e, i) => { if (i.type === 'keyDown' && i.key === 'F12') fenster.webContents.toggleDevTools(); });
}
const laden = () => fenster.loadFile(path.join(APP, 'ui', 'index.html'), { query: { sprache: sprache() } });
const extern = url => { if (/^https?:\/\//i.test(url)) shell.openExternal(url); };
function hinweis(titel, text, chatId) {
  if (!einst.meldungen) return;
  const n = new Notification({ title: titel, body: text.slice(0, 220), icon: ICON });
  n.on('click', () => { fensterAuf(); if (chatId) { if (fenster.webContents.isLoading()) fenster.webContents.once('did-finish-load', () => setTimeout(() => sende('oeffne', chatId), 300)); else sende('oeffne', chatId); } });
  n.show();
}

// ---------- Server ----------
async function serverPruefen() {
  const g = await gesundheit(), an = !!g;
  if (g?.max_context) A.agent.maxKontext = g.max_context;
  const geaendert = an !== server.an || (an && server.startet);
  server = { an, startet: !an && laeuftStart(), seit: server.seit, kontext: g?.max_context || 0, eingerichtet: S.eingerichtet() };
  if (an) { if (S.lage.art !== 'an' && !laeuftStart() && S.lage.art !== 'stoppt') S.lage.art = 'an'; S.logLesen(); } else if (S.lage.art === 'an') S.lage.art = 'aus';
  if (geaendert) { if (an && server.seit && !imBlick()) hinweis(tx('Server ist bereit'), tx('Du kannst loslegen.')); if (an) server.seit = 0; }
  const wa = await whatsapp.stand();
  const neu = { server: { ...server, lage: S.lage }, browser: browser.verbunden, whatsapp: wa, plugins: pluginStand() };
  const t = JSON.stringify(neu); if (t !== serverPruefen.alt) { serverPruefen.alt = t; sende('verbindungen', neu); trayText(); }
  return neu;
}
(function uhr() { setTimeout(async () => { try { await serverPruefen(); } catch {} uhr(); }, fenster?.isVisible() || server.startet ? 3000 : 12000); })();
browser.geaendert = () => serverPruefen().catch(() => {});
browser.innen = IB; IB.aufmachenSetzen(() => fensterAuf());      // der eingebaute Browser ist immer da, auch wenn das Fenster gerade zu ist
function pluginStand() { const l = mcp.liste().filter(x => x.an); return { zahl: l.length, an: l.filter(x => x.stand === 'an').length, fehler: l.filter(x => ['fehler', 'anmelden'].includes(x.stand)).length }; }
let mcpUhr; mcp.beiAenderung(() => { clearTimeout(mcpUhr); mcpUhr = setTimeout(() => { sende('erweitert'); serverPruefen().catch(() => {}); }, 150); });

// Der Server laeuft ohne eigenes Fenster; was er gerade tut, zeigt die App
S.beiAenderung(l => { sende('server_lage', l); if (l.art !== S.beiAenderung.alt) { S.beiAenderung.alt = l.art; serverPruefen().catch(() => {}); } });
function serverStarten({ ctx, tief, modell }) {
  if (server.an || laeuftStart()) return;
  if (S.kontextOk(ctx)) einst.ctx = ctx; einst.tiefTrim = !!tief; einstSpeichern();
  if (!S.eingerichtet()) { fensterAuf(); sende('server_frage'); return; }
  server.seit = Date.now();
  S.starten({ tief: !!tief, zusatz: (process.env.QWEN_START_ZUSATZ || '').split(' ').filter(Boolean) }).catch(e => { if (!imBlick()) hinweis(tx('Der Server ist nicht gestartet'), e.message); });
}
let hwZuletzt = null;
const laeuftStart = () => ['laedt', 'raeumt', 'startet'].includes(S.lage.art);
async function serverStoppen() {
  const l = A.laufende(); if (l.length && fenster) { const { response } = await dialog.showMessageBox(fenster, { type: 'warning', message: tx('Qwen arbeitet gerade'), detail: tx('Wenn der Server jetzt endet, bricht die laufende Aufgabe ab. Das Gespräch bleibt erhalten.'), buttons: [tx('Trotzdem beenden'), tx('Weiterlaufen lassen')], defaultId: 1, cancelId: 1, noLink: true }); if (response) return; }
  l.forEach(x => A.stoppen(x.chat.id)); await S.stoppen(); serverPruefen();
}

// ---------- Agent -> Oberflaeche, Meldungen, WhatsApp ----------
A.agent.melden = (chat, e) => sende('ereignis', chat, e);

// ---------- Computer-Steuerung: Hinweisleiste, Not-Stopp, Fenster aus dem Weg ----------
const NOTSTOPP = 'Control+Alt+End';
// Bei Freunden ist die PC-Steuerung erst an, wenn sie jemand selbst einschaltet (Bitdefender stufte hand.exe in 1.4.0 als Virus ein)
if (einst.computer === undefined && !S.eigenerPc) { einst.computer = false; einstSpeichern(); }
const steuer = { aktiv: false, verkleinert: false, leiste: null };
function leisteZeigen(text) {
  if (!steuer.leiste || steuer.leiste.isDestroyed()) {
    const l = steuer.leiste = new BrowserWindow({ width: 560, height: 46, frame: false, transparent: true, alwaysOnTop: true, skipTaskbar: true, focusable: false, resizable: false, show: false, hasShadow: false,
      webPreferences: { sandbox: true, contextIsolation: true, javascript: true } });
    l.setIgnoreMouseEvents(true); l.setContentProtection(true); l.setAlwaysOnTop(true, 'screen-saver');   // nicht im Bildschirmfoto, nicht anklickbar
    const html = `<!doctype html><meta charset="utf-8"><body style="margin:0;font:600 13.5px 'Segoe UI',sans-serif;display:flex;justify-content:center"><div style="background:rgba(24,34,38,.94);color:#f3f6f6;border:1px solid #e8a23a;border-radius:10px;padding:8px 14px;display:flex;gap:10px;align-items:center;white-space:nowrap;max-width:530px;overflow:hidden"><span style="width:9px;height:9px;border-radius:50%;background:#e8a23a;flex:none"></span><span id="t" style="overflow:hidden;text-overflow:ellipsis"></span></div>`;
    l.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html));
  }
  const a = screen.getPrimaryDisplay().workArea; steuer.leiste.setBounds({ x: Math.round(a.x + a.width / 2 - 280), y: a.y + 8, width: 560, height: 46 });
  const setzen = () => steuer.leiste?.webContents.executeJavaScript(`document.getElementById('t').textContent = ${JSON.stringify(text)}`).catch(() => {});
  steuer.leiste.webContents.isLoading() ? steuer.leiste.webContents.once('did-finish-load', setzen) : setzen();
  steuer.leiste.showInactive();
}
function zurueckholen() { if (steuer.verkleinert && fenster && !fenster.isDestroyed()) { fenster.restore(); fenster.show(); } steuer.verkleinert = false; }
// Bei jeder Aktion: steht das App-Fenster (wieder) im Weg, kommt es weg. Rueckgabe true = gerade verkleinert
// Esc gehoert waehrend der Steuerung der App (globale Taste). So muss hand.exe keine Tasten abfragen.
const escAn = () => { try { if (!globalShortcut.isRegistered('Escape')) globalShortcut.register('Escape', () => C.notEsc()); } catch { } };
const escAus = () => { try { globalShortcut.unregister('Escape'); } catch { } };
C.haken.escFrei = frei => { if (!steuer.aktiv) return; frei ? escAus() : escAn(); };   // das Modell drueckt selbst Esc
C.haken.beginnt = () => {
  if (!steuer.aktiv) { steuer.aktiv = true; try { globalShortcut.register(NOTSTOPP, () => C.notEsc()); } catch { } escAn(); leisteZeigen(tx('Qwen steuert den PC · Esc beendet')); }
  if (einst.computerVerkleinern !== false && fenster && !fenster.isDestroyed() && fenster.isVisible() && !fenster.isMinimized() && !A.laufende().some(l => l.offen)) { fenster.minimize(); steuer.verkleinert = true; return true; }
  return false;
};
// Esc oder Strg+Alt+Ende (ueber C.notEsc): alles anhalten, Fenster zurueck
C.haken.notstopp = () => { escAus(); A.laufende().forEach(x => A.stoppen(x.chat.id)); if (steuer.aktiv) { leisteZeigen(tx('Angehalten.')); setTimeout(() => { if (!steuer.aktiv) steuer.leiste?.hide(); }, 1500); } zurueckholen(); };
C.haken.zeigt = t => { if (steuer.aktiv) leisteZeigen(tx`Qwen: ${t} · Esc beendet`); };
C.haken.endet = () => {
  if (!steuer.aktiv) return; steuer.aktiv = false;
  try { globalShortcut.unregister(NOTSTOPP); } catch { } escAus();
  steuer.leiste?.hide(); zurueckholen();
  fotosAus();
};
// Bildschirme in echten Pixeln (so rechnet hand.exe) und Fotos ueber Electron
const physisch = () => screen.getAllDisplays().map(d => { const r = process.platform === 'win32' ? screen.dipToScreenRect(null, d.bounds) : d.bounds;   // Groesse aus scaleFactor: dipToScreenRect rundet ungenau
  return { d, r: { x: r.x, y: r.y, width: Math.round(d.size.width * d.scaleFactor), height: Math.round(d.size.height * d.scaleFactor) } }; });
C.haken.bildschirme = async () => { const haupt = screen.getPrimaryDisplay().id; return physisch().map(({ d, r }, i) => ({ nr: i + 1, x: r.x, y: r.y, w: r.width, h: r.height, haupt: d.id === haupt })); };
// Fotos: waehrend der Steuerung laeuft je Bildschirm ein Bildschirm-Video in einem unsichtbaren Fenster (wie beim Teilen in Teams).
// Ein Bild daraus dauert unter 0,2 s; desktopCapturer.getSources mit Vorschaubild braucht jedes Mal ~1,8 s.
const fotos = { fenster: null, an: new Set() };
async function fotoFenster() {
  if (fotos.fenster && !fotos.fenster.isDestroyed()) return fotos.fenster;
  const w = fotos.fenster = new BrowserWindow({ show: false, width: 200, height: 100, webPreferences: { sandbox: true, contextIsolation: true, backgroundThrottling: false, partition: 'fotos' } });
  await w.loadFile(path.join(APP, 'ui', 'fotos.html'));   // Datei statt data:, sonst fehlt navigator.mediaDevices
  await w.webContents.executeJavaScript(`
    window.strom = {};
    window.starten = async (nr, quelle) => {
      const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { mandatory: { chromeMediaSource: 'desktop', chromeMediaSourceId: quelle, maxWidth: 8192, maxHeight: 8192, maxFrameRate: 10 } } });
      const v = document.createElement('video'); v.muted = true; v.srcObject = s; await v.play();
      for (let i = 0; i < 50 && !v.videoWidth; i++) await new Promise(r => setTimeout(r, 40));
      strom[nr] = { s, v }; return [v.videoWidth, v.videoHeight];
    };
    window.knipsen = async (nr, sx, sy, sw, sh, zw, zh, zeiger) => {
      const { v } = strom[nr];   // nicht auf ein neues Bild warten: ruhige Bildschirme liefern keins
      const c = new OffscreenCanvas(zw, zh), g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
      const k = v.videoWidth; g.drawImage(v, sx * k, sy * k, sw * k, sh * k, 0, 0, zw, zh);
      if (zeiger) { const [px, py] = zeiger, P = [[0, 0], [0, 16], [4.5, 12], [8, 19], [10.5, 18], [7, 11], [12, 11]];
        g.beginPath(); P.forEach(([a, b], i) => i ? g.lineTo(px + a, py + b) : g.moveTo(px + a, py + b)); g.closePath(); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 1.4; g.strokeStyle = '#000'; g.stroke(); }
      const b = await c.convertToBlob({ type: 'image/png' }); return new Uint8Array(await b.arrayBuffer());
    };
    window.stoppen = () => { for (const k in strom) strom[k].s.getTracks().forEach(t => t.stop()); window.strom = {}; };
    true`);
  return w;
}
function fotosAus() { fotos.an.clear(); if (fotos.fenster && !fotos.fenster.isDestroyed()) fotos.fenster.destroy(); fotos.fenster = null; }
C.haken.foto = async ({ x, y, w, h, breite, hoehe, vergroessern = 1, datei }) => {
  const l = physisch(), ziel = l.find(({ r }) => x >= r.x && y >= r.y && x < r.x + r.width && y < r.y + r.height) || l[0], nr = l.indexOf(ziel);
  const fw = await fotoFenster(), wc = fw.webContents;
  if (!fotos.an.has(nr)) {
    const quellen = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: 0, height: 0 } });
    const q = quellen.find(s => s.display_id === String(ziel.d.id)) || quellen[nr] || quellen[0];
    if (!q) throw new Error(tx('Bildschirmfoto ging nicht.'));
    await wc.executeJavaScript(`starten(${nr}, ${JSON.stringify(q.id)})`); fotos.an.add(nr);
  }
  const f = Math.min(Math.max(1, Math.min(4, vergroessern)), Math.min(breite / w, hoehe / h));
  const zw = Math.max(1, Math.round(w * f)), zh = Math.max(1, Math.round(h * f));
  const c = process.platform === 'win32' ? screen.dipToScreenPoint(screen.getCursorScreenPoint()) : screen.getCursorScreenPoint();
  const zeiger = c.x >= x && c.y >= y && c.x < x + w && c.y < y + h ? [(c.x - x) * f, (c.y - y) * f] : null;
  const rel = v => v / ziel.r.width;   // Anteil der Bildschirmbreite: passt fuer jede Videogroesse
  const png = await wc.executeJavaScript(`knipsen(${nr}, ${rel(x - ziel.r.x)}, ${rel(y - ziel.r.y)}, ${rel(w)}, ${rel(h)}, ${zw}, ${zh}, ${JSON.stringify(zeiger)})`);
  fs.writeFileSync(datei, Buffer.from(png));
  return { w: zw, h: zh, faktor: f };
};
// Werkzeug Entladen: Qwen gibt Grafikkarte und RAM frei, solange ein grosses Programm laeuft, und kommt danach mit denselben Einstellungen zurueck
modellHaken.entladen = async chat => {
  if (chat.modell && chat.modell !== anbieter.STRATA) return { weg: false, grund: tx('Dieses Modell läuft nicht auf der Grafikkarte, es bleibt geladen.') };
  if (S.lage.art !== 'an') return { weg: false, grund: tx('Qwen war nicht geladen.') };
  if (A.laufende().length > 1) return { fehler: tx('Ein anderes Gespräch arbeitet gerade mit Qwen. Entladen geht erst, wenn nur dieses läuft.') };
  K.stoppen(); await S.stoppen(); serverPruefen().catch(() => {});
  return { weg: true, laden: async () => { try { await S.starten({ tief: false }); } catch (e) { hinweis(tx('Qwen ist nach dem Entladen nicht wieder gestartet'), e.message); throw e; } finally { serverPruefen().catch(() => {}); } } };
};
// Qwen neu starten, wenn Strata festhaengt (z.B. nimmt keine Bilder mehr an). Ruft agent.mjs einmal pro Lauf auf.
modellHaken.neustarten = async () => {
  if (S.lage.art !== 'an') return false;
  K.stoppen(); await S.stoppen();
  try { await S.starten({ tief: false }); return true; } catch (e) { hinweis(tx('Qwen ist nach dem Neustart nicht wieder gestartet'), e.message); return false; } finally { serverPruefen().catch(() => {}); }
};
if (process.env.QWEN_TESTHAKEN) globalThis.testHaken = { C, A };   // nur fuer Tests von aussen
const unterwegs = lauf => whatsapp.fern || lauf.von === 'whatsapp';
A.agent.frage = (lauf, f) => {
  if (steuer.aktiv) zurueckholen();                           // eine Frage muss man sehen koennen
  const text = f.typ === 'frage' ? `${f.frage}${f.optionen?.length ? '\n' + f.optionen.map((o, i) => `${i + 1}. ${o}`).join('\n') : ''}`
    : tx`Freigabe nötig: ${f.grund}\n${f.werkzeug}: ${(f.input.command || f.input.file_path || f.input.url || f.element || f.vorschau || JSON.stringify(f.input)).slice(0, 600)}\n\n${f.felder?.length ? tx('Dafür braucht es geheime Angaben. Das geht nur am PC.') : tx('Antworte mit ja oder nein, oder schreib, was ich stattdessen tun soll.')}`;
  if (unterwegs(lauf)) whatsapp.senden(`❓ ${text}`).catch(() => {});
  if (!imBlick()) { hinweis(f.typ === 'frage' ? tx('Qwen hat eine Frage') : tx('Qwen braucht deine Freigabe'), f.typ === 'frage' ? f.frage : f.grund, lauf.chat.id); fenster?.flashFrame(true); }
};
A.agent.fertig = (lauf, ende, dauer) => {
  trayText(); const c = lauf.chat;
  if (ende.art === 'gestoppt') { if (lauf.von === 'whatsapp') whatsapp.senden(tx('Gestoppt.')).catch(() => {}); return; }
  const letzte = c.messages.at(-1), text = ende.art === 'fertig' ? (letzte?.content || []).filter?.(b => b.type === 'text').map(b => b.text).join('\n') || '' : ende.text;
  const bilder = [...text.matchAll(/^\s*SENDEBILD:\s*(.+?)\s*$/gim)].map(m => m[1].replace(/^["'`]|["'`]$/g, ''));
  const rein = text.replace(/^\s*SENDEBILD:.*$/gim, '').trim();
  // WhatsApp: immer wenn die Aufgabe von dort kam oder /weg an ist, sonst nur, wenn du gerade nicht auf das Fenster schaust
  if (unterwegs(lauf) || (einst.waMeldung === 'weg' && !imBlick() && dauer > 60000)) whatsapp.senden(`${ende.art === 'fertig' ? '✅' : '⚠️'} ${rein.slice(0, 3000) || tx('Fertig.')}\n\n_(${Math.round(dauer / 1000)} s, ${c.titel})_`, bilder.filter(b => fs.existsSync(b))).catch(() => {});
  if (!imBlick()) { c.neues = true; A.speichern(c); hinweis(ende.art === 'fertig' ? tx('Fertig: ') + c.titel : tx('Angehalten: ') + c.titel, rein || tx('Fertig.'), c.id); }
};

// Nachricht aus der WhatsApp-Gruppe. Rueckgabe: { antwort } wird dort sofort angezeigt
async function vonWhatsapp({ text = '', bild }) {
  text = String(text).trim();
  const bilder = bild && imOrdner(bild, path.join(SYSTEM, 'whatsapp', 'eingang')) ? [bild] : [];
  if (text.startsWith('/')) {
    const [cmd, ...r] = text.split(/\s+/), rest = r.join(' ');
    if (cmd === '/neu') { const c = A.neu({ modus: 'mittel' }); einst.waChat = c.id; einstSpeichern(); sende('liste'); return { antwort: tx('Neues Gespräch in der App gestartet.') }; }
    if (cmd === '/ordner') { if (!rest || !fs.existsSync(rest) || !fs.statSync(rest).isDirectory()) return { antwort: tx('Ordner nicht gefunden: ') + rest }; const c = A.neu({ ordner: rest, modus: 'mittel' }); einst.waChat = c.id; einstSpeichern(); sende('liste'); return { antwort: tx`Neues Gespräch in ${rest}.` }; }
    if (cmd === '/stopp' || cmd === '/stop') { const l = A.laufende(); l.forEach(x => A.stoppen(x.chat.id)); return { antwort: l.length ? tx('Wird gestoppt.') : tx('Es läuft nichts.') }; }
    if (cmd === '/status') { const l = A.laufende(); return { antwort: tx`Server: ${server.an ? tx('läuft') : 'aus'}\nUnterwegs-Modus: ${whatsapp.fern ? 'an' : 'aus'}\nBrowser: ${browser.verbunden ? 'verbunden' : tx('nicht verbunden')}\n${l.length ? tx('Arbeitet an: ') + l.map(x => x.chat.titel).join(', ') : tx('Gerade keine Aufgabe.')}` }; }
    return { antwort: tx('Befehle: /weg, /da, /status, /neu, /ordner <Pfad>, /stopp. Alles andere geht an den Agenten, auch während er arbeitet.') };
  }
  const f = A.offeneFrage();
  if (f && !bilder.length) {
    const a = f.offen.anzeige;
    if (a.typ === 'freigabe' && a.felder?.length && !/^\s*(nein|n|no)\b/i.test(text)) return { antwort: tx('Das Plugin braucht geheime Angaben, die du am PC einträgst. Mit „nein“ lehnst du ab.') };
    if (a.typ === 'freigabe') { const ja = /^\s*(ja|j|yes|y|ok|okay|klar|mach|erlaubt)\b[\s.!]*$/i.test(text), nein = /^\s*(nein|n|no|stopp?|nicht)\b[\s.!]*$/i.test(text); f.offen.antworten({ ja, text: ja || nein ? '' : text }); return { antwort: ja ? tx('👍 Freigegeben.') : tx('👌 Nicht ausgeführt.') }; }
    const n = /^\s*(\d)\s*$/.exec(text); f.offen.antworten({ text: n && a.optionen?.[n[1] - 1] || text }); return { antwort: '👍' };
  }
  if (!server.an && !(await gesundheit())) { hinweis(tx('Nachricht per WhatsApp'), tx('Der Server ist aus. Soll ich ihn starten?')); fensterAuf(); setTimeout(() => sende('server_frage'), 800); return { antwort: tx('Der Qwen-Server ist aus. Am PC ist jetzt die Frage offen, ob er starten soll.') }; }
  const l = A.laufende()[0]; let id = l?.chat.id || einst.waChat;
  try { if (id) A.holen(id); } catch { id = null; }
  if (!id) { id = A.neu({ modus: 'mittel' }).id; }
  einst.waChat = id; einstSpeichern(); sende('liste');
  const r = A.senden(id, { text, bilder, von: 'whatsapp' });
  return { antwort: r.art === 'eingereiht' ? tx('📥 Kommt beim nächsten Schritt dran.') : null };
}

// ---------- Oberflaeche -> Hauptprozess ----------
const brauchtStrata = id => { try { const m = A.holen(id).modell; return !m || m === anbieter.STRATA || !anbieter.gueltig(m); } catch { return true; } };
const rufe = {
  anfang: async () => ({ chats: A.liste(), einst: oeffentlich(), verbindungen: await serverPruefen(), erweiterung: path.join(SYSTEM, 'browser-erweiterung'), eigen: S.eigenerPc }),
  liste: () => A.liste(),
  oeffnen: id => { const c = A.holen(id); if (c.neues) { c.neues = false; const g = c.geaendert; A.speichern(c); c.geaendert = g; } return A.ansicht(c); },
  neu: o => A.ansicht(A.neu({ ordner: o?.ordner && einst.zuletzt.includes(o.ordner) ? o.ordner : null })),
  loeschen: async id => { const { response } = await dialog.showMessageBox(fenster, { type: 'warning', message: tx('Gespräch löschen?'), detail: tx('Verlauf, Bilder und Sicherungen dieses Gesprächs werden endgültig gelöscht. Dateien im Projektordner bleiben.'), buttons: [tx('Löschen'), tx('Abbrechen')], defaultId: 1, cancelId: 1, noLink: true }); if (response === 0) A.loeschen(id); return response === 0; },
  setzen: (id, w) => { const r = A.setzen(id, { titel: w.titel, modus: w.modus, denken: w.denken, ultra: w.ultra, modell: typeof w.modell === 'string' ? w.modell : undefined }); einstSpeichern(); return r; },
  senden: async (id, d) => { if (brauchtStrata(id) && !server.an && !(await gesundheit())) return { art: 'server_aus' }; const dateien = await Promise.all((d.dateien || []).filter(p => typeof p === 'string' && fs.existsSync(p) && fs.statSync(p).isFile()).slice(0, 10).map(p => anhang(p, path.join(ANHAENGE, id)))); return A.senden(id, { text: String(d.text || ''), bilder: (d.bilder || []).filter(b => typeof b === 'string').slice(0, 6), dateien }); },
  weiter: async id => { if (brauchtStrata(id) && !(await gesundheit())) return { art: 'server_aus' }; A.weiter(id); },
  stoppen: id => A.stoppen(id),
  antworten: (id, frage, a) => A.antworten(id, frage, { ja: !!a.ja, merken: !!a.merken, text: String(a.text || ''), felder: Object.fromEntries(Object.entries(a.felder || {}).map(([k, v]) => [k, String(v)])) }),
  zusammenfassen: id => A.jetztZusammenfassen(id),
  ordnerWaehlen: async id => {
    const r = await dialog.showOpenDialog(fenster, { title: tx('Projektordner wählen'), properties: ['openDirectory', 'createDirectory'], defaultPath: einst.zuletzt[0] });
    if (r.canceled) return null; const o = r.filePaths[0];
    einst.zuletzt = [o, ...einst.zuletzt.filter(x => x !== o)].slice(0, 8); einstSpeichern();
    return { ordner: o, zuletzt: einst.zuletzt, chat: id ? A.setzen(id, { ordner: o }) : null };
  },
  dateienWaehlen: async () => { const r = await dialog.showOpenDialog(fenster, { title: tx('Dateien anhängen'), properties: ['openFile', 'multiSelections'] }); return r.canceled ? [] : r.filePaths.map(p => !/\.(png|jpe?g)$/i.test(p) ? { pfad: p, name: path.basename(p) } : ({ pfad: p, name: path.basename(p), vorschau: nativeImage.createFromPath(p).resize({ height: 120 }).toDataURL() })); },
  ordnerZeigen: id => shell.openPath(A.holen(id).ordner),
  dateiZeigen: (id, p) => { const c = A.holen(id); shell.showItemInFolder(path.resolve(c.ordner, p)); },
  rueckgaengig: (id, toolId) => {
    const c = A.holen(id), b = [...c.archiv, ...c.messages].flatMap(m => Array.isArray(m.content) ? m.content : []).find(x => x.type === 'tool_result' && x.tool_use_id === toolId);
    if (!b?._ui?.sicherung || b._ui.zurueck) return false; rueckgaengig(id, b._ui.sicherung); b._ui.zurueck = true;
    if (!A.laufVon(id)) c.messages.push({ role: 'user', content: [{ type: 'text', text: tx`[Info: Der Nutzer hat deine Aenderung an ${b._ui.sicherung.datei} rueckgaengig gemacht.]` }], _versteckt: true });
    A.speichern(c); return true;
  },
  serverStart: o => serverStarten(o || {}),
  serverStopp: () => serverStoppen(),
  // Einrichtung: was steckt im PC, welches Modell passt, wo ist Platz
  hardware: async name => {                                    // mit Namen: nur andere Karte gewaehlt, die Abfrage dauert Sekunden
    let hw = name && hwZuletzt, aktiv = [];
    if (!hw) {
      try { aktiv = (await app.getGPUInfo('basic')).gpuDevice || []; } catch {}
      hw = await S.hardware(process.env.QWEN_HW_TEST ? [] : aktiv); if (process.env.QWEN_HW_TEST) Object.assign(hw, JSON.parse(process.env.QWEN_HW_TEST));
      hwZuletzt = hw;
    }
    const gewollt = name || einst.strata?.karte; hw.karte = hw.karten?.find(k => k.geht && k.name === gewollt) || hw.karte;
    const o = S.ort(), ordner = o?.ordner || await S.vorschlag(); return { hw, modelle: S.modelle(hw), ordner, frei: await S.frei(ordner), modell: o?.modell || null, eigen: S.eigenerPc };
  },
  modellOrdner: async () => { const r = await dialog.showOpenDialog(fenster, { title: tx('Wo soll das Modell liegen?'), properties: ['openDirectory', 'createDirectory'] }); if (r.canceled) return null; const o = fs.readdirSync(r.filePaths[0]).length ? path.join(r.filePaths[0], 'Arnolds Harness Modell') : r.filePaths[0]; return { ordner: o, frei: await S.frei(o) }; },
  einrichten: async o => { if (server.an) await S.stoppen(); server.seit = Date.now(); S.einrichten({ ordner: String(o.ordner), modell: String(o.modell), marke: o.marke, karte: String(o.karte || ''), ctx: S.kontextOk(o.ctx) ? o.ctx : '128k' }).catch(e => sende('server_lage', { ...S.lage, art: 'fehler', text: e.message })); },
  serverProtokoll: () => S.letzteZeilen(),
  update: () => ({ ...U.update, jetzt: U.version, moeglich: U.moeglich() }),
  updatePruefen: async () => ({ ...(await U.pruefen()), jetzt: U.version, moeglich: U.moeglich() }),
  // Werkzeuge und Anweisungen stehen ab dem Start fest. Ist kein Modell geladen, startet die App dafuer neu, sonst wechselt erst nur die Oberflaeche
  sprache: w => {
    if (!['de', 'en'].includes(w)) return null; const vorher = sprache(); einst.sprache = w; einstSpeichern(); if (w === vorher) return 'gleich';
    if (server.an || server.startet || A.laufende().length) { laden(); trayText(); return 'neu geladen'; }
    if (U.update.art === 'bereit') neustart = true; else app.relaunch(); beenden = true; app.quit(); return 'neustart';
  },
  updateEinspielen: () => { if (A.laufende().length) return 'arbeitet'; neustart = true; beenden = true; app.quit(); },
  // Browser lassen ihre Erweiterungsseite nicht von aussen oeffnen. Darum: Browser mit leerem Tab starten, die Adresse liegt zum Einfuegen bereit
  browserOeffnen: art => {
    const b = BROWSER[art]; if (!b) throw new Error(tx('Unbekannter Browser.'));
    clipboard.writeText(b.seite); const exe = browserExe(art);
    if (!exe) throw new Error(tx`${b.name} ist auf diesem PC nicht zu finden.`); spawn(exe, [b.leer], { detached: true, stdio: 'ignore' }).unref();
  },
  browserDa: () => Object.fromEntries(Object.keys(BROWSER).map(a => [a, !!browserExe(a)])),
  erweiterungOrdner: art => clipboard.writeText(art === 'firefox' ? path.join(SYSTEM, 'browser-erweiterung-firefox', 'arnolds-harness.xpi') : path.join(SYSTEM, 'browser-erweiterung')),
  kopplungscode: neu => kopplungscode(!!neu),
  meldung: w => { einst.waMeldung = w === 'aus' ? 'aus' : 'weg'; einstSpeichern(); },
  kopieren: t => clipboard.writeText(String(t)),
  thema: f => { if (/^#[0-9a-f]{6}$/i.test(f)) fenster?.setTitleBarOverlay({ color: '#00000000', symbolColor: f, height: 44 }); }
};
// ---------- Browser fuer die Erweiterung ----------
const BROWSER = {
  edge: { name: 'Microsoft Edge', seite: 'edge://extensions', leer: 'about:blank', pfade: [['ProgramFiles(x86)', 'Microsoft/Edge/Application/msedge.exe'], ['ProgramFiles', 'Microsoft/Edge/Application/msedge.exe'], ['LOCALAPPDATA', 'Microsoft/Edge/Application/msedge.exe']] },
  chrome: { name: 'Google Chrome', seite: 'chrome://extensions', leer: 'about:blank', pfade: [['ProgramFiles', 'Google/Chrome/Application/chrome.exe'], ['ProgramFiles(x86)', 'Google/Chrome/Application/chrome.exe'], ['LOCALAPPDATA', 'Google/Chrome/Application/chrome.exe']] },
  brave: { name: 'Brave', seite: 'brave://extensions', leer: 'about:blank', pfade: [['ProgramFiles', 'BraveSoftware/Brave-Browser/Application/brave.exe'], ['LOCALAPPDATA', 'BraveSoftware/Brave-Browser/Application/brave.exe']] },
  opera: { name: 'Opera', seite: 'opera://extensions', leer: 'about:blank', pfade: [['LOCALAPPDATA', 'Programs/Opera/opera.exe'], ['LOCALAPPDATA', 'Programs/Opera GX/opera.exe'], ['ProgramFiles', 'Opera/opera.exe']] },
  vivaldi: { name: 'Vivaldi', seite: 'vivaldi://extensions', leer: 'about:blank', pfade: [['LOCALAPPDATA', 'Vivaldi/Application/vivaldi.exe'], ['ProgramFiles', 'Vivaldi/Application/vivaldi.exe']] },
  firefox: { name: 'Firefox', seite: 'about:debugging#/runtime/this-firefox', leer: 'about:blank', pfade: [['ProgramFiles', 'Mozilla Firefox/firefox.exe'], ['ProgramFiles(x86)', 'Mozilla Firefox/firefox.exe'], ['LOCALAPPDATA', 'Mozilla Firefox/firefox.exe']] }
};
const browserExe = art => BROWSER[art]?.pfade.map(([v, p]) => process.env[v] && path.join(process.env[v], ...p.split('/'))).find(p => p && fs.existsSync(p)) || null;

// ---------- Einstellungen ----------
const oeffentlich = () => ({ ...Object.fromEntries(['sprache', 'modus', 'onlydelOk', 'browserGefragt', 'ctx', 'tiefTrim', 'waMeldung', 'zuletzt', 'meldungen', 'aussehen', 'schrift', 'sendenMit', 'claudeMd', 'regeln', 'suche', 'computer', 'computerVerkleinern', 'computerPlaner', 'klickmodell'].map(k => [k, einst[k]])), computerDa: process.platform === 'win32', klickmodellDa: K.vorhanden(), denken: A.level(einst.denken), modelle: anbieter.alle(), standardModell: anbieter.standard(), mail: einst.mail.map(({ id, adresse, server }) => ({ id, adresse, server })) });
const CLAUDE = path.join(os.homedir(), '.claude', 'CLAUDE.md');
const suchArten = () => Object.entries(suche.ARTEN).map(([id, a]) => ({ id, name: a.name, info: a.info, schluessel: !!a.schluessel, frei: !!a.frei, feld: a.id, seite: a.seite, hat: tresor.hat('suche:' + id) }));
// Was die Oberflaeche aendern darf, und in welcher Form
const PRUEF = { computer: v => typeof v === 'boolean', computerVerkleinern: v => typeof v === 'boolean', computerPlaner: v => typeof v === 'boolean', klickmodell: v => typeof v === 'boolean', standardModell: v => anbieter.gueltig(v), modus: v => MODI.includes(v), denken: v => ['auto', 'aus', 'low', 'medium', 'high', 'xhigh', 'max'].includes(v), ctx: v => S.kontextOk(v), tiefTrim: v => typeof v === 'boolean', meldungen: v => typeof v === 'boolean', onlydelOk: v => typeof v === 'boolean', browserGefragt: v => v === true, claudeMd: v => typeof v === 'boolean', aussehen: v => ['system', 'dark', 'light'].includes(v), schrift: v => v >= 80 && v <= 175, sendenMit: v => ['enter', 'strg'].includes(v), waMeldung: v => ['weg', 'aus'].includes(v),
  regeln: v => Array.isArray(v) && v.length <= 200 && v.every(r => ['erlauben', 'verbieten'].includes(r.art) && ['befehl', 'seite'].includes(r.ziel) && typeof r.muster === 'string' && r.muster.trim() && r.muster.length < 300) };
async function groesse(d) { let n = 0; for (const e of await fs.promises.readdir(d, { withFileTypes: true, recursive: true }).catch(() => [])) if (e.isFile()) n += (await fs.promises.stat(path.join(e.parentPath, e.name)).catch(() => ({ size: 0 }))).size; return n; }
const sicher = async (message, detail, ja) => (await dialog.showMessageBox(fenster, { type: 'warning', message, detail, buttons: [ja, tx('Abbrechen')], defaultId: 1, cancelId: 1, noLink: true })).response === 0;
const skillBereit = new Map();                                // geladen, aber noch nicht bestaetigt
Object.assign(rufe, {
  einstellungen: async id => {
    let c = null; try { c = id && A.holen(id); } catch {} const p = c?.projekt ? c.ordner : null;
    return { einst: oeffentlich(), eigen: S.eigenerPc, modell: S.ort()?.modell || '', version: U.version, update: rufe.update(), acode: fs.existsSync(ACODE) ? fs.readFileSync(ACODE, 'utf8') : '', projekt: p, projektRegeln: p ? projektRegeln(p).map(({ name, pfad }) => ({ name, pfad })) : [], claudeMd: fs.existsSync(CLAUDE) ? CLAUDE : '',
      skills: skills.alle(p), mcp: mcp.liste(), vorschlaege: mcp.VORSCHLAEGE, suche: suchArten(), daten: { pfad: DATEN, chats: A.liste().length, groesse: (await Promise.all([CHATS, BILDER, SICHERUNG, ANHAENGE].map(groesse))).reduce((a, b) => a + b, 0) } };
  },
  // Modelle: Strata plus eigene Server. Schluessel gehen nur hinein, nie heraus.
  // Eingebauter Browser: wo rechts Platz ist, und was der Nutzer in Tab-Leiste und Adresszeile tut
  innenPlatz: f => IB.platz(f && ['x', 'y', 'w', 'h'].every(k => Number.isFinite(f[k])) ? f : null),
  innen: (art, d) => IB.nutzer(String(art), d || {}),
  innenAuf: () => IB.anzeigen(),
  modellVorlagen: () => anbieter.VORLAGEN,
  modellSpeichern: w => { const id = anbieter.speichern(w || {}); return { id, einst: oeffentlich() }; },
  modellEntfernen: async id => {
    const a = anbieter.finde(String(id)); if (!a) return oeffentlich();
    if (!await sicher(tx`${a.name} entfernen?`, tx('Gespräche mit diesem Modell rechnen danach wieder mit Qwen auf diesem PC. Der Schlüssel wird gelöscht.'), tx('Entfernen'))) return null;
    anbieter.entfernen(a.id); return oeffentlich();
  },
  modellAbrufen: w => anbieter.abrufen(w || {}),
  // Erweiterte Einstellungen: gelten ab dem naechsten Laden des Modells
  erweitert: () => ({ werte: S.erweitert(), standard: S.standardErweitert(), engine: S.engineInfo(), quants: S.MODELLE, eigen: S.eigenerPc }),
  erweitertSetzen: w => { einst.erweitert = S.erweitertPruefen(w || {}); einstSpeichern(); return S.erweitert(); },
  erweitertZuruecksetzen: () => { delete einst.erweitert; einstSpeichern(); return S.erweitert(); },
  serverNeustart: async () => { if (A.laufende().length) throw new Error(tx('Erst wenn keine Antwort mehr läuft.')); if (server.an || server.startet) await serverStoppen(); serverStarten({ ctx: einst.ctx, tief: einst.tiefTrim }); },
  einstSetzen: w => {
    for (const [k, v] of Object.entries(w)) if (Object.hasOwn(PRUEF, k) && PRUEF[k](v)) einst[k] = v;
    if (Object.hasOwn(suche.ARTEN, w.sucheArt || '')) einst.suche = { ...einst.suche, art: w.sucheArt, id: einst.suche.werte?.[w.sucheArt] || '' };
    nativeTheme.themeSource = einst.aussehen; fenster?.webContents.setZoomFactor(einst.schrift / 100); einstSpeichern(); return oeffentlich();
  },
  erweiterungen: id => { let c = null; try { c = id && A.holen(id); } catch {} return { skills: skills.aktive(c?.projekt ? c.ordner : null).map(s => ({ name: s.name, info: s.beschreibung })), plugins: mcp.liste().map(p => ({ id: p.id, name: p.name, an: p.an, stand: p.stand, fehler: p.fehler, zahl: p.tools.length })), mail: oeffentlich().mail, suche: suche.ARTEN[einst.suche.art]?.name || 'Exa' }; },
  acodeSpeichern: t => fs.writeFileSync(ACODE, String(t).slice(0, 200000)),
  pfadZeigen: p => { if (/^(acode|agents|claude|qwen)\.md$/i.test(path.basename(String(p)))) shell.showItemInFolder(path.resolve(String(p))); },
  seiteOeffnen: u => extern(String(u)),
  skillSuchen: q => skills.suchen(String(q)),
  skillHolen: async q => { const h = await skills.holen(String(q)); skills.verwerfen(skillBereit.get(h.name)); skillBereit.set(h.name, h); return { name: h.name, beschreibung: h.beschreibung, schon: h.schon, text: skills.frageText(h) }; },
  skillUebernehmen: n => { const h = skillBereit.get(n); if (!h) throw new Error(tx('Lade den Skill noch einmal.')); skillBereit.delete(n); skills.uebernehmen(h); einstSpeichern(); },
  skillVerwerfen: n => { skills.verwerfen(skillBereit.get(n)); skillBereit.delete(n); },
  skillSchalten: (n, an) => { skills.schalten(String(n), !!an); einstSpeichern(); },
  skillEntfernen: async n => { if (!await sicher(tx`Skill „${n}“ löschen?`, tx('Der Ordner mit der Anleitung wird endgültig gelöscht.'), tx('Löschen'))) return false; skills.entfernen(String(n)); return true; },
  skillOrdner: () => shell.openPath(skills.EIGENE),
  mcpSuchen: q => mcp.verzeichnis(String(q)),
  mcpNeu: async d => { await mcp.hinzufuegen(d, true); },
  mcpSchalten: (id, an) => mcp.schalten(String(id), !!an),
  mcpVerbinden: id => mcp.verbinden(String(id), true),
  mcpEntfernen: async id => { const p = mcp.liste().find(x => x.id === id); if (!p || !await sicher(tx`Plugin „${p.name}“ entfernen?`, tx('Gespeicherte Schlüssel und die Anmeldung werden mit gelöscht.'), tx('Entfernen'))) return false; await mcp.entfernen(id); return true; },
  sucheSpeichern: async ({ art, id, schluessel }) => {
    if (!Object.hasOwn(suche.ARTEN, art)) throw new Error(tx('Diese Suchmaschine gibt es nicht.')); const vorher = einst.suche, alt = tresor.lesen('suche:' + art); if (schluessel) tresor.ablegen('suche:' + art, String(schluessel));
    einst.suche = { art, id: String(id || ''), werte: { ...einst.suche.werte, ...(id ? { [art]: String(id) } : {}) } }; let t;
    try { t = await suche.testen(art); } catch (e) { einst.suche = vorher; if (schluessel) tresor.ablegen('suche:' + art, alt); throw e; }      // nur behalten, was geht
    einstSpeichern(); return { ...t, arten: suchArten(), einst: oeffentlich() };
  },
  mailServer: a => mail.serverVon(a), mailNeu: async d => { await mail.verbinden(d); }, mailEntfernen: id => mail.entfernen(String(id)), mailSuchen: (id, q) => mail.suchen(String(id), q),
  mailHolen: (id, uid, chat) => mail.holen(String(id), uid, path.join(ANHAENGE, /^[a-z0-9]{8,24}$/.test(chat || '') ? chat : 'neu')),
  datenOrdner: () => shell.openPath(DATEN),
  alleLoeschen: async () => { const l = A.liste(); if (!l.length || !await sicher(tx`Alle ${l.length} Gespräche löschen?`, tx('Verlauf, Bilder und Sicherungen werden endgültig gelöscht. Dateien in deinen Projektordnern bleiben.'), tx('Alle löschen'))) return false; for (const c of l) A.loeschen(c.id); return true; },
  export: async id => {
    const c = A.holen(id), r = await dialog.showSaveDialog(fenster, { title: tx('Gespräch speichern'), defaultPath: path.join(app.getPath('documents'), c.titel.replace(/[^\p{L}\p{N} _-]/gu, '').trim().slice(0, 60) + '.md'), filters: [{ name: 'Markdown', extensions: ['md'] }] }); if (r.canceled) return false;
    const z = [`# ${c.titel}`]; for (const m of [...c.archiv, ...c.messages]) { if (m._versteckt || m._zusammenfassung || !Array.isArray(m.content)) continue; const t = m.content.filter(b => b.type === 'text').map(b => b._anzeige ?? b.text).filter(Boolean).join('\n'), w = m.content.filter(b => b.type === 'tool_use').map(b => `- ${b.name} ${String(b.input.file_path || b.input.command || b.input.url || b.input.query || '').split('\n')[0].slice(0, 160)}`).join('\n'); if (t) z.push(`## ${m.role === 'user' ? 'Du' : tx('Modell')}\n\n${t}`); if (w) z.push(w); }
    fs.writeFileSync(r.filePath, z.join('\n\n') + '\n'); return true;
  }
});
ipcMain.handle('ruf', async (e, name, ...d) => {
  if (e.senderFrame !== fenster?.webContents.mainFrame || !Object.hasOwn(rufe, name)) throw new Error(tx('nicht erlaubt'));
  return rufe[name](...d);
});

// ---------- Tray ----------
let neustart = false;
function trayText() {
  if (!tray) return; const l = A.laufende();
  tray.setToolTip(`Arnolds Harness\n${server.an ? tx('Server läuft') : server.startet ? tx('Server startet') : tx('Server aus')}${l.length ? tx`\nArbeitet: ${l[0].chat.titel}` : ''}`);
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: tx('Öffnen'), click: fensterAuf }, { type: 'separator' },
    { label: server.an ? tx('Server beenden') : tx('Server starten'), enabled: !server.startet, click: () => server.an ? serverStoppen() : serverStarten({ ctx: einst.ctx, tief: einst.tiefTrim }) },
    { label: tx('Laufende Aufgaben stoppen'), enabled: l.length > 0, click: () => l.forEach(x => A.stoppen(x.chat.id)) }, { type: 'separator' },
    { label: tx('App beenden'), click: () => { beenden = true; app.quit(); } }]));
}
app.on('second-instance', fensterAuf);
app.on('window-all-closed', () => {});                        // im Tray weiterlaufen
app.on('before-quit', () => { beenden = true; });
let aufgeraeumt = false;
app.on('will-quit', e => { if (aufgeraeumt) return; e.preventDefault(); aufgeraeumt = true; A.laufende().forEach(l => A.stoppen(l.chat.id)); C.beenden(); K.stoppen(); einstSpeichern(); setTimeout(async () => {
  await Promise.race([Promise.all([hintergrundBeenden(), mcp.alleTrennen()]).catch(() => {}), new Promise(r => setTimeout(r, 6000))]);
  if (S.lage.gestartet) await S.stoppen().catch(() => {});       // was die App gestartet hat, beendet sie auch
  if (neustart || GEPACKT) await U.einspielen(neustart).catch(() => {});
  app.quit();
}, 400); });

app.whenReady().then(async () => {
  nativeTheme.themeSource = einst.aussehen;
  // Bilder nur aus dem Bildordner der App ausliefern
  protocol.handle('bild', r => { const u = new URL(r.url), p = path.join(BILDER, u.hostname, path.basename(decodeURIComponent(u.pathname))); return imOrdner(p, BILDER) && fs.existsSync(p) ? net.fetch(pathToFileURL(p).href) : new Response('', { status: 404 }); });
  try { await schnittstelle({ whatsapp: vonWhatsapp, richter: A.richter }); }
  catch (e) { dialog.showErrorBox('Arnolds Harness', tx`Die lokale Schnittstelle startet nicht (${e.code || e.message}). Browser und WhatsApp sind darum nicht erreichbar.`); }
  startmenue();
  tray = new Tray(nativeImage.createFromPath(path.join(APP, 'ui', 'icon-klein.png'))); tray.on('click', fensterAuf); trayText();
  if (!process.argv.includes('--tray')) fensterAuf();
  mcp.alleVerbinden();
  // Update: kurz nach dem Start und alle 6 Stunden. Geladen wird im Hintergrund, eingespielt erst beim Beenden oder auf Klick
  U.beiUpdate(u => sende('update', { ...u, jetzt: U.version }));
  const schauen = async () => { const vorher = U.update.art; await U.pruefen().catch(() => {}); if (vorher !== 'bereit' && U.update.art === 'bereit' && !imBlick()) hinweis(tx('Update bereit'), tx`Version ${U.update.version} wird beim nächsten Beenden eingespielt.`); };
  if (U.moeglich()) { setTimeout(schauen, 15000); setInterval(schauen, 6 * 3600000); }
});
