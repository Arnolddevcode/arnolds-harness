// Verbindet Edge mit der App "Arnolds Harness" auf diesem PC (nur 127.0.0.1).
// Zugriff hat die KI nur auf Tabs, die sie selbst geoeffnet hat, und auf Tabs, die du mit dem Symbol freigibst.
const ADRESSE = 'ws://127.0.0.1:8098/erweiterung';
let ws = null, stand = null;
const DE = chrome.i18n.getUILanguage().startsWith('de');

// ---------- Welche Tabs gehoeren dazu ----------
async function laden() { if (!stand) stand = Object.assign({ eigene: [], frei: [], fenster: null, zuletzt: null }, (await chrome.storage.session.get('stand')).stand); return stand; }
const sichern = () => chrome.storage.session.set({ stand });
async function marke(tab) {
  const s = await laden(), an = s.eigene.includes(tab) || s.frei.includes(tab);
  try {
    await chrome.action.setBadgeText({ tabId: tab, text: an ? (DE ? 'AN' : 'ON') : '' });
    await chrome.action.setBadgeBackgroundColor({ tabId: tab, color: ws?.readyState === 1 ? '#c98a12' : '#777777' });
    await chrome.action.setTitle({ tabId: tab, title: an ? (DE ? 'Das Modell hat Zugriff auf diesen Tab. Klick nimmt ihn weg.' : 'The model has access to this tab. Click to take it away.') : DE ? 'Diesen Tab für Arnolds Harness freigeben' : 'Share this tab with Arnolds Harness' });
  } catch {}
}
chrome.action.onClicked.addListener(async tab => {
  const s = await laden();
  if (s.eigene.includes(tab.id) || s.frei.includes(tab.id)) { s.eigene = s.eigene.filter(x => x !== tab.id); s.frei = s.frei.filter(x => x !== tab.id); }
  else { s.frei.push(tab.id); s.zuletzt = tab.id; }
  await sichern(); marke(tab.id); verbinden();
});
chrome.tabs.onRemoved.addListener(async id => { const s = await laden(); s.eigene = s.eigene.filter(x => x !== id); s.frei = s.frei.filter(x => x !== id); if (s.zuletzt === id) s.zuletzt = null; sichern(); });
chrome.windows.onRemoved.addListener(async id => { const s = await laden(); if (s.fenster === id) { s.fenster = null; sichern(); } });
chrome.tabs.onUpdated.addListener((id, w) => { if (w.status) marke(id); });
// Tabs, die aus einem eigenen Tab heraus aufgehen, gehoeren auch dazu
chrome.tabs.onCreated.addListener(async t => { const s = await laden(); if (t.openerTabId && s.eigene.includes(t.openerTabId)) { s.eigene.push(t.id); s.neu = t.id; await sichern(); marke(t.id); } });

async function finden(nr) {
  const s = await laden(), erlaubt = [...s.eigene, ...s.frei];
  const id = nr ?? (erlaubt.includes(s.zuletzt) ? s.zuletzt : erlaubt.at(-1));
  if (id === undefined || id === null) throw new Error('Kein Tab offen. Zuerst BrowserOpen.');
  if (!erlaubt.includes(id)) throw new Error(`Auf Tab ${id} gibt es keinen Zugriff. Der Nutzer kann ihn mit dem Symbol von Arnolds Harness in Edge freigeben.`);
  const tab = await chrome.tabs.get(id).catch(() => null);
  if (!tab) throw new Error(`Tab ${id} gibt es nicht mehr.`);
  s.zuletzt = id; sichern(); return tab;
}
const warte = ms => new Promise(r => setTimeout(r, ms));
async function geladen(id, ms = 20000) {
  const ende = Date.now() + ms; await warte(250);
  while (Date.now() < ende) { const t = await chrome.tabs.get(id).catch(() => null); if (!t) throw new Error('Der Tab wurde geschlossen.'); if (t.status === 'complete') break; await warte(200); }
  await warte(400); return chrome.tabs.get(id);
}
async function inSeite(tab, func, args = []) {
  if (!/^https?:/.test(tab.url || '')) throw new Error(`Diese Seite laesst sich nicht lesen (${tab.url || 'leer'}).`);
  let r; try { [r] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func, args }); } catch (e) { throw new Error('Kein Zugriff auf die Seite: ' + e.message); }
  if (r?.result?.fehler) throw new Error(r.result.fehler);
  return r?.result;
}
const kurz = t => ({ tab: t.id, titel: t.title || '', url: t.url || '' });

