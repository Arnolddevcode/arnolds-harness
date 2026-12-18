// Der eingebaute Browser: Tabs als WebContentsView rechts im App-Fenster. Eigenes Profil (persist:browser): Anmeldungen bleiben,
// sind aber getrennt vom Edge des Nutzers und vom Chat-Fenster. Das Modell hat auf jeden Tab hier Zugriff, der Nutzer sieht zu.
// Lesen, Klicken und Tippen laufen ueber dasselbe Seitenskript wie die Erweiterung (browser-erweiterung\seite.js), in einer eigenen Welt.
import { tx } from './sprache.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { WebContentsView, session, dialog, shell, app } from 'electron';
import { SYSTEM } from './konfig.mjs';

const SEITE = fs.readFileSync(path.join(SYSTEM, 'browser-erweiterung', 'seite.js'), 'utf8');
const WELT = 1077;                                            // eigene JavaScript-Welt: die Seite sieht unsere Variablen nicht
const START = 'https://duckduckgo.com/';
let profilFertig = false, fenster = null, melden = () => {}, flaeche = null, sichtbar = false, nr = 0, aktiv = null;
const tabs = new Map();                                       // nr -> { view, nr }

export function einrichten(f, m) {
  fenster = f; melden = m; fenster.on('resize', anordnen);
  if (profilFertig) return; profilFertig = true;
  const s = session.fromPartition('persist:browser');
  // Kamera, Mikrofon, Standort, Benachrichtigungen ... gibt es hier nicht. Vollbild fuer Videos schon.
  s.setPermissionRequestHandler((_, recht, ok) => ok(['fullscreen', 'clipboard-sanitized-write'].includes(recht)));
  s.setPermissionCheckHandler((_, recht) => ['fullscreen', 'clipboard-sanitized-write'].includes(recht));
  // Downloads nur nach Rueckfrage, und nur in den Download-Ordner
  s.on('will-download', async (e, item) => {
    // Den Speicherort sofort setzen (sonst oeffnet Electron einen eigenen Dialog), dann anhalten und fragen
    const name = path.basename(item.getFilename()) || 'download'; item.setSavePath(path.join(app.getPath('downloads'), name)); item.pause();
    const { response } = await dialog.showMessageBox(fenster, { type: 'question', message: tx`Datei herunterladen: ${name}?`, detail: tx`Von ${new URL(item.getURL()).hostname}, ${Math.round(item.getTotalBytes() / 1e6 * 10) / 10 || '?'} MB. Sie landet im Download-Ordner.`, buttons: [tx('Herunterladen'), tx('Abbrechen')], defaultId: 1, cancelId: 1, noLink: true });
    if (response !== 0) return item.cancel();
    item.resume();
  });
}
const liste = () => [...tabs.values()].map(t => ({ nr: t.nr, titel: t.view.webContents.getTitle() || tx('Neuer Tab'), url: t.view.webContents.getURL(), laedt: t.view.webContents.isLoading(), aktiv: t.nr === aktiv }));
const stand = () => melden({ tabs: liste(), aktiv, sichtbar, zurueck: !!tabs.get(aktiv)?.view.webContents.navigationHistory.canGoBack(), vor: !!tabs.get(aktiv)?.view.webContents.navigationHistory.canGoForward() });
function anordnen() {
  for (const t of tabs.values()) {
    const zeigen = sichtbar && flaeche && t.nr === aktiv;
    t.view.setVisible(!!zeigen);
    if (zeigen) t.view.setBounds({ x: Math.round(flaeche.x), y: Math.round(flaeche.y), width: Math.max(1, Math.round(flaeche.w)), height: Math.max(1, Math.round(flaeche.h)) });
  }
}
// Die Oberflaeche meldet, wo rechts der Platz fuer die Seite ist (oder null, wenn der Browser zu ist)
export function platz(f) { flaeche = f && f.w > 20 && f.h > 20 ? f : null; sichtbar = !!flaeche; anordnen(); }

