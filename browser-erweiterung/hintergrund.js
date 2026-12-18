// Verbindet deinen Browser (Edge, Chrome, Brave, Opera, Vivaldi oder Firefox) mit der App "Arnolds Harness" auf diesem PC (nur 127.0.0.1).
// Zugriff hat die KI nur auf Tabs, die sie selbst geoeffnet hat, und auf Tabs, die du mit dem Symbol freigibst.
// Firefox gibt jeder Installation eine eigene, zufaellige Kennung. Dort weist sich die Erweiterung mit dem Kopplungscode aus der App aus.
const api = globalThis.browser ?? globalThis.chrome;      // Firefox: browser.*, Chromium: chrome.*
const ADRESSE = 'ws://127.0.0.1:8098/erweiterung';
let ws = null, stand = null;
const DE = api.i18n.getUILanguage().startsWith('de');

// ---------- Welche Tabs gehoeren dazu ----------
async function laden() { if (!stand) stand = Object.assign({ eigene: [], frei: [], fenster: null, zuletzt: null }, (await api.storage.session.get('stand')).stand); return stand; }
const sichern = () => api.storage.session.set({ stand });
async function marke(tab) {
  const s = await laden(), an = s.eigene.includes(tab) || s.frei.includes(tab);
  try {
    await api.action.setBadgeText({ tabId: tab, text: an ? (DE ? 'AN' : 'ON') : '' });
    await api.action.setBadgeBackgroundColor({ tabId: tab, color: ws?.readyState === 1 ? '#c98a12' : '#777777' });
    await api.action.setTitle({ tabId: tab, title: an ? (DE ? 'Das Modell hat Zugriff auf diesen Tab. Klick nimmt ihn weg.' : 'The model has access to this tab. Click to take it away.') : DE ? 'Diesen Tab für Arnolds Harness freigeben' : 'Share this tab with Arnolds Harness' });
  } catch {}
}
api.action.onClicked.addListener(async tab => {
  const s = await laden();
  if (s.eigene.includes(tab.id) || s.frei.includes(tab.id)) { s.eigene = s.eigene.filter(x => x !== tab.id); s.frei = s.frei.filter(x => x !== tab.id); }
  else { s.frei.push(tab.id); s.zuletzt = tab.id; }
  await sichern(); marke(tab.id); verbinden();
});
api.tabs.onRemoved.addListener(async id => { const s = await laden(); s.eigene = s.eigene.filter(x => x !== id); s.frei = s.frei.filter(x => x !== id); if (s.zuletzt === id) s.zuletzt = null; sichern(); });
api.windows.onRemoved.addListener(async id => { const s = await laden(); if (s.fenster === id) { s.fenster = null; sichern(); } });
api.tabs.onUpdated.addListener((id, w) => { if (w.status) marke(id); });
// Tabs, die aus einem eigenen Tab heraus aufgehen, gehoeren auch dazu
api.tabs.onCreated.addListener(async t => { const s = await laden(); if (t.openerTabId && s.eigene.includes(t.openerTabId)) { s.eigene.push(t.id); s.neu = t.id; await sichern(); marke(t.id); } });

async function finden(nr) {
  const s = await laden(), erlaubt = [...s.eigene, ...s.frei];
  const id = nr ?? (erlaubt.includes(s.zuletzt) ? s.zuletzt : erlaubt.at(-1));
  if (id === undefined || id === null) throw new Error('Kein Tab offen. Zuerst BrowserOpen.');
  if (!erlaubt.includes(id)) throw new Error(`Auf Tab ${id} gibt es keinen Zugriff. Der Nutzer kann ihn mit dem Symbol von Arnolds Harness in Edge freigeben.`);
  const tab = await api.tabs.get(id).catch(() => null);
  if (!tab) throw new Error(`Tab ${id} gibt es nicht mehr.`);
  s.zuletzt = id; sichern(); return tab;
}
const warte = ms => new Promise(r => setTimeout(r, ms));
async function geladen(id, ms = 20000) {
  const ende = Date.now() + ms; await warte(250);
  while (Date.now() < ende) { const t = await api.tabs.get(id).catch(() => null); if (!t) throw new Error('Der Tab wurde geschlossen.'); if (t.status === 'complete') break; await warte(200); }
  await warte(400); return api.tabs.get(id);
}
async function inSeite(tab, func, args = []) {
  if (!/^https?:/.test(tab.url || '')) throw new Error(`Diese Seite laesst sich nicht lesen (${tab.url || 'leer'}).`);
  let r; try { [r] = await api.scripting.executeScript({ target: { tabId: tab.id }, func, args }); } catch (e) { throw new Error('Kein Zugriff auf die Seite: ' + e.message); }
  if (r?.result?.fehler) throw new Error(r.result.fehler);
  return r?.result;
}
const kurz = t => ({ tab: t.id, titel: t.title || '', url: t.url || '' });