// ---------- Diese Funktionen laufen IN der Seite ----------
function seiteLesen() {
  const gesehen = window.__qwen = { el: [] }, aus = []; let zeile = '';
  const neu = () => { const z = zeile.replace(/\s+/g, ' ').trim(); if (z) aus.push(z); zeile = ''; };
  const sichtbar = e => { const c = getComputedStyle(e); if (c.display === 'none' || c.visibility === 'hidden' || +c.opacity === 0) return false; const r = e.getBoundingClientRect(); return r.width > 0 || r.height > 0 || c.display === 'contents' || e.children.length > 0; };
  const name = e => (e.getAttribute('aria-label') || (e.labels?.[0]?.innerText) || (e.tagName === 'SELECT' ? '' : e.innerText) || e.getAttribute('placeholder') || e.title || e.querySelector?.('img[alt]')?.alt || e.name || '').replace(/\s+/g, ' ').trim().slice(0, 120);
  const rolle = e => {
    const t = e.tagName, r = e.getAttribute('role');
    if (t === 'INPUT') { const y = e.type; if (y === 'hidden') return null; if (y === 'password') return 'Passwortfeld (nur der Nutzer)'; if (['submit', 'button', 'reset', 'image'].includes(y)) return 'Knopf'; if (y === 'checkbox') return e.checked ? 'Kästchen an' : 'Kästchen aus'; if (y === 'radio') return e.checked ? 'Auswahl an' : 'Auswahl aus'; return 'Feld'; }
    if (t === 'TEXTAREA' || e.isContentEditable && !e.parentElement?.isContentEditable) return 'Feld'; if (t === 'SELECT') return 'Liste'; if (t === 'A' && e.href) return 'Link'; if (t === 'BUTTON' || t === 'SUMMARY') return 'Knopf';
    if (['button', 'tab', 'menuitem', 'option', 'switch', 'checkbox', 'radio'].includes(r)) return 'Knopf'; if (r === 'link') return 'Link'; if (['textbox', 'searchbox', 'combobox'].includes(r)) return 'Feld';
    return null;
  };
  const geh = k => {
    if (k.nodeType === 3) { zeile += k.nodeValue; return; }
    if (k.nodeType !== 1 || ['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE', 'SVG', 'svg', 'HEAD'].includes(k.tagName) || k.getAttribute('aria-hidden') === 'true' || !sichtbar(k)) return;
    const r = rolle(k);
    if (r) {
      const nr = gesehen.el.push(k); let t = `[${nr}] ${r}`; const n = name(k); if (n) t += ` "${n}"`;
      if (k.tagName === 'SELECT') t += `: ${k.selectedOptions[0]?.text || ''} (möglich: ${[...k.options].slice(0, 25).map(o => o.text.trim()).join(', ')})`;
      else if (r === 'Feld' && k.value) t += ` = "${String(k.value).slice(0, 100)}"`;
      else if (r === 'Link') { try { const u = new URL(k.href); t += ' ' + (u.host === location.host ? u.pathname.slice(0, 80) : u.host + u.pathname.slice(0, 50)); } catch {} }
      if (k.disabled) t += ' (gesperrt)';
      neu(); aus.push(t); return;
    }
    if (k.tagName === 'IMG') { if (k.alt) zeile += ` (Bild: ${k.alt}) `; return; }
    if (k.tagName === 'IFRAME') { neu(); try { if (k.contentDocument?.body) geh(k.contentDocument.body); else aus.push(`(eingebettete Seite: ${k.src.slice(0, 100)})`); } catch { aus.push(`(eingebettete Seite: ${k.src.slice(0, 100)})`); } return; }
    const block = !/^(inline|contents)/.test(getComputedStyle(k).display), h = /^H([1-6])$/.exec(k.tagName);
    if (block) neu(); if (h) zeile += '#'.repeat(+h[1]) + ' '; if (k.tagName === 'LI') zeile += '- ';
    for (const c of (k.shadowRoot || k).childNodes) geh(c); if (k.shadowRoot) for (const c of k.childNodes) geh(c);
    if (k.tagName === 'TD' || k.tagName === 'TH') zeile += ' | '; else if (block) neu();
  };
  geh(document.body); neu();
  return { text: aus.filter((z, i) => z !== aus[i - 1]).join('\n').slice(0, 300000), elemente: gesehen.el.length };
}
// art: 'info' | 'klick' | 'tippen'
function seiteElement(nr, art, text, enter) {
  const e = window.__qwen?.el[nr - 1];
  if (!e) return { fehler: `Element ${nr} ist unbekannt. Zuerst BrowserRead.` };
  if (!e.isConnected) return { fehler: `Element ${nr} gibt es nicht mehr, die Seite hat sich geaendert. BrowserRead neu aufrufen.` };
  const was = (e.getAttribute('aria-label') || e.labels?.[0]?.innerText || (e.tagName === 'SELECT' ? e.name || 'Liste' : e.innerText) || e.placeholder || e.value || e.title || e.name || e.tagName).replace(/\s+/g, ' ').trim().slice(0, 120);
  const form = e.closest?.('form'), absenden = (e.type === 'submit' || (e.tagName === 'BUTTON' && e.type !== 'button' && !!form));
  // Suchen und Filter (GET-Formulare) aendern nichts; alles andere, was ein Formular abschickt, gilt als kritisch
  const kritisch = !!form && form.method !== 'get' && (absenden || !!enter || art === 'info') && (absenden || ['INPUT'].includes(e.tagName) && !['checkbox', 'radio', 'search'].includes(e.type)) && !/such|search|query/i.test([form.action, form.role, e.name, e.placeholder].join(' '));
  if (art === 'info') return { beschriftung: was, kritisch, host: location.hostname };
  const geheim = e.type === 'password' || /cc-|card|iban|one-time-code/i.test(e.autocomplete || '') || /(passwor|kennwort|card.?num|kartennummer|cvc|cvv|iban|\bpin\b|\btan\b)/i.test([e.name, e.id, e.placeholder, e.getAttribute('aria-label')].join(' '));
  if (art === 'tippen' && geheim) return { fehler: 'Passwoerter, Karten- und Kontodaten gibt nur der Nutzer selbst ein. Bitte ihn darum.' };
  e.scrollIntoView({ block: 'center', inline: 'nearest' });
  const alt = e.style.outline; e.style.outline = '3px solid #f2b84b'; setTimeout(() => { e.style.outline = alt; }, 700);
  if (art === 'klick') {
    const r = e.getBoundingClientRect(), o = { bubbles: true, cancelable: true, composed: true, view: window, clientX: r.x + r.width / 2, clientY: r.y + r.height / 2, button: 0 };
    for (const t of ['pointerover', 'pointerenter', 'mouseover', 'pointerdown', 'mousedown']) e.dispatchEvent(new (t.startsWith('p') ? PointerEvent : MouseEvent)(t, o));
    e.focus?.(); for (const t of ['pointerup', 'mouseup']) e.dispatchEvent(new (t.startsWith('p') ? PointerEvent : MouseEvent)(t, o));
    e.click(); return { was };
  }
  e.focus();
  if (e.tagName === 'SELECT') {
    const q = text.trim().toLowerCase(), o = [...e.options].find(x => x.text.trim().toLowerCase() === q || x.value.toLowerCase() === q) || [...e.options].find(x => x.text.toLowerCase().includes(q));
    if (!o) return { fehler: 'Diesen Eintrag gibt es nicht: ' + [...e.options].map(x => x.text.trim()).join(', ').slice(0, 500) };
    e.value = o.value; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); return { was };
  }
  if (e.isContentEditable) { getSelection().selectAllChildren(e); document.execCommand('insertText', false, text); }
  else if ('value' in e) {
    const P = e.tagName === 'TEXTAREA' ? HTMLTextAreaElement : HTMLInputElement;
    Object.getOwnPropertyDescriptor(P.prototype, 'value').set.call(e, text);
    e.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: text })); e.dispatchEvent(new Event('change', { bubbles: true }));
  } else return { fehler: `Element ${nr} ist kein Textfeld.` };
  if (enter) {
    const k = { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true, cancelable: true, composed: true };
    const weiter = e.dispatchEvent(new KeyboardEvent('keydown', k)); e.dispatchEvent(new KeyboardEvent('keypress', k)); e.dispatchEvent(new KeyboardEvent('keyup', k));
    if (weiter && form && e.tagName === 'INPUT') form.requestSubmit ? form.requestSubmit() : form.submit();
  }
  return { was };
}
function seiteScrollen(richtung) {
  let z = document.scrollingElement; const passt = e => e.scrollHeight > e.clientHeight + 50 && /(auto|scroll)/.test(getComputedStyle(e).overflowY);
  if (z.scrollHeight <= innerHeight + 50) { let e = document.elementFromPoint(innerWidth / 2, innerHeight / 2); while (e && !passt(e)) e = e.parentElement; if (e) z = e; }
  const h = z.clientHeight * 0.85; z.scrollTo({ top: { runter: z.scrollTop + h, hoch: z.scrollTop - h, anfang: 0, ende: z.scrollHeight }[richtung] ?? z.scrollTop, behavior: 'instant' });
  return { prozent: Math.round(100 * z.scrollTop / Math.max(1, z.scrollHeight - z.clientHeight)) };
}