function neuerTab(url = START) {
  const view = new WebContentsView({ webPreferences: { partition: 'persist:browser', sandbox: true, contextIsolation: true, nodeIntegration: false, spellcheck: false } });
  const t = { view, nr: ++nr }, wc = view.webContents; tabs.set(t.nr, t);
  fenster.contentView.addChildView(view); view.setVisible(false);
  // Neue Fenster der Seite werden Tabs hier
  wc.setWindowOpenHandler(({ url: u }) => { if (/^https?:/i.test(u)) { const n = neuerTab(u); zeigen(n.nr); } return { action: 'deny' }; });
  wc.on('will-navigate', (e, u) => { if (!/^(https?|about):/i.test(u)) { e.preventDefault(); } });
  for (const ev of ['page-title-updated', 'did-start-loading', 'did-stop-loading', 'did-navigate', 'did-navigate-in-page']) wc.on(ev, stand);
  wc.on('render-process-gone', () => stand());
  wc.loadURL(url).catch(() => {});
  return t;
}
export function zeigen(n) { if (tabs.has(n)) aktiv = n; anordnen(); stand(); }
export function schliessen(n) {
  const t = tabs.get(n); if (!t) return;
  fenster.contentView.removeChildView(t.view); t.view.webContents.close(); tabs.delete(n);
  if (aktiv === n) aktiv = [...tabs.keys()].at(-1) ?? null;
  anordnen(); stand();
}
// Bedienung durch den Nutzer (Tab-Leiste, Adresszeile)
export function nutzer(art, d = {}) {
  const t = tabs.get(d.nr ?? aktiv), wc = t?.view.webContents;
  if (art === 'neu') { const n = neuerTab(); zeigen(n.nr); return; }
  if (art === 'zeigen') return zeigen(d.nr);
  if (art === 'schliessen') return schliessen(d.nr);
  if (art === 'gehe') {
    let u = String(d.url || '').trim(); if (!u) return;
    if (!/^[a-z]+:\/\//i.test(u)) u = /^[^\s]+\.[a-z]{2,}(\/|$)/i.test(u) ? 'https://' + u : 'https://duckduckgo.com/?q=' + encodeURIComponent(u);
    if (!/^https?:/i.test(u)) return;
    if (!wc) { const n = neuerTab(u); zeigen(n.nr); } else wc.loadURL(u).catch(() => {});
    return;
  }
  if (!wc) return;
  if (art === 'zurueck') wc.navigationHistory.goBack(); else if (art === 'vor') wc.navigationHistory.goForward(); else if (art === 'neuladen') wc.reload(); else if (art === 'stopp') wc.stop();
  else if (art === 'extern') shell.openExternal(wc.getURL());
}
export const offen = () => tabs.size > 0;
// Fenster zu (App laeuft im Tray weiter): die Tabs gehen mit dem Fenster
export function weg() { tabs.clear(); fenster = null; flaeche = null; sichtbar = false; aktiv = null; }
export let aufmachen = () => {};                              // setzt main.mjs: oeffnet das Fenster wieder
export const aufmachenSetzen = f => { aufmachen = f; };
export const anzeigen = () => { if (!tabs.size) neuerTab(); if (!aktiv) aktiv = [...tabs.keys()].at(-1); melden({ tabs: liste(), aktiv, sichtbar, oeffnen: true }); };

// ---------- Auftraege des Modells (gleiche Arten wie bei der Erweiterung) ----------
const warte = ms => new Promise(r => setTimeout(r, ms));
async function geladen(t, ms = 20000) {
  const ende = Date.now() + ms; await warte(250);
  while (Date.now() < ende && tabs.has(t.nr) && t.view.webContents.isLoading()) await warte(200);
  if (!tabs.has(t.nr)) throw new Error('Der Tab wurde geschlossen.');
  await warte(400); return t;
}
function finden(n) {
  const id = n ?? aktiv ?? [...tabs.keys()].at(-1);
  if (id === undefined || id === null) throw new Error('Kein Tab offen. Zuerst BrowserOpen.');
  const t = tabs.get(id); if (!t) throw new Error(`Tab ${id} gibt es nicht mehr.`);
  return t;
}
const kurz = t => ({ tab: t.nr, titel: t.view.webContents.getTitle() || '', url: t.view.webContents.getURL() || '' });
async function inSeite(t, aufruf) {
  const u = t.view.webContents.getURL();
  if (!/^https?:/.test(u)) throw new Error(`Diese Seite laesst sich nicht lesen (${u || 'leer'}).`);
  let r; try { r = await t.view.webContents.executeJavaScriptInIsolatedWorld(WELT, [{ code: `${SEITE}\n;${aufruf}` }]); } catch (e) { throw new Error('Kein Zugriff auf die Seite: ' + e.message); }
  if (r?.fehler) throw new Error(r.fehler);
  return r;
}
const js = JSON.stringify;
const tun = {
  async oeffnen({ url, tab }) {
    if (!/^https?:\/\//i.test(url)) throw new Error('Nur http- und https-Adressen.');
    let t; if (tab) { t = finden(tab); t.view.webContents.loadURL(url).catch(() => {}); } else t = neuerTab(url);
    if (!sichtbar) melden({ tabs: liste(), aktiv: t.nr, sichtbar, oeffnen: true });   // der Nutzer soll sehen, was passiert
    zeigen(t.nr); return kurz(await geladen(t));
  },
  async tabs() { return [...tabs.values()].map(t => ({ ...kurz(t), freigegeben: false })); },
  async lesen({ tab }) { const t = finden(tab); aktiv = t.nr; anordnen(); return { ...kurz(t), ...await inSeite(t, 'seiteLesen()') }; },
  async element({ tab, element }) { return inSeite(finden(tab), `seiteElement(${js(element)}, 'info', '', false)`); },
  async klick({ tab, element }) {
    const t = finden(tab), vorher = new Set(tabs.keys()), r = await inSeite(t, `seiteElement(${js(element)}, 'klick', '', false)`); await geladen(t);
    const neu = [...tabs.keys()].find(k => !vorher.has(k)); return { ...kurz(t), ...r, neu: neu ?? null };
  },
  async tippen({ tab, element, text, enter }) { const t = finden(tab), r = await inSeite(t, `seiteElement(${js(element)}, 'tippen', ${js(String(text ?? ''))}, ${!!enter})`); if (enter) await geladen(t); return { ...kurz(t), ...r }; },
  async scrollen({ tab, richtung }) { const t = finden(tab); return { tab: t.nr, ...await inSeite(t, `seiteScrollen(${js(richtung)})`) }; },
  async bild({ tab }) {
    const t = finden(tab);
    if (!sichtbar || aktiv !== t.nr) { melden({ tabs: liste(), aktiv: t.nr, sichtbar, oeffnen: true }); zeigen(t.nr); await warte(600); }
    const img = await t.view.webContents.capturePage();
    if (img.isEmpty()) throw new Error(tx('Der Browser ist nicht zu sehen. Der Nutzer muss ihn rechts aufklappen.'));
    return { ...kurz(t), daten: 'data:image/jpeg;base64,' + img.toJPEG(88).toString('base64') };
  },
  async schliessen({ tab }) { finden(tab); schliessen(tab); return {}; }
};
export async function rufen(art, daten = {}, ms = 15000) {
  if (!fenster) { aufmachen(); for (let i = 0; i < 40 && !fenster; i++) await warte(250); }      // Fenster war zu: wieder oeffnen
  if (!fenster) throw new Error(tx('Der eingebaute Browser ist nicht bereit.'));
  if (!Object.hasOwn(tun, art)) throw new Error('Unbekannter Auftrag.');
  let uhr; const zeit = new Promise((_, rej) => { uhr = setTimeout(() => rej(new Error(tx('Der Browser antwortet nicht.'))), ms); });
  try { return await Promise.race([tun[art](daten), zeit]); } finally { clearTimeout(uhr); }
}