// ---------- Diese Funktionen laufen IN der Seite (seite.js) ----------
if (typeof importScripts === 'function') importScripts('seite.js');      // Firefox laedt seite.js ueber das Manifest

// ---------- Auftraege der App ----------
const tun = {
  async oeffnen({ url, tab }) {
    if (!/^https?:\/\//i.test(url)) throw new Error('Nur http- und https-Adressen.');
    const s = await laden(); let t;
    if (tab) { t = await finden(tab); await api.tabs.update(t.id, { url }); }
    else {
      // Eigenes Fenster, damit deine Tabs ungestoert bleiben
      const f = s.fenster && await api.windows.get(s.fenster).catch(() => null);
      if (f) t = await api.tabs.create({ windowId: f.id, url, active: true });
      else { const w = await api.windows.create({ url, focused: false, width: 1200, height: 850 }); s.fenster = w.id; t = w.tabs[0]; }
      if (!s.eigene.includes(t.id)) s.eigene.push(t.id);
    }
    s.zuletzt = t.id; await sichern(); const g = await geladen(t.id); marke(t.id); return kurz(g);
  },
  async tabs() { const s = await laden(), l = []; for (const id of [...s.eigene, ...s.frei]) { const t = await api.tabs.get(id).catch(() => null); if (t) l.push({ ...kurz(t), freigegeben: s.frei.includes(id) }); } return l; },
  async lesen({ tab }) { const t = await finden(tab); return { ...kurz(t), ...await inSeite(t, seiteLesen) }; },
  async element({ tab, element }) { return inSeite(await finden(tab), seiteElement, [element, 'info', '', false]); },
  async klick({ tab, element }) { const t = await finden(tab), s = await laden(); s.neu = null; const r = await inSeite(t, seiteElement, [element, 'klick', '', false]); const g = await geladen(t.id); return { ...kurz(g), ...r, neu: s.neu }; },
  async tippen({ tab, element, text, enter }) { const t = await finden(tab); const r = await inSeite(t, seiteElement, [element, 'tippen', text, !!enter]); return { ...kurz(enter ? await geladen(t.id) : t), ...r }; },
  async scrollen({ tab, richtung }) { const t = await finden(tab); return { tab: t.id, ...await inSeite(t, seiteScrollen, [richtung]) }; },
  async bild({ tab }) {
    const t = await finden(tab), f = await api.windows.get(t.windowId);
    if (f.state === 'minimized') await api.windows.update(f.id, { state: 'normal', focused: false });
    const vorher = (await api.tabs.query({ windowId: t.windowId, active: true }))[0];
    if (!t.active) { await api.tabs.update(t.id, { active: true }); await warte(400); }
    const daten = await api.tabs.captureVisibleTab(t.windowId, { format: 'jpeg', quality: 88 });
    if (vorher && vorher.id !== t.id) await api.tabs.update(vorher.id, { active: true }).catch(() => {});
    return { ...kurz(t), daten };
  },
  async schliessen({ tab }) { const s = await laden(); if (!s.eigene.includes(tab)) throw new Error('Nur eigene Tabs darf ich schliessen.'); await api.tabs.remove(tab); return {}; }
};

// ---------- Verbindung zur App ----------
async function verbinden() {
  if (ws && ws.readyState <= 1) return;
  const { code } = await api.storage.local.get('code');
  if (ws && ws.readyState <= 1) return;
  const w = ws = new WebSocket(ADRESSE + (code ? '?code=' + encodeURIComponent(code) : ''));
  w.onopen = async () => { const s = await laden(); for (const id of [...s.eigene, ...s.frei]) marke(id); };
  w.onmessage = async e => {
    const d = JSON.parse(e.data); if (d.art === 'puls') return;
    const antwort = o => { if (w.readyState === 1) w.send(JSON.stringify({ id: d.id, ...o })); };
    try { if (!Object.hasOwn(tun, d.art)) throw new Error('Unbekannter Auftrag.'); antwort({ daten: await tun[d.art](d) }); } catch (x) { antwort({ fehler: x.message || String(x) }); }
  };
  w.onclose = () => { if (ws === w) ws = null; setTimeout(verbinden, 4000); };
  w.onerror = () => {};
}
api.alarms.create('verbinden', { periodInMinutes: 0.5 });    // weckt die Erweiterung, wenn die App spaeter startet
api.alarms.onAlarm.addListener(verbinden);
api.runtime.onStartup.addListener(verbinden); api.runtime.onInstalled.addListener(verbinden);
// Neuer Kopplungscode in den Optionen: sofort damit verbinden
api.storage.onChanged.addListener((a, bereich) => { if (bereich === 'local' && a.code) { ws?.close(); ws = null; verbinden(); } });
api.runtime.onMessage.addListener((m, _, antwort) => { if (m === 'stand') antwort({ verbunden: ws?.readyState === 1 }); });
verbinden();