// ---------- Auftraege der App ----------
const tun = {
  async oeffnen({ url, tab }) {
    if (!/^https?:\/\//i.test(url)) throw new Error('Nur http- und https-Adressen.');
    const s = await laden(); let t;
    if (tab) { t = await finden(tab); await chrome.tabs.update(t.id, { url }); }
    else {
      // Eigenes Fenster, damit deine Tabs ungestoert bleiben
      const f = s.fenster && await chrome.windows.get(s.fenster).catch(() => null);
      if (f) t = await chrome.tabs.create({ windowId: f.id, url, active: true });
      else { const w = await chrome.windows.create({ url, focused: false, width: 1200, height: 850 }); s.fenster = w.id; t = w.tabs[0]; }
      if (!s.eigene.includes(t.id)) s.eigene.push(t.id);
    }
    s.zuletzt = t.id; await sichern(); const g = await geladen(t.id); marke(t.id); return kurz(g);
  },
  async tabs() { const s = await laden(), l = []; for (const id of [...s.eigene, ...s.frei]) { const t = await chrome.tabs.get(id).catch(() => null); if (t) l.push({ ...kurz(t), freigegeben: s.frei.includes(id) }); } return l; },
  async lesen({ tab }) { const t = await finden(tab); return { ...kurz(t), ...await inSeite(t, seiteLesen) }; },
  async element({ tab, element }) { return inSeite(await finden(tab), seiteElement, [element, 'info', '', false]); },
  async klick({ tab, element }) { const t = await finden(tab), s = await laden(); s.neu = null; const r = await inSeite(t, seiteElement, [element, 'klick', '', false]); const g = await geladen(t.id); return { ...kurz(g), ...r, neu: s.neu }; },
  async tippen({ tab, element, text, enter }) { const t = await finden(tab); const r = await inSeite(t, seiteElement, [element, 'tippen', text, !!enter]); return { ...kurz(enter ? await geladen(t.id) : t), ...r }; },
  async scrollen({ tab, richtung }) { const t = await finden(tab); return { tab: t.id, ...await inSeite(t, seiteScrollen, [richtung]) }; },
  async bild({ tab }) {
    const t = await finden(tab), f = await chrome.windows.get(t.windowId);
    if (f.state === 'minimized') await chrome.windows.update(f.id, { state: 'normal', focused: false });
    const vorher = (await chrome.tabs.query({ windowId: t.windowId, active: true }))[0];
    if (!t.active) { await chrome.tabs.update(t.id, { active: true }); await warte(400); }
    const daten = await chrome.tabs.captureVisibleTab(t.windowId, { format: 'jpeg', quality: 88 });
    if (vorher && vorher.id !== t.id) await chrome.tabs.update(vorher.id, { active: true }).catch(() => {});
    return { ...kurz(t), daten };
  },
  async schliessen({ tab }) { const s = await laden(); if (!s.eigene.includes(tab)) throw new Error('Nur eigene Tabs darf ich schliessen.'); await chrome.tabs.remove(tab); return {}; }
};

// ---------- Verbindung zur App ----------
function verbinden() {
  if (ws && ws.readyState <= 1) return;
  const w = ws = new WebSocket(ADRESSE);
  w.onopen = async () => { const s = await laden(); for (const id of [...s.eigene, ...s.frei]) marke(id); };
  w.onmessage = async e => {
    const d = JSON.parse(e.data); if (d.art === 'puls') return;
    const antwort = o => { if (w.readyState === 1) w.send(JSON.stringify({ id: d.id, ...o })); };
    try { if (!Object.hasOwn(tun, d.art)) throw new Error('Unbekannter Auftrag.'); antwort({ daten: await tun[d.art](d) }); } catch (x) { antwort({ fehler: x.message || String(x) }); }
  };
  w.onclose = () => { if (ws === w) ws = null; setTimeout(verbinden, 4000); };
  w.onerror = () => {};
}
chrome.alarms.create('verbinden', { periodInMinutes: 0.5 });    // weckt die Erweiterung, wenn die App spaeter startet
chrome.alarms.onAlarm.addListener(verbinden);
chrome.runtime.onStartup.addListener(verbinden); chrome.runtime.onInstalled.addListener(verbinden);
verbinden();
