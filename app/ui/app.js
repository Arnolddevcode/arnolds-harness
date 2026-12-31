import { tx, LOKAL, SPRACHE } from './sprache.js';
import { markdown, esc } from './markdown.js';
import { Takt } from './takt.js';
import * as E from './einstellungen.js';
import * as B from './browser.js';
import * as ST from './start.js'; import * as LADE from './laden.js';
import { reglerMitWarnung, kurz, KMAX_STRATA, alsK, ausK } from './kontext.js';

const $ = q => document.querySelector(q), ruf = window.qwen.ruf;
const el = (tag, klasse = '', html = '') => { const e = document.createElement(tag); if (klasse) e.className = klasse; if (html) e.innerHTML = html; return e; };
const zahl = n => Math.round(n).toLocaleString(LOKAL);
const dauer = ms => ms < 60000 ? `${Math.max(1, Math.round(ms / 1000))} s` : `${Math.floor(ms / 60000)} min ${Math.round(ms % 60000 / 1000)} s`;
const name = p => String(p || '').split(/[\\/]/).filter(Boolean).pop() || '';

let chats = [], chat = null, einst = {}, verb = {}, eigenerPc = false, anhang = [], offeneFrage = null, nachStart = null, ladeEnde = false;
const schritte = new Map();          // Werkzeug-Aufruf -> Zeile im Verlauf
const takt = new Takt($('#takt canvas'), $('#taktText'));
const arbeitet = () => !!chat && chat.status !== 'ruhe';

const STUFEN = [
  ['fragen', tx('Alles fragen'), tx('Lesen und suchen geht frei. Jede Änderung, jeder Befehl und jede Webseite fragt dich.')],
  ['mittel', tx('Mittel'), tx('Dateien im Projekt ändern geht frei. Befehle, neue Webseiten und Löschen fragen dich.')],
  ['lauto', 'LAuto', tx('Das Modell entscheidet bei jeder Aktion selbst, ob es dich fragt. Mehreres löschen fragt immer.')],
  ['onlydel', 'Onlydel', tx('Das Modell kann fast alles ohne dich tun. Nur mehreres löschen hält es an.')]
];
const ZUSATZ = tx('Kaufen, Senden und Löschen auf Webseiten fragt in jeder Stufe.');

// wort = was das Modell gesagt bekommt. Nur wenn es wechselt, muss das Gespraech neu eingelesen werden.
const LEVEL = [
  ['auto', 'Auto', tx('Standard. Qwen wählt bei jeder Nachricht selbst die passende Stufe (dauert etwa 1 s). Wechselt sie, liest es das Gespräch einmal neu ein.'), null],
  ['aus', tx('Aus'), tx('Antwortet sofort. Schnell, macht aber mehr Fehler.'), 'aus'],
  ['low', 'Low', tx('Fasst sich kurz. Höchstens 1.000 Tokens Nachdenken je Schritt.'), 'low'],
  ['medium', 'Medium', tx('Denkt wie High, hört aber nach 2.500 Tokens auf.'), 'high'],
  ['high', 'High', tx('Höchstens 12.000 Tokens Nachdenken je Schritt.'), 'high'],
  ['xhigh', 'xHigh', tx('Prüft gründlicher. Höchstens 24.000 Tokens.'), 'xhigh'],
  ['max', 'Max', tx('Denkt wie xHigh, darf aber bis 48.000 Tokens gehen. Das können viele Minuten sein.'), 'xhigh']
];
const denkLevel = () => LEVEL.slice(1).find(l => l[0] === (chat?.denken ?? einst.denken)) || LEVEL[4];
const denkAuto = () => chat ? !!chat.auto : einst.denken === 'auto';
const denkName = () => denkAuto() ? chat?.messages.length ? `Auto (${denkLevel()[1]})` : 'Auto' : denkLevel()[1];      // vor der ersten Nachricht ist noch nichts gewaehlt

// ---------- Seitenleiste ----------
function listeZeigen() {
  const q = $('#suche').value.trim().toLowerCase(), l = chats.filter(c => !q || (c.titel + c.ordner).toLowerCase().includes(q)), gruppen = new Map();
  for (const c of l) { const g = c.projekt ? c.ordner : ''; if (!gruppen.has(g)) gruppen.set(g, []); gruppen.get(g).push(c); }
  const n = $('#liste'); n.textContent = '';
  if (!l.length) n.append(el('div', 'leer', q ? tx('Nichts gefunden.') : tx('Noch keine Gespräche.')));
  for (const [g, cs] of gruppen) {
    const t = el('div', 'gruppe'); t.textContent = g ? name(g) : tx('Ohne Projekt'); t.title = g; n.append(t);
    for (const c of cs) {
      const e = el('div', 'eintrag' + (c.id === chat?.id ? ' an' : '')), b = el('button'), s = el('span'); s.textContent = c.titel;
      const p = c.status !== 'ruhe' ? c.status : c.neues ? 'neues' : ''; if (p) b.append(el('i', 'punkt ' + p));
      b.append(s); b.title = c.titel; b.onclick = () => oeffnen(c.id);
      const w = el('button', 'weg', '×'); w.ariaLabel = tx('Gespräch löschen'); w.title = tx('Löschen');
      w.onclick = async () => { if (await ruf('loeschen', c.id)) { chats = chats.filter(x => x.id !== c.id); if (chat?.id === c.id) { chat = null; zeigen(); } listeZeigen(); } };
      e.append(b, w); n.append(e);
    }
  }
}
// PC-Steuerung: ein/aus direkt in der Seitenleiste
function computerZeigen() {
  const b = $('[data-v=computer]'), an = einst.computer !== false; b.hidden = !einst.computerDa;
  b.classList.toggle('an', an); b.ariaChecked = an; b.querySelector('em').textContent = an ? tx('an') : tx('aus');
}
function verbZeigen(v) {
  const war = verb?.server; verb = v; const s = v.server;
  const setz = (k, an, text, startet) => { const b = $(`[data-v=${k}]`); b.classList.toggle('an', an); b.classList.toggle('startet', !!startet); b.querySelector('em').textContent = text; };
  setz('server', s.an, s.an ? s.voll > s.kontext ? tx`${kurz(s.kontext)}, wächst bis ${kurz(s.voll)}` : tx`${kurz(s.kontext)} Kontext` : s.startet ? s.lage?.art === 'laedt' ? tx('wird eingerichtet') : tx('lädt') : s.eingerichtet === false ? tx('einrichten') : tx('aus'), s.startet); $('[data-v=whatsapp]').hidden = !eigenerPc;
  const p = v.plugins || { an: 0, zahl: 0, fehler: 0 }; $('[data-v=plugins]').hidden = !p.zahl; setz('plugins', p.an > 0, p.fehler ? `${p.fehler} ${tx('getrennt')}` : `${p.an} ${tx('verbunden')}`); $('[data-v=plugins]').classList.toggle('fehler', p.fehler > 0);
  kopfZeigen(); setz('browser', v.browser, tx(v.browser ? 'verbunden' : 'aus')); setz('whatsapp', v.whatsapp.verbunden, tx(v.whatsapp.verbunden ? v.whatsapp.fern ? 'unterwegs' : 'verbunden' : 'aus'));
  if (v.browser && $('#dialog').open && $('#dialog').dataset.art === 'browser' && $('#dialog .wegweiser')) browserDialog();
  if (s.an && $('#dialog').open && $('#dialog').dataset.art === 'server') { const f = nachStart; nachStart = null; f?.(); if (!ladeEnde) { ladeEnde = true; LADE.fertig().then(() => { ladeEnde = false; const d = $('#dialog'); if (d.open && d.dataset.art === 'server') d.close(); if (!f) nachDemLaden(); }); } }      // die wartende Nachricht geht sofort raus, das Fenster schliesst nach dem weichen Ende
  else if (s.an) { if (LADE.laeuft()) LADE.fertig(); if (war && !war.an && !$('#dialog').open && !arbeitet()) nachDemLaden(true); }
}

// Das Modell ist gerade zum ersten Mal fertig geladen: einmal anbieten, es auf diesen PC abzustimmen. Danach der Browser
async function nachDemLaden(still) { if (verb.server?.fest) return still || browserAnbieten(); if (await ST.optimierFrage() !== 'ja' && !still) browserAnbieten(); }

// ---------- Verlauf ----------
const unten = () => { const v = $('#verlauf'); return v.scrollHeight - v.scrollTop - v.clientHeight < 90; };
let klebt = true;
function mit(tun) { const k = klebt; tun(); if (k) $('#verlauf').scrollTop = 1e9; }
$('#verlauf').addEventListener('scroll', () => { klebt = unten(); $('#nachUnten').hidden = klebt; });
$('#nachUnten').onclick = () => { klebt = true; $('#verlauf').scrollTo({ top: 1e9, behavior: 'smooth' }); };
const bildUrl = d => { const t = d.split(/[\\/]/); return `bild://${t.at(-2)}/${t.at(-1)}`; };
function bilder(l) { const d = el('div', 'bilder'); for (const b of l) { const i = el('img'); i.src = bildUrl(typeof b === 'string' ? b : b.datei); i.alt = b._name || tx('Bild'); i.onclick = () => { $('#lupe img').src = i.src; $('#lupe').hidden = false; }; i.onload = () => { if (klebt) $('#verlauf').scrollTop = 1e9; }; d.append(i); } return d; }
$('#lupe').onclick = () => { $('#lupe').hidden = true; };

const host = u => { try { return new URL(u).hostname; } catch { return u; } };
const WAS = {
  Read: i => [tx('Liest'), i.file_path], Write: i => [tx('Schreibt'), i.file_path], Edit: i => [tx('Ändert'), i.file_path], Glob: i => [tx('Sucht Dateien'), i.pattern], Grep: i => [tx('Durchsucht'), i.pattern],
  PowerShell: i => [i.hintergrund ? tx('Startet im Hintergrund') : tx('Führt aus'), i.command], Process: i => [i.aktion === 'beenden' ? tx('Beendet') : tx('Schaut nach'), i.id], TodoWrite: () => [tx('Aktualisiert den Plan'), ''], AskUser: i => [tx('Fragt dich'), i.frage],
  Computer: i => { const a = i.aktion, p = i.x != null ? ` ${i.x},${i.y}` : ''; return a === 'bild' ? [tx('Schaut auf den Bildschirm'), ''] : a === 'zoom' ? [tx('Schaut genauer hin'), ''] : a === 'tippen' ? [tx('Tippt'), String(i.text || '').slice(0, 60)] : a === 'taste' ? [tx('Drückt'), i.taste] : a === 'schritte' ? [tx('Bedient den PC'), tx`${(i.schritte || []).length} Schritte`] : a === 'fenster' ? [tx('Listet Fenster'), ''] : a === 'elemente' ? [tx('Liest die Bedienelemente'), i.titel || ''] : a === 'fokus' ? [tx('Holt Fenster nach vorne'), i.titel] : [tx('Klickt am PC'), a + p]; },
  WebSearch: i => [tx('Sucht im Web'), i.query], WebFetch: i => [tx('Liest Seite'), host(i.url)], BrowserOpen: i => [tx('Öffnet im Browser'), i.url], BrowserTabs: () => [tx('Listet Tabs'), ''], BrowserRead: i => [tx('Liest im Browser'), i.suche || ''], BrowserClick: i => [tx('Klickt'), `[${i.element ?? ''}]`], BrowserType: i => [tx('Tippt'), i.text], BrowserScroll: i => [tx('Scrollt'), i.richtung], BrowserScreenshot: () => [tx('Sieht sich die Seite an'), ''], BrowserClose: () => [tx('Schließt Tab'), ''],
  Screenshot: i => [tx('Macht Screenshot'), i.url || i.fenster || tx('Bildschirm')], ReferenceImages: i => [tx('Sucht Referenzbilder'), i.suche], FilmRender: i => [i.art === 'voll' ? tx('Rendert den Film') : i.art === 'fertig' ? tx('Setzt den Film zusammen') : i.art === 'pruefen' ? tx('Prueft den Film') : tx('Rendert Probebilder'), i.welten ? tx`Szenen ${i.welten}` : i.skript || 'film.py'], MaterialSuchen: i => [tx('Sucht freies Material bei Poly Haven'), i.suche], MaterialLaden: i => [tx('Laedt freies Material von Poly Haven'), i.namen], MeasureShape: i => [tx('Misst die Form'), i.suche || i.bild], ImageCompare: () => [tx('Vergleicht mit der Vorlage'), ''], ImageTrace: i => [tx('Zeichnet Logo nach'), name(i.bild || '')], ImageMeasure: i => [tx('Vermisst Bild'), name(i.bild || '')], ImageParts: i => [tx('Zerlegt Bild in Teile'), name(i.bild || '')], ImageDepth: i => [tx('Misst Tiefe im Bild'), name(i.bild || '')], ImageCrop: () => [tx('Sieht sich Details an'), ''], VideoRecord: i => [tx('Nimmt Video auf'), name(i.ziel || '')], VideoView: i => [tx('Sieht sich Video an'), name(i.datei || '')], VideoMeasure: i => [tx('Vermisst Vorlage-Video'), name(i.vorlage || '')], VideoCompare: i => [tx('Vergleicht mit dem Vorlage-Video'), name(i.ergebnis || '')], VideoRechnen: () => [tx('Misst und rechnet im Video'), ''],
  ToolSearch: i => [tx('Sucht Werkzeug'), i.suche], Skill: i => [tx('Nutzt Skill'), i.name], SkillSearch: i => [tx('Sucht Skills'), i.suche], SkillInstall: i => [tx('Installiert Skill'), i.quelle], SkillCreate: i => [tx('Legt Skill an'), i.name], McpSearch: i => [tx('Sucht Plugins'), i.suche], McpAdd: i => [tx('Richtet Plugin ein'), i.name], Notizen: () => [SPRACHE === 'en' ? 'Notes' : 'Notizen', '']
};
const wasTut = (n, i, plugin, tool) => !plugin && WAS[n] ? WAS[n](i || {}) : [(plugin ? plugin + ': ' : '') + (tool || n).replace(/[_-]+/g, ' '), Object.values(i || {}).filter(x => ['string', 'number'].includes(typeof x)).join(', ')];
const pfadArt = new Set(['Read', 'Write', 'Edit']);
function schritt(klasse, was, ziel = '') {
  const d = el('div', 'schritt ' + klasse, '<i class="marke2"></i><button aria-expanded="false"><span class="was"></span><span class="ziel"></span><span class="kurz"></span></button><div class="klapp"><div></div></div>');
  d.querySelector('.was').textContent = was; d.querySelector('.ziel').textContent = ziel;
  const b = d.querySelector('button'); b.onclick = () => b.setAttribute('aria-expanded', d.classList.toggle('offen')); d.innen = d.querySelector('.klapp > div'); return d;
}
function werkzeugZeile(b, laeuft) {
  const [was, ziel] = wasTut(b.name, b.input, b._plugin, b._tool), d = schritt(laeuft ? 'laeuft' : '', was, pfadArt.has(b.name) ? name(ziel) : String(ziel || '').replace(/\s+/g, ' ').slice(0, 200));
  d.title = pfadArt.has(b.name) ? ziel || '' : ''; d.block = b; schritte.set(b.id, d);
  if (b.name === 'PowerShell') { const r = el('div', 'roh befehl'); r.textContent = b.input?.command || ''; d.innen.append(r); }
  if (b.name === 'Notizen') notizenZeigen(d, b.input || {});
  d.aus = el('div', 'roh'); d.aus.hidden = true; d.innen.append(d.aus); return d;
}
function notizenZeigen(d, i) {
  const n = el('div', 'notizen'), liste = (l, titel) => { if (!Array.isArray(l) || !l.length) return; if (titel) { const h = el('p'); h.textContent = titel; n.append(h); } const u = el('ul'); for (const t of l) { const x = el('li'); x.innerHTML = markdown(String(t)); u.append(x); } n.append(u); };
  liste(i.erkenntnisse); liste(i.offen, tx('Darüber denkt Qwen weiter nach')); d.innen.append(n); d.classList.add('notiz', 'offen'); d.querySelector('button').setAttribute('aria-expanded', true);
}
function diffZeigen(x) {
  const d = el('div', 'diff'), z = (k, v, t) => { const e = el('div', k); e.textContent = v + t; d.append(e); };
  x.vor?.forEach(t => z('', '  ', t)); x.weg.forEach(t => z('minus', '− ', t)); x.dazu.forEach(t => z('plus', '+ ', t)); x.nach?.forEach(t => z('', '  ', t));
  if (x.plus > 200 || x.minus > 200) z('', '', tx('  … gekürzt')); return d;
}
function ergebnis(id, b) {
  const d = schritte.get(id); if (!d) return; const ui = b._ui || {};
  d.classList.remove('laeuft', 'gut', 'fehler'); d.classList.add(ui.fehler || b.is_error ? 'fehler' : 'gut');
  d.querySelector('.kurz').textContent = [tx(ui.kurz || ''), ui.dauer > 1500 ? dauer(ui.dauer) : ''].filter(Boolean).join(', ');
  const text = typeof b.content === 'string' ? b.content : b.content.filter(x => x.type === 'text' && !x._folge).map(x => x.text).join('\n'), bl = Array.isArray(b.content) ? b.content.filter(x => x.type === 'bild' && !x._folge) : [];
  if (ui.diff) {
    d.aus.hidden = true; d.innen.append(diffZeigen(ui.diff));
    const zur = el('button', 'neben'); zur.textContent = ui.zurueck ? tx('Rückgängig gemacht') : tx('Rückgängig machen'); zur.disabled = !!ui.zurueck;
    zur.onclick = async () => { try { if (await ruf('rueckgaengig', chat.id, id)) { zur.textContent = tx('Rückgängig gemacht'); zur.disabled = true; } } catch { zur.textContent = tx('Ging nicht, die Datei ist gesperrt oder weg'); } };
    const zeig = el('button', 'neben'); zeig.textContent = tx('Im Ordner zeigen'); zeig.onclick = () => ruf('dateiZeigen', chat.id, d.block.input.file_path); d.innen.append(zur, zeig);
  } else if (d.block.name !== 'Notizen' || b.is_error) { d.aus.hidden = false; d.aus.textContent = text.length > 20000 ? text.slice(0, 20000) + '\n…' : text; }
  if (bl.length) d.after(bilder(bl));
}
function gedanken(text, live) { const d = schritt(live ? 'denkt' : '', live ? tx('Denkt nach') : tx('Gedanken')); d.aus = el('div', 'gedanken'); d.aus.textContent = text; d.innen.append(d.aus); return d; }
const ohneBilder = t => t.replace(/^\s*SENDEBILD:.*$/gim, '').trim();
function textBlock(t) { const d = el('div', 'qwen'), m = el('div', 'md'); m.innerHTML = markdown(ohneBilder(t)); d.append(m); return d; }

// Ultracode: Ein Zwischenstand ist keine Antwort. Er steht eingeklappt in der Zeile der Pruefrunde, die danach beginnt
function pruefZeile(m, text) {
  const d = schritt('pruefung', tx`Prüfrunde ${m._pruefrunde} von höchstens ${m._pruefrunden}`, tx('geht deinen Auftrag am Ergebnis durch')), p = el('p', 'vorstand');
  p.textContent = tx('Stand vor dieser Runde:'); d.innen.append(p, textBlock(text)); return d;
}
// Mitten in der Pruefung gestoppt: Dann ist der Zwischenstand das, was du hast
function pruefungOffen() {
  const d = [...document.querySelectorAll('#inhalt .pruefung')].at(-1); if (!d || arbeitet()) return;
  for (let n = d.nextElementSibling; n; n = n.nextElementSibling) if (n.matches('.qwen, .ich')) return;
  d.querySelector('.was').textContent = tx('Prüfung abgebrochen'); d.querySelector('.ziel').textContent = tx('das ist der letzte Stand'); d.querySelector('.vorstand').remove(); d.classList.add('offen'); d.querySelector('button').setAttribute('aria-expanded', true);
}
function nachrichtZeigen(m, frisch) {
  const z = $('#inhalt'); if (m._versteckt) return;
  if (m._zusammenfassung) { const t = el('div', 'trenner'); t.textContent = tx('Ab hier arbeitet Qwen mit einer Zusammenfassung'); const s = gedanken(m._zusammenfassung); s.querySelector('.was').textContent = tx('Zusammenfassung ansehen'); z.append(t, s); return; }
  const inhalt = typeof m.content === 'string' ? [{ type: 'text', text: m.content }] : m.content;
  if (m.role === 'user') {
    for (const b of inhalt) if (b.type === 'tool_result') ergebnis(b.tool_use_id, b);
    const bl = inhalt.filter(b => b.type === 'bild' && !b._folge), t = inhalt.filter(b => b.type === 'text' && !b._folge).map(b => b._anzeige ?? b.text).filter(Boolean).join('\n');
    const ak = inhalt.filter(b => b._datei).map(b => b._datei);
    if (bl.length || t || ak.length) ichZeigen(t, bl, m._von === 'whatsapp', frisch, ak); return;
  }
  if (m._pruefrunde) { for (const b of inhalt) if (b.type === 'thinking' && b.thinking.trim()) z.append(gedanken(b.thinking)); z.append(pruefZeile(m, inhalt.filter(b => b.type === 'text').map(b => b.text).join('\n\n'))); return; }
  for (const b of inhalt) if (b.type === 'thinking' && b.thinking.trim()) z.append(gedanken(b.thinking)); else if (b.type === 'text' && ohneBilder(b.text)) z.append(textBlock(b.text)); else if (b.type === 'tool_use') z.append(werkzeugZeile(b, frisch));
  if (m._bilder?.length) z.append(bilder(m._bilder));
  if (m._gestoppt) hinweis(tx('Hier hast du gestoppt.'), false, m === chat.messages.at(-1) ? tx('Weitermachen') : '', async () => { const r = await ruf('senden', chat.id, { text: tx('Mach genau da weiter, wo du aufgehört hast.'), bilder: [] }); if (r?.art === 'server_aus') serverDialog(); });
  if (!inhalt.some(b => b.type === 'tool_use') && m._stat) {
    const s = el('div', 'stat'), k = el('button'); k.textContent = tx('Kopieren'); k.onclick = () => { ruf('kopieren', inhalt.filter(b => b.type === 'text').map(b => b.text).join('\n')); k.textContent = tx('Kopiert'); setTimeout(() => { k.textContent = tx('Kopieren'); }, 1400); };
    const t = el('span'); t.textContent = `${zahl(m._stat.tps)} tok/s${m._dauer ? tx`, fertig in ${dauer(m._dauer)}` : ''}`; t.title = tx`${zahl(m._stat.gelesen)} Tokens neu gelesen, ${zahl(m._stat.cache)} aus dem Speicher, ${zahl(m._stat.aus)} geschrieben`; s.append(t, k); z.append(s);
  }
}
const akte = n => { const d = el('div', 'akte', '<em></em><span></span>'); d.firstChild.textContent = (/\.(\w{1,5})$/.exec(n)?.[1] || tx('Datei')).toLowerCase() === 'eml' ? tx('Mail') : (/\.(\w{1,5})$/.exec(n)?.[1] || tx('Datei')); d.lastChild.textContent = n.replace(/ \w{5}\.eml$/, ''); d.title = n; return d; };
function ichZeigen(t, bl, wa, frisch, ak = []) { const d = el('div', 'ich' + (frisch ? ' frisch' : '')); if (wa) d.append(el('div', 'herkunft', tx('Per WhatsApp'))); if (bl.length) d.append(bilder(bl)); if (ak.length) { const a = el('div', 'akten'); a.append(...ak.map(x => akte(x.name))); d.append(a); } if (t) { const x = el('div'); x.textContent = t; d.append(x); } $('#inhalt').append(d); }
function hinweis(t, fehler, knopf, tun, ...mehr) { const d = el('div', 'hinweis' + (fehler ? ' fehler' : '')); d.textContent = t; for (const [k, f] of [[knopf, tun], ...mehr]) if (k) { const b = el('button'); b.textContent = k; b.onclick = () => { d.remove(); f(); }; d.append(b); } $('#inhalt').append(d); return d; }
// Qwen (Strata) neu starten und danach weitermachen: hilft, wenn die Engine festhaengt (z.B. nimmt keine Bilder mehr an)
async function neuStarten() { nachStart = weiter; try { await ruf('serverNeustart', chat?.id); ladeDialog(); } catch (e) { nachStart = null; hinweis(e.message, true); } }

// ---------- Live-Antwort ----------
let live = null;
const liveWeg = () => { live?.wurzel.remove(); live = null; };
function liveNeu() { liveWeg(); live = { wurzel: el('div'), b: [] }; $('#inhalt').append(live.wurzel); }
function liveBlock(i, typ, n) {
  const b = { typ, text: '', gezeigt: 0, drin: 0, name: n };
  if (typ === 'thinking') b.el = gedanken('', true); else if (typ === 'tool_use') { b.el = schritt('laeuft', wasTut(n, {})[0] || n); } else { b.el = el('div', 'qwen schreibt', '<div class="md"></div>'); }
  live.b.filter(Boolean).forEach(x => x.el.classList.remove('schreibt', 'denkt')); live.b[i] = b; live.wurzel.append(b.el);
}
// Nur das Neue anhaengen, in Bloecken zu rund 2.000 Zeichen: so bleibt der Aufwand gleich, egal wie lang die Gedanken schon sind
function dazu(d, neu) {
  const block = t => { const s = el('div'); s.append(document.createTextNode(t)); d.append(s); return s; };
  let s = d.lastElementChild || block('');
  while (neu) {
    const i = s.firstChild.length > 2000 ? neu.indexOf('\n') : -1;
    if (i < 0 && neu.length < 4000) { s.firstChild.appendData(neu); break; }
    const j = i >= 0 ? i : neu.indexOf('\n', 2000); if (j < 0) { s.firstChild.appendData(neu); break; }
    s.firstChild.appendData(neu.slice(0, j)); neu = neu.slice(j + 1); s = block('');
  }
}
// Das Modell liefert Text in Schueben; hier laeuft er gleichmaessig nach
// (25-mal je Sekunde statt bei jedem Bildschirmtakt: die CPU braucht das Modell)
setInterval(() => {
  if (!live || document.hidden) return;
  for (const b of live.b) {
    const auf = b?.typ === 'thinking' && b.el.classList.contains('offen');      // zugeklappte Gedanken kosten nichts
    if (!b || (b.gezeigt >= b.text.length && !(auf && b.drin < b.gezeigt))) continue;
    // Lange Antworten kosten je Bild mehr: dann seltener malen, hoechstens rund 5 % eines Kerns
    const t0 = performance.now(); if (t0 < (b.naechstes || 0)) continue;
    b.gezeigt += Math.max(1, Math.ceil((b.text.length - b.gezeigt) / 5)); b.gezeigt = Math.min(b.gezeigt, b.text.length); const t = b.text.slice(0, b.gezeigt);
    mit(() => {
      if (b.typ === 'text') b.el.firstChild.innerHTML = markdown(ohneBilder(t));
      else if (b.typ === 'thinking') { if (auf) { dazu(b.el.aus, b.text.slice(b.drin, b.gezeigt)); b.drin = b.gezeigt; b.el.aus.scrollTop = 1e9; } b.el.querySelector('.ziel').textContent = t.slice(-90).replace(/\s+/g, ' '); }
      else { b.el.querySelector('.kurz').textContent = b.text.length > 300 ? tx`${zahl(b.text.length)} Zeichen` : ''; const m = /"(?:file_path|command|url|query|pattern|suche)":\s*"((?:[^"\\]|\\.)*)/.exec(t); if (m) b.el.querySelector('.ziel').textContent = m[1].replace(/\\\\/g, '\\').slice(0, 160); }
    });
    b.naechstes = performance.now() + (performance.now() - t0) * 20;
  }
}, 40);

// ---------- Gespraech zeigen ----------
function zeigen() {
  const z = $('#inhalt'); z.textContent = ''; schritte.clear(); live = null; klebt = true; $('#nachUnten').hidden = true; takt.leer();
  kopfZeigen(); planZeigen(); frageZeigen(chat?.offen || null); postZeigen(chat?.post || []);
  if (!chat || !chat.messages.length) return startZeigen();
  for (const m of chat.messages) nachrichtZeigen(m);
  if (chat.strom) { liveNeu(); chat.strom.bloecke.forEach((b, i) => { if (b) { liveBlock(i, b.typ, b.name); live.b[i].text = b.text; } }); }
  if (arbeitet()) for (const d of schritte.values()) if (!d.matches('.gut, .fehler')) d.classList.add('laeuft');
  pruefungOffen(); const l = chat.messages.at(-1); if (!arbeitet() && l?.role === 'user' && !l._versteckt) hinweis(tx('Hier wurde unterbrochen.'), false, tx('Weitermachen'), weiter);
  $('#verlauf').scrollTop = 1e9; standZeigen(chat.status);
}
function startZeigen() {
  const s = el('div', 'start'), h = el('h2'), p = el('p'), w = el('div', 'wege');
  h.textContent = chat?.projekt ? tx`Was machen wir in ${name(chat.ordner)}?` : tx('Was machen wir?');
  p.textContent = chat?.projekt ? tx('Qwen kann hier Dateien lesen und ändern, Befehle ausführen und das Ergebnis selbst ansehen.') : tx('Ohne Projekt landen neue Dateien in einer eigenen Ablage für dieses Gespräch. Wähle unten einen Ordner, wenn Qwen an deinem Projekt arbeiten soll.');
  const ideen = chat?.projekt ? [tx('Erklär mir, wie dieses Projekt aufgebaut ist'), tx('Such nach Fehlern und schlag mir die drei wichtigsten Korrekturen vor'), tx('Starte das Projekt und mach einen Screenshot')] : [tx('Bau mir ein kleines Spiel als HTML-Datei und teste es selbst'), tx('Such im Web nach '), tx('Such mir einen Skill für ')];
  for (const i of ideen) { const b = el('button'); b.textContent = i.trim() + (i.endsWith(' ') ? ' …' : ''); b.onclick = () => { $('#text').value = i; hoehe(); $('#text').focus(); }; w.append(b); }
  s.append(h, p, w); $('#inhalt').append(s); standZeigen('ruhe');
}
const fremdesModell = () => { const m = chat?.modell || einst.standardModell; return m && m !== 'strata' ? (einst.modelle || []).find(x => x.id === m) || null : null; };
const maxKontext = () => fremdesModell() ? chat?.maxKontext || fremdesModell().kontext : verb.server?.voll || verb.server?.kontext || chat?.maxKontext || 262144, grenze = () => Math.min(chat?.grenze || Infinity, maxKontext() * 0.87);
function kopfZeigen() {
  $('#titel').textContent = chat?.titel || tx('Neues Gespräch'); const t = chat?.tokens || 0, max = maxKontext(), gr = grenze(), k = $('#kontext');
  k.querySelector('.voll').style.strokeDasharray = `${t ? Math.max(2, Math.min(100, 100 * t / max)) : 0} 100`; k.querySelector('.strich').style.rotate = 360 * gr / max + 'deg'; k.classList.toggle('knapp', t > gr * 0.85);
  k.title = k.ariaLabel = tx`Kontext zu ${Math.round(100 * t / max)} % voll`;
  const o = $('#ordner'); o.textContent = chat?.projekt ? name(chat.ordner) : tx('Ohne Projekt'); o.title = chat?.ordner || tx('Projektordner wählen');
  const i = Math.max(0, STUFEN.findIndex(s => s[0] === (chat?.modus || einst.modus))); $('#stufe span').textContent = STUFEN[i][1]; $('#stufe').dataset.n = i + 1; $('#stufe').querySelectorAll('i').forEach((x, n) => x.classList.toggle('an', n <= i));
  const f = fremdesModell(); $('#modell').textContent = f ? f.name : strataName(); $('#modell').classList.toggle('cloud', !!f?.cloud); $('#modell').title = f ? `${f.modell}${f.cloud ? tx(', Cloud: Gespräche gehen an diesen Anbieter') : tx(', lokal')}` : tx`${verb.server?.modell?.echt || 'Qwen4'} auf diesem PC`;
  const u = chat?.ultra; $('#denken').textContent = u ? `${denkName()} + Ultracode` : tx`Denken: ${denkName()}`; $('#denken').classList.toggle('ultra', !!u);
}
function planZeigen(frisch) {
  const p = $('#plan'), t = chat?.todos || []; p.hidden = !t.length || (t.every(x => x.status === 'fertig') && !arbeitet()); if (p.hidden) return;
  const zu = p.dataset.zu === '1', f = t.filter(x => x.status === 'fertig').length, jetzt = t.find(x => x.status === 'in_arbeit'); p.textContent = '';
  const b = el('button'); b.textContent = tx`Plan, ${f} von ${t.length} fertig${zu && jetzt ? ': ' + jetzt.text : ''}`; b.ariaExpanded = !zu; b.onclick = () => { p.dataset.zu = zu ? '0' : '1'; planZeigen(); }; p.append(b);
  if (!zu) { const o = el('ol'); for (const x of t) { const l = el('li', ['fertig', 'in_arbeit'].includes(x.status) ? x.status : ''); l.textContent = x.text; o.append(l); } p.append(o); o.querySelector('.in_arbeit')?.scrollIntoView({ block: 'nearest' }); }
}
const postZeigen = l => { const p = $('#post'); p.hidden = !l.length; p.textContent = l.length ? tx`Kommt beim nächsten Schritt dran: ${l.join(' / ')}` : ''; };
function standZeigen(s) {
  if (chat) chat.status = s; const a = arbeitet(); $('#eingabe').classList.toggle('arbeitet', a); takt.stand(s); losZeigen();
  $('#text').placeholder = s === 'fragt' ? tx('Antworten oder sagen, was Qwen stattdessen tun soll') : a ? tx('Dazu schreiben, kommt beim nächsten Schritt dran') : tx('Was soll ich tun?');
}
function losZeigen() { const voll = $('#text').value.trim() || anhang.length, st = arbeitet() && !voll; $('#los').classList.toggle('stopp', st); $('#los').disabled = !voll && !st; $('#los').ariaLabel = st ? tx('Stoppen') : tx('Senden'); }

// ---------- Freigabe und Fragen ----------
function frageZeigen(f) {
  const d = $('#frage'); offeneFrage = f; d.hidden = !f; d.textContent = ''; if (!f) return;
  const h = el('h3'), p = el('p'), k = el('div', 'knoepfe');
  const knopf = (t, tun, klasse = '', taste = '') => { const b = el('button', 'knopf ' + klasse); b.textContent = t; if (taste) b.append(el('kbd', '', taste)); b.onclick = tun; k.append(b); return b; };
  const antw = a => {
    const felder = {}; if (a.ja) for (const i of d.querySelectorAll('[data-feld]')) { if (!i.value.trim()) { i.focus(); return; } felder[i.dataset.feld] = i.value.trim(); }
    return ruf('antworten', chat.id, f.id, { ...a, felder });
  };
  f.antworten = antw;
  if (f.typ === 'frage') { h.textContent = f.frage; p.textContent = f.optionen?.length ? tx('Auswählen oder unten frei antworten.') : tx('Unten antworten.'); d.append(h, p); f.optionen?.forEach((o, i) => knopf(o, () => antw({ ja: true, text: o }), i ? '' : 'haupt', String(i + 1))); d.append(k); if (!f.optionen?.length) $('#text').focus(); return; }
  const [was, ziel] = wasTut(f.werkzeug, f.input, f.plugin, f.tool); h.textContent = { PowerShell: tx('Darf Qwen diesen Befehl ausführen?'), Write: tx('Darf Qwen diese Datei schreiben?'), Edit: tx('Darf Qwen diese Datei ändern?'), BrowserOpen: tx('Darf Qwen diese Seite im Browser öffnen?'), WebFetch: tx('Darf Qwen diese Seite lesen?'), BrowserClick: tx('Darf Qwen hier klicken?'), BrowserType: tx('Darf Qwen hier etwas eingeben?'), Read: tx('Darf Qwen diese Datei lesen?'), SkillInstall: tx('Diesen Skill installieren?'), SkillCreate: tx('Diesen Skill anlegen?'), McpAdd: tx('Dieses Plugin einrichten?') }[f.werkzeug] || (f.plugin ? tx`Darf Qwen ${f.plugin} benutzen?` : tx`Darf Qwen das tun? ${was}`);
  p.textContent = f.grund; d.append(h, p);
  if (f.werkzeug === 'Edit') { const x = el('div', 'roh befehl'); x.textContent = f.input.file_path; d.append(x, diffZeigen({ weg: f.input.old_string.split('\n').slice(0, 80), dazu: f.input.new_string.split('\n').slice(0, 80) })); }
  else { const r = el('div', 'roh'); r.textContent = f.werkzeug === 'Write' ? `${f.input.file_path}\n\n${f.input.content.slice(0, 3000)}` : f.werkzeug === 'BrowserClick' ? `${f.element}\n${f.host}` : f.werkzeug === 'BrowserType' ? `${f.input.text}${f.input.enter ? tx('\n(und Enter drücken)') : ''}` : f.vorschau ? f.vorschau : f.werkzeug === 'McpAdd' ? f.input.url || [f.input.befehl, ...(Array.isArray(f.input.args) ? f.input.args : [])].join(' ') : f.werkzeug === 'SkillCreate' ? `${f.input.name}: ${f.input.beschreibung}\n\n${f.input.anleitung}` : f.plugin ? JSON.stringify(f.input, null, 1) : f.input.command || f.input.url || f.input.file_path || ziel || JSON.stringify(f.input, null, 1); d.append(r); }
  if (f.felder?.length) { const x = el('div', 'schl'), p = el('small'); p.textContent = tx('Das Plugin braucht diese Angaben. Sie bleiben verschlüsselt auf diesem PC, das Modell bekommt sie nicht zu sehen.'); x.append(p); for (const y of f.felder) { const i = el('input', 'feld'); i.type = 'password'; i.dataset.feld = y.name; i.placeholder = i.ariaLabel = y.name + (y.info ? `: ${y.info}` : ''); i.autocomplete = 'off'; x.append(i); } d.append(x); }
  knopf(tx('Erlauben'), () => antw({ ja: true }), 'haupt', tx('Strg Enter')); if (f.merkbar) knopf(tx('In diesem Gespräch immer'), () => antw({ ja: true, merken: true })); knopf(tx('Ablehnen'), () => antw({ ja: false }), '', 'Esc'); d.append(k);
}

// ---------- Ereignisse vom Agenten ----------
window.qwen.bei('ereignis', (id, e) => {
  if (e.art === 'kopf') { const i = chats.findIndex(c => c.id === id); if (i >= 0) chats[i] = e.kopf; else chats.unshift(e.kopf); chats.sort((a, b) => b.geaendert - a.geaendert); listeZeigen(); }
  if (id !== chat?.id) return;
  const f = {
    kopf: () => { Object.assign(chat, { titel: e.kopf.titel, modus: e.kopf.modus, ordner: e.kopf.ordner, projekt: e.kopf.projekt, tokens: e.kopf.tokens, grenze: e.kopf.grenze, denken: e.kopf.denken ?? chat.denken, auto: e.kopf.auto ?? chat.auto }); if (!$('#titel').isContentEditable) kopfZeigen(); },
    nachricht: () => { if (e.nachricht.role === 'user') $('.start')?.remove(); else liveWeg(); chat.messages.push(e.nachricht); mit(() => nachrichtZeigen(e.nachricht, true)); },
    zug: () => mit(liveNeu),
    auto: () => { if (e.stufe) { chat.denken = e.stufe; kopfZeigen(); } },
    strom: () => { if (!live) liveNeu(); if (e.ereignis === 'liest') takt.lesen(e.neu); else if (e.ereignis === 'block') mit(() => liveBlock(e.index, e.typ, e.name)); else { live.b[e.index].text += e.text; takt.zeichen(e.text.length); } },
    stat: () => { chat.tokens = e.tokens; takt.genau(e.stat.tps); kopfZeigen(); },
    stand: () => { standZeigen(e.status); planZeigen(); }, werkzeug: () => schritte.get(e.id)?.classList.add('laeuft'),
    werkzeug_teil: () => { const d = schritte.get(e.id); if (d) { d.aus.hidden = false; d.aus.textContent = (d.aus.textContent + e.text).slice(-12000); d.aus.scrollTop = 1e9; } },
    werkzeug_fertig: () => { if (e.todos) { chat.todos = e.todos; planZeigen(); } mit(() => ergebnis(e.id, e.block)); },
    post: () => postZeigen(e.post), post_block: () => mit(() => ichZeigen(e.block._anzeige || e.block.text, [], false, true)), frage: () => mit(() => frageZeigen(e.frage)), frage_weg: () => frageZeigen(null), neu_laden: () => { chat = e.chat; zeigen(); },
    ende: () => {
      const alt = klebt ? null : $('#verlauf').scrollTop; chat = e.chat; chat.status = 'ruhe'; zeigen(); if (alt !== null) $('#verlauf').scrollTop = alt;
      if (e.ende.art === 'server_weg') { hinweis(e.ende.text, true, tx('Server starten'), () => serverDialog(weiter)); serverDialog(weiter); } else if (e.ende.art === 'fehler') hinweis(e.ende.text, true, tx('Nochmal versuchen'), weiter, ...(fremdesModell() ? [] : [[tx('Qwen neu starten'), neuStarten]]));
      if (e.ende.rest) { $('#text').value = e.ende.rest; hoehe(); } $('#verlauf').scrollTop = alt ?? 1e9;
    }
  }[e.art]; f?.();
});
window.qwen.bei('verbindungen', verbZeigen); window.qwen.bei('oeffne', id => oeffnen(id)); window.qwen.bei('server_frage', () => serverDialog());
window.qwen.bei('liste', async () => { chats = await ruf('liste'); listeZeigen(); });

async function oeffnen(id) { chat = await ruf('oeffnen', id); const c = chats.find(x => x.id === id); if (c) c.neues = false; localStorage.chat = id; zeigen(); listeZeigen(); $('#text').focus(); }
async function neu(ordner) {
  if (chat && !chat.messages.length && !ordner && !chat.projekt) { $('#text').focus(); return; }
  chat = await ruf('neu', { ordner }); localStorage.chat = chat.id; chats = await ruf('liste'); zeigen(); listeZeigen(); $('#text').focus();
}
async function weiter() { $('#inhalt .hinweis:last-child')?.remove(); const r = await ruf('weiter', chat.id); if (r?.art === 'server_aus') serverDialog(weiter); }

// ---------- Senden ----------
async function senden() {
  const t = $('#text').value.trim(), bf = BEFEHLE.find(b => '/' + b[0] === t.toLowerCase()); if (bf && !anhang.length) { $('#text').value = ''; hoehe(); return bf[2](); }
  if (!t && !anhang.length) { if (arbeitet()) ruf('stoppen', chat.id); return; }
  if (!chat) chat = await ruf('neu', {});
  if (offeneFrage && !anhang.length) { $('#text').value = ''; hoehe(); ruf('antworten', chat.id, offeneFrage.id, { ja: false, text: t }); return; }
  if (verb.server?.optimiert && !fremdesModell()) return optimieren();      // Text bleibt stehen, der Fortschritt geht auf
  klebt = true; const r = await ruf('senden', chat.id, { text: t, bilder: anhang.filter(a => a.vorschau).map(a => a.pfad || a.vorschau), dateien: anhang.filter(a => !a.vorschau).map(a => a.pfad) });
  if (r.art === 'server_aus') return serverDialog(senden);          // Text bleibt stehen, bis der Server da ist
  $('#text').value = ''; anhang = []; anhangZeigen(); hoehe();
}
function hoehe() { const t = $('#text'); t.style.height = 'auto'; t.style.height = t.scrollHeight + 'px'; losZeigen(); }
$('#text').addEventListener('input', () => { hoehe(); befehleZeigen(); }); $('#los').onclick = senden;
$('#text').addEventListener('keydown', e => { if (befehlTaste(e)) return; if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && e.ctrlKey === (einst.sendenMit === 'strg') && !(e.ctrlKey && offeneFrage?.typ === 'freigabe')) { e.preventDefault(); if ($('#text').value.trim() || anhang.length) senden(); } });
function anhangZeigen() { const a = $('#anhang'); a.hidden = !anhang.length; a.textContent = ''; anhang.forEach((b, i) => { const d = b.vorschau ? el('div') : akte(b.name), im = el('img'), x = el('button', '', '×'); if (b.vorschau) { im.src = b.vorschau; im.alt = b.name; d.append(im); } x.ariaLabel = b.name + ' entfernen'; x.onclick = () => { anhang.splice(i, 1); anhangZeigen(); }; d.append(x); a.append(d); }); losZeigen(); }
async function dateien(l) {
  for (const f of l) { let p = ''; try { p = window.qwen.pfad(f); } catch {} if (!/^image\/(png|jpeg)$/.test(f.type)) { if (p) anhang.push({ pfad: p, name: f.name }); continue; } anhang.push({ pfad: p, name: f.name, vorschau: await new Promise(r => { const x = new FileReader(); x.onload = () => r(x.result); x.readAsDataURL(f); }) }); }
  anhangZeigen();
}
$('#text').addEventListener('paste', e => { if (e.clipboardData.files.length) { e.preventDefault(); dateien(e.clipboardData.files); } });
const waehlen = async () => { anhang.push(...await ruf('dateienWaehlen')); anhangZeigen(); $('#text').focus(); };
// ---------- Plus-Menue: anhaengen, Skills, Plugins ----------
const fuegeEin = t => { $('#text').value = t; hoehe(); $('#text').focus(); };
$('#plus').onclick = async e => {
  const k = e.currentTarget, w = await ruf('erweiterungen', chat?.id), an = w.plugins.filter(p => p.stand === 'an').length;
  menue(k, [
    { text: tx('Dateien oder Bilder …'), klein: tx('PDF, Word, Excel, PowerPoint, Text, Code, Bilder'), tun: waehlen },
    { text: tx('E-Mail …'), klein: w.mail.length ? w.mail.map(m => m.adresse).join(', ') : tx('Postfach verbinden'), tun: () => w.mail.length ? mailDialog(w.mail) : E.auf('mail') }, null,
    { text: tx('Skill einsetzen …'), klein: w.skills.length ? tx`${w.skills.length} bereit` : tx('Noch keine installiert'), tun: () => w.skills.length ? menue(k, [...w.skills.slice(0, 12).map(s => ({ text: s.name, klein: s.info.length > 90 ? s.info.slice(0, 90) + ' …' : s.info, tun: () => fuegeEin(`/${s.name} `) })), null, { text: tx('Skills verwalten …'), tun: () => E.auf('skills') }]) : E.auf('skills') },
    { text: 'Plugins …', klein: w.plugins.length ? tx`${an} von ${w.plugins.length} verbunden` : tx('Dienste und Programme über MCP verbinden'), tun: () => w.plugins.length ? menue(k, [...w.plugins.map(p => ({ text: p.name, klein: p.stand === 'an' ? tx`${p.zahl} Werkzeuge` : p.fehler || (p.stand === 'anmelden' ? tx('Anmeldung nötig') : tx('Aus')), schalter: true, ein: p.an, tun: () => ruf('mcpSchalten', p.id, !p.an).catch(() => E.auf('plugins')) })), null, { text: tx('Plugins verwalten …'), tun: () => E.auf('plugins') }]) : E.auf('plugins') },
    { text: tx('Websuche …'), klein: tx`Sucht mit ${w.suche}`, tun: () => E.auf('suche') }]);
};
function mailDialog(konten) {
  const d = dialog('mail', tx('<h2>E-Mail anhängen</h2><form class="reihe"><input class="feld" type="search" placeholder="Absender, Betreff oder Text" aria-label="Mails durchsuchen"><button class="knopf">Suchen</button></form><p class="klein">Lädt die neuesten Mails …</p><div class="mails"></div><div class="knoepfe"><button class="knopf haupt" data-zu>Fertig</button></div>')), l = d.querySelector('.mails'), p = d.querySelector('.klein'), i = d.querySelector('input'); let konto = konten[0].id;
  if (konten.length > 1) { const w = el('select'); for (const k of konten) { const o = el('option'); o.value = k.id; o.textContent = k.adresse; w.append(o); } w.onchange = () => { konto = w.value; los(); }; d.querySelector('form').prepend(w); }
  const los = async () => {
    l.textContent = ''; p.textContent = i.value ? tx('Sucht …') : tx('Lädt die neuesten Mails …');
    try {
      const m = await ruf('mailSuchen', konto, i.value); p.textContent = m.length ? tx('Klick auf eine Mail, um sie anzuhängen. Anhänge kommen mit.') : tx('Keine Mail gefunden.');
      for (const x of m) { const b = el('button', x.neu ? 'neu2' : '', '<b></b><small></small><small></small>'), [t, z, v] = b.children; b.type = 'button'; t.textContent = x.betreff; z.textContent = x.zeit ? new Date(x.zeit).toLocaleDateString(LOKAL, { day: 'numeric', month: 'short' }) : ''; v.textContent = x.von + (x.anhaenge ? `, ${x.anhaenge} ${x.anhaenge === 1 ? tx('Anhang') : tx('Anhänge')}` : '');
        b.onclick = async () => { if (b.disabled) return; b.disabled = true; z.textContent = tx('lädt …'); try { anhang.push(await ruf('mailHolen', konto, x.uid, chat?.id)); anhangZeigen(); z.textContent = tx('angehängt'); } catch (e) { b.disabled = false; z.textContent = tx('ging nicht'); } }; l.append(b); }
    } catch (e) { p.textContent = String(e.message).replace(/^Error invoking remote method 'ruf': (Error: )?/, ''); }
  };
  d.querySelector('form').onsubmit = e => { e.preventDefault(); los(); }; los(); i.focus();
}
// ---------- "/": Befehle und Skills ----------
const BEFEHLE = [[SPRACHE === 'en' ? 'new' : 'neu', tx('Neues Gespräch'), () => neu()], [SPRACHE === 'en' ? 'summarize' : 'zusammenfassen', tx('Gespräch verdichten, damit wieder Platz ist'), () => chat && ruf('zusammenfassen', chat.id)], [SPRACHE === 'en' ? 'save' : 'speichern', tx('Gespräch als Textdatei sichern'), () => chat && ruf('export', chat.id)], [SPRACHE === 'en' ? 'settings' : 'einstellungen', tx('Einstellungen öffnen'), () => E.auf()], ['skills', tx('Skills ansehen und installieren'), () => E.auf('skills')], ['plugins', tx('Plugins (MCP) verwalten'), () => E.auf('plugins')], [SPRACHE === 'en' ? 'repair' : 'reparieren', tx('App prüfen und reparieren'), () => E.auf('reparatur')]];
let bwahl = 0, bliste = [], bskills = null;
async function befehleZeigen() {
  const b = $('#befehle'), m = /^\/([\w.-]*)$/.exec($('#text').value); if (!m) { b.hidden = true; bskills = null; return; }
  bskills ||= (await ruf('erweiterungen', chat?.id)).skills; if (!/^\/[\w.-]*$/.test($('#text').value)) return;
  const q = $('#text').value.slice(1).toLowerCase(); bliste = [...BEFEHLE.map(([n, i, tun]) => ({ n, i, tun: () => { $('#text').value = ''; hoehe(); tun(); } })), ...bskills.map(x => ({ n: x.name, i: x.info, tun: () => fuegeEin(`/${x.name} `) }))].filter(x => x.n.toLowerCase().includes(q)).sort((x, y) => y.n.toLowerCase().startsWith(q) - x.n.toLowerCase().startsWith(q));
  bwahl = 0; b.textContent = ''; b.hidden = !bliste.length; bliste.forEach((x, i) => { const k = el('button', i ? '' : 'an', '<b></b><small></small>'); k.role = 'option'; k.firstChild.textContent = '/' + x.n; k.lastChild.textContent = x.i; k.onclick = () => { b.hidden = true; x.tun(); }; b.append(k); });
}
function befehlTaste(e) {
  const b = $('#befehle'); if (b.hidden) return false;
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { b.children[bwahl].classList.remove('an'); bwahl = (bwahl + (e.key === 'ArrowDown' ? 1 : -1) + bliste.length) % bliste.length; b.children[bwahl].classList.add('an'); b.children[bwahl].scrollIntoView({ block: 'nearest' }); }
  else if ((e.key === 'Enter' && !e.shiftKey) || (e.key === 'Tab' && !e.shiftKey)) { b.hidden = true; bliste[bwahl].tun(); } else if (e.key === 'Escape') b.hidden = true; else return false;
  e.preventDefault(); e.stopPropagation(); return true;
}
addEventListener('dragover', e => { e.preventDefault(); $('#ablegen').hidden = false; }); addEventListener('dragleave', e => { if (!e.relatedTarget) $('#ablegen').hidden = true; });
addEventListener('drop', e => { e.preventDefault(); $('#ablegen').hidden = true; dateien(e.dataTransfer.files); });

// ---------- Menues ----------
function menue(knopf, punkte, kopf) {
  const m = $('#menue'); m.textContent = '';
  for (const p of punkte) { if (!p) { m.append(el('hr')); continue; } const b = el('button', p.an ? 'an' : ''); b.textContent = p.text; if (p.klein) { const s = el('small'); s.textContent = p.klein; b.append(s); } if (p.schalter) { b.classList.add('schalter'); b.setAttribute('role', 'switch'); b.ariaChecked = !!p.ein; b.append(el('i')); } b.onclick = () => { m.hidden = true; p.tun(); }; m.append(b); }
  if (kopf) m.prepend(kopf);
  m.hidden = false; const r = knopf.getBoundingClientRect(), h = m.offsetHeight; m.style.left = Math.min(r.left, innerWidth - m.offsetWidth - 12) + 'px'; m.style.top = (r.top - h - 8 > 8 ? r.top - h - 8 : r.bottom + 8) + 'px'; (m.querySelector('button.an') || m.querySelector('button'))?.focus();
}
addEventListener('pointerdown', e => { if (!e.target.closest('#menue')) $('#menue').hidden = true; });
async function aendern(w) { if (w.modus === 'onlydel' && (chat?.modus || einst.modus) !== 'onlydel' && !await onlydelWarnung()) return; if (!chat) { chat = await ruf('neu', {}); chats = await ruf('liste'); listeZeigen(); } const r = await ruf('setzen', chat.id, w); Object.assign(chat, { modus: r.modus, denken: r.denken, ultra: r.ultra, grenze: r.grenze, titel: r.titel, modell: r.modell, maxKontext: r.maxKontext }); Object.assign(einst, { modus: r.modus, denken: r.auto ? 'auto' : r.denken, ...(w.modell ? { standardModell: r.modell } : {}) }); kopfZeigen(); }
$('#stufe').onclick = e => { const j = chat?.modus || einst.modus; menue(e.currentTarget, STUFEN.map(([id, t, k]) => ({ text: t, klein: k + (id === 'onlydel' ? ' ' + ZUSATZ : ''), an: id === j, tun: () => aendern({ modus: id }) }))); };
$('#modell').onclick = e => {
  const jetzt = chat?.modell || einst.standardModell || 'strata', laeuft = arbeitet();
  const punkt = (id, text, klein) => ({ text, klein: laeuft ? tx('Wechsel geht, sobald die Antwort fertig ist.') : klein, an: id === jetzt, tun: () => { if (!laeuft) aendern({ modell: id }); } });
  // Gibt es zwei lokale Modelle, steht jedes fuer sich da. Es ist immer nur eines im Speicher
  const lokale = verb.server?.lokale || [], lokal = lokale.length ? lokale.map(m => ({ text: m.name, klein: laeuft ? tx('Wechsel geht, sobald die Antwort fertig ist.') : m.id === 'inkling' ? tx('Trifft beim Klicken auf dem Bildschirm besser, schreibt aber deutlich langsamer. Lokal auf diesem PC.') : tx`${m.echt}. Schnell, für fast alles. Lokal auf diesem PC.`, an: jetzt === 'strata' && m.an, tun: () => { if (!laeuft) lokalWechsel(m); } })) : [punkt('strata', strataName(), tx`${verb.server?.modell?.echt || 'Qwen4'}. Lokal auf diesem PC, nichts verlässt ihn.`)];
  menue(e.currentTarget, [...lokal,
    ...(einst.modelle || []).map(m => punkt(m.id, m.name, `${m.modell}, ${zahl(m.kontext)} Tokens${m.cloud ? tx(', Cloud: Gespräche gehen an diesen Anbieter') : tx(', lokal')}`)), null,
    { text: tx('Modelle verwalten …'), tun: () => E.auf('modell') }]);
};
// Zwischen Qwen und Inkling wechseln. Ist eines geladen, muss es erst aus dem Speicher
async function lokalWechsel(m) {
  if ((chat?.modell || einst.standardModell || 'strata') !== 'strata') await aendern({ modell: 'strata' });
  if (m.an) return; if (!verb.server?.an) { await ruf('lokalWahl', m.id); return; }
  const alt = verb.server.modell?.name || 'Qwen4', d = dialog('wechsel', tx`<h2>Zu ${esc(m.name)} wechseln?</h2><p>${esc(alt)} verlässt dafür den Speicher. Das Laden dauert rund eine Minute. Deine Gespräche bleiben, das neue Modell liest sie beim Weitermachen einmal neu ein.${m.id === 'inkling' ? tx(' Sehr lange passen bei Inkling nicht, dafür brauchst du dann wieder Qwen.') : ''}</p><div class="knoepfe"><button class="knopf" data-zu>Abbrechen</button><button class="knopf haupt">Wechseln</button></div>`), los = d.querySelector('.haupt');
  los.onclick = async () => { d.querySelectorAll('button').forEach(b => { b.disabled = true; }); d.querySelector('p').textContent = tx`${alt} verlässt den Speicher …`; try { await ruf('lokalWahl', m.id); ladeDialog(); } catch (x) { d.querySelector('p').textContent = x.message; d.querySelector('[data-zu]').disabled = false; } };
  los.focus();
}
$('#denken').onclick = e => {
  const j = denkLevel(), t = chat?.tokens || 0, u = chat?.ultra;
  // Gemessen liest der Server rund 1.700 Tokens je Sekunde
  const neu = l => t > 3000 && l[3] && l[3] !== j[3] ? tx` Wechsel liest das Gespräch einmal neu ein, etwa ${dauer(t / (verb.server?.modell?.lesen || 1.7))}.` : '';
  menue(e.currentTarget, [...LEVEL.map(l => ({ text: l[1], klein: l[2] + neu(l), an: denkAuto() ? l[0] === 'auto' : l === j, tun: () => aendern({ denken: l[0] }) })), null,
    { text: 'Ultracode', klein: tx('Für große, schwere Aufgaben: Qwen denkt in mehreren Runden nach und prüft das Ergebnis am Ende bis zu dreimal gegen deinen Auftrag. Dauert deutlich länger. Gilt nur für dieses Gespräch.') + (j[0] === 'aus' ? tx(' Schaltet das Denken auf High.') : ''), schalter: true, ein: u, tun: () => aendern({ ultra: !u }) }]);
};
$('#ordner').onclick = e => {
  const gestartet = chat?.messages.length, waehlen = async () => { const r = await ruf('ordnerWaehlen', gestartet ? null : chat?.id); if (!r) return; einst.zuletzt = r.zuletzt; if (gestartet || !chat) neu(r.ordner); else { chat = r.chat; chats = await ruf('liste'); listeZeigen(); zeigen(); } };
  menue(e.currentTarget, [{ text: gestartet ? tx('Neues Gespräch in einem Ordner …') : tx('Projektordner wählen …'), tun: waehlen }, ...(einst.zuletzt || []).slice(0, 5).map(o => ({ text: name(o), klein: o, an: chat?.ordner === o, tun: () => neu(o) })), ...(chat ? [null, { text: tx('Ordner im Explorer öffnen'), tun: () => ruf('ordnerZeigen', chat.id) }] : [])]);
};
$('#kontext').onclick = e => {
  const t = chat?.tokens || 0, max = maxKontext(), gr = grenze(), k = el('div', 'kontext'), h = el('b'), p = el('p'), d = el('dl');
  h.textContent = tx`${zahl(t)} Tokens`; p.textContent = tx`${Math.round(100 * t / max)} % von ${zahl(max)} belegt`;
  for (const [a, b] of [[tx('Noch frei'), zahl(Math.max(0, max - t))], [tx('Auto-Compact nach der Aufgabe ab'), `${zahl(gr)} (${Math.round(100 * gr / max)} %)`], [tx('Bis dahin noch'), zahl(Math.max(0, gr - t))], [tx('Spätestens bei'), `${zahl(Math.round(max * 0.92))} (92 %)`]]) { const x = el('dt'), y = el('dd'); x.textContent = a; y.textContent = b; d.append(x, y); }
  k.append(h, p, d);
  menue(e.currentTarget, chat && chat.messages.length > 2 && !arbeitet() ? [{ text: tx('Jetzt zusammenfassen'), klein: tx('Ersetzt das Gespräch für Qwen durch eine Zusammenfassung. Du siehst weiter alles.'), tun: () => ruf('zusammenfassen', chat.id) }] : [], k);
};
$('#leisteKnopf').onclick = () => document.body.classList.toggle(innerWidth <= 860 ? 'breit' : 'schmal');
$('#neu').onclick = () => neu(); $('#suche').oninput = listeZeigen;
const titel = $('#titel');
titel.ondblclick = () => { if (!chat) return; titel.contentEditable = 'plaintext-only'; titel.focus(); getSelection().selectAllChildren(titel); };
titel.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); if (titel.isContentEditable) titel.blur(); else titel.ondblclick(); } else if (e.key === 'Escape' && titel.isContentEditable) { titel.textContent = chat.titel; titel.blur(); e.stopPropagation(); } };
titel.onblur = () => { if (!titel.isContentEditable) return; titel.removeAttribute('contenteditable'); const t = titel.textContent.trim(); if (t && t !== chat.titel) aendern({ titel: t }); else titel.textContent = chat.titel; };

// ---------- Dialoge ----------
function dialog(art, html) { const d = $('#dialog'); d.dataset.art = art; d.innerHTML = html; d.querySelectorAll('[data-zu]').forEach(b => { b.onclick = () => { nachStart = null; d.close(); }; }); if (!d.open) d.showModal(); return d; }
function serverDialog(danach) {
  nachStart = typeof danach === 'function' ? danach : null;
  if (verb.server?.startet) return ladeDialog();
  if (!verb.server?.eingerichtet) return einrichten();
  if (verb.server.fest) {
    const d = dialog('server', tx`<h2>Inkling ist noch nicht geladen</h2><p>Das Modell liegt auf der Festplatte und muss in den Speicher. Das dauert rund eine Minute. Es hat bis zu ${verb.server.fest}K Kontext.</p>
    <label><input type="checkbox" ${einst.tiefTrim ? 'checked' : ''}><span>RAM vorher tief aufräumen<small>Macht Antworten schneller, wenn viel offen ist. Windows fragt dafür einmal nach „Ja“.</small></span></label>
    <div class="knoepfe"><button class="knopf" data-zu>Nicht jetzt</button><button class="knopf haupt">Modell laden</button></div>`);
    d.querySelector('.haupt').onclick = async () => { einst.tiefTrim = d.querySelector('[type=checkbox]').checked; await ruf('serverStart', { tief: einst.tiefTrim, chat: chat?.id }); ladeDialog(); }; d.querySelector('.haupt').focus(); return;
  }
  const d = dialog('server', tx`<h2>Qwen ist noch nicht geladen</h2><p>Das Modell liegt auf der Festplatte und muss in den Speicher. Das dauert meist unter einer Minute.</p>
    <label><input type="radio" name="ctx" value="128k" ${einst.ctx === '128k' ? 'checked' : ''}><span>128K Kontext<small>Reicht für fast alles und lässt mehr Platz für Tempo</small></span></label>
    <label><input type="radio" name="ctx" value="256k" ${einst.ctx === '256k' ? 'checked' : ''}><span>256K Kontext<small>${einst.kontextWaechst ? tx('Startet schnell mit 128K und wächst, sobald ein Gespräch mehr braucht') : tx('Für sehr lange Gespräche')}</small></span></label>
    <label><input type="radio" name="ctx" value="frei" ${['128k', '256k'].includes(einst.ctx) ? '' : 'checked'}><span>Eigene Größe<small>Von 8K bis 1 Mio Tokens</small></span></label><div data-frei></div>
    ${eigenerPc ? tx`<label><input type="checkbox" ${einst.tiefTrim ? 'checked' : ''}><span>RAM vorher tief aufräumen<small>Macht Antworten schneller, wenn viel offen ist. Windows fragt dafür einmal nach „Ja“.</small></span></label>` : ''}
    <div class="knoepfe">${eigenerPc ? '' : tx('<button class="knopf" data-modell>Anderes Modell</button>')}<button class="knopf" data-zu>Nicht jetzt</button><button class="knopf haupt">Modell laden</button></div>`);
  if (d.querySelector('[data-modell]')) d.querySelector('[data-modell]').onclick = () => einrichten();
  let frei = ['128k', '256k'].includes(einst.ctx) ? '512k' : einst.ctx; const box = d.querySelector('[data-frei]'), freiZeigen = () => { box.hidden = d.querySelector('[name=ctx]:checked')?.value !== 'frei'; }; box.append(reglerMitWarnung({ ram: einst.ram, wert: ausK(frei), max: KMAX_STRATA, aendern: v => { frei = alsK(v); }, ziehen: v => { frei = alsK(v); } })); d.querySelectorAll('[name=ctx]').forEach(r => { r.onchange = freiZeigen; }); freiZeigen();
  d.querySelector('.haupt').onclick = async () => { const wahl = d.querySelector('[name=ctx]:checked').value; einst.ctx = wahl === 'frei' ? frei : wahl; einst.tiefTrim = !!d.querySelector('[type=checkbox]')?.checked; await ruf('serverStart', { ctx: einst.ctx, tief: einst.tiefTrim, chat: chat?.id }); ladeDialog(); };
  d.querySelector('.haupt').focus();
}
const gb = n => Math.round(n).toLocaleString(LOKAL) + ' GB';
const STUFENTEXT = { fast: tx('Am kleinsten. Für Grafikkarten mit 8 bis 12 GB'), standard: tx('Genauer. Für Grafikkarten ab 16 GB'), quality: tx('Am genauesten. Für Grafikkarten ab 24 GB') };
const passtText = (m, k) => !m.passt ? tx('Zu groß für diesen PC') : m.ganz ? (k.vram > 14 ? tx('Passt ganz auf die Grafikkarte') : tx('Läuft auf Karte und RAM verteilt')) : tx('Liegt zum Teil im RAM, dadurch langsamer');
const modellWahl = (m, wahl, k) => `<label class="${m.passt ? '' : 'zu'}"><input type="radio" name="modell" value="${m.id}" ${m.id === wahl ? 'checked' : ''} ${m.passt ? '' : 'disabled'}><span>${m.stufe ? m.name : m.echt}${m.empfohlen ? tx(' <b>empfohlen</b>') : ''}<small>${m.stufe ? STUFENTEXT[m.stufe] + '. ' : ''}${passtText(m, k)}.</small><small class="echt">${m.stufe ? m.echt + ', ' : ''}${m.gb.toLocaleString(LOKAL)} GB</small></span></label>`;
const strataName = () => verb.server?.modell?.name || 'Qwen4';
async function einrichten(karte, vorher) {
  let d = karte ? $('#dialog') : dialog('setup', tx('<h2>Qwen einrichten</h2><p>Ich sehe nach, was in deinem PC steckt …</p><div class="balken"><i></i></div>'));
  const h = await ruf('hardware', karte), k = h.hw.karte; let { ordner, platz } = vorher || { ordner: h.ordner, platz: h.frei };
  if (!d.open) return;
  if (!k?.geht) return dialog('setup', tx`<h2>Dieser PC reicht leider nicht</h2><p>${esc(k?.warum || tx('Ich habe keine passende Grafikkarte gefunden.'))}</p><p>${k ? tx('Gefunden: ') + esc(k.name) + ', ' + gb(k.vram) : ''}</p><div class="knoepfe"><button class="knopf haupt" data-zu>Schließen</button></div>`);
  const wahl = h.modell || h.modelle.find(m => m.empfohlen)?.id;
  if (!d.open || d.dataset.art !== 'setup') return;          // inzwischen geschlossen oder etwas anderes offen
  // Vorgewaehlt ist die erkannte Karte. Was nicht geht, steht mit da, damit klar ist, warum
  const erkannt = h.hw.karten?.find(x => x.geht)?.name, karten = (h.hw.karten || [k]).map(x => `<option ${x === k || x.name === k.name ? 'selected' : ''} ${x.geht ? '' : 'disabled'} value="${esc(x.name)}">${esc(x.name)}${x.geht ? `, ${gb(x.vram)}` : ` (${tx('geht nicht')})`}${x.name === erkannt ? ` (${tx('erkannt')})` : ''}</option>`).join('');
  d = dialog('setup', tx`<h2>Qwen einrichten</h2><label class="gpu"><span>Grafikkarte</span><select class="feld" data-gpu>${karten}</select></label><p>Mit ${gb(k.vram)} Grafikspeicher und ${gb(Math.ceil(h.hw.ram))} RAM passen diese Modelle:</p><div class="modelle">${h.modelle.filter(m => m.stufe).reverse().map(m => modellWahl(m, wahl, k)).join('')}<details ${h.modelle.some(m => m.id === wahl && !m.stufe) ? 'open' : ''}><summary>Erweitert</summary>${h.modelle.filter(m => !m.stufe).map(m => modellWahl(m, wahl, k)).join('')}</details></div>
    <div class="ort"><span><b></b><small></small></span><button class="knopf" data-ort>Ändern</button></div>
    <p class="klein">Geladen wird direkt von GitHub (Strata, die Engine) und Hugging Face (das Modell). Danach läuft alles ohne Internet auf deinem PC.</p><p class="fehlt" hidden></p>
    <div class="knoepfe"><button class="knopf" data-zu>Später</button><button class="knopf haupt"></button></div>`);
  const los = d.querySelector('.haupt'), m = () => h.modelle.find(x => x.id === d.querySelector('[name=modell]:checked')?.value);
  const zeig = () => { d.querySelector('.ort b').textContent = ordner; d.querySelector('.ort small').textContent = tx`${gb(platz)} frei, nötig sind rund ${gb(m()?.platz || 55)}`; const zuKlein = m() && platz < m().platz && h.modell !== m().id; los.disabled = !m() || zuKlein; los.textContent = !m() ? tx('Kein Modell passt') : h.modell === m().id ? tx('Starten') : tx`${m().laden} GB laden`; const f = d.querySelector('.fehlt'); f.hidden = !zuKlein; f.textContent = tx('Auf diesem Laufwerk ist zu wenig Platz. Wähle einen anderen Ordner.'); };
  d.querySelectorAll('[name=modell]').forEach(x => { x.onchange = zeig; }); zeig();
  d.querySelector('[data-gpu]').onchange = e => einrichten(e.target.value, { ordner, platz });
  d.querySelector('[data-ort]').onclick = async () => { const o = await ruf('modellOrdner'); if (o) { ordner = o.ordner; platz = o.frei; zeig(); } };
  los.onclick = async () => { einst.ctx = '128k'; await ruf('einrichten', { ordner, modell: m().id, marke: k.marke, karte: k.name, ctx: '128k' }); ladeDialog(); };
}
function ladeDialog() {
  const d = dialog('server', tx(`<h2></h2><p class="was"></p><div class="balken"><i></i></div><p class="klein"></p><div class="ort" data-cpu hidden><span><b></b><small></small></span><button class="knopf"></button></div><div class="knoepfe"><button class="knopf" data-ab>Abbrechen</button><button class="knopf haupt" data-weg>Im Hintergrund weiter</button></div>`));
  d.querySelector('[data-weg]').onclick = () => { d.close(); browserAnbieten(); }; d.querySelector('[data-ab]').onclick = () => { nachStart = null; ruf('serverStopp'); d.close(); }; lageZeigen(lage); cpuZeigen();
}
// Bremst Windows die CPU, steht das beim Laden dabei, mit einem Knopf dagegen
function cpuZeigen() {
  const f = $('#dialog [data-cpu]'), c = verb.server?.cpu; if (!f || !c?.gebremst) return;
  f.hidden = false; f.querySelector('b').textContent = c.max < 100 ? tx`Windows bremst deine CPU auf ${c.max} %` : tx('Der CPU-Boost ist ausgeschaltet'); f.querySelector('small').textContent = tx('Qwen schreibt dadurch langsamer. Mit voller Leistung wird der PC wärmer und lauter. Rückgängig geht es in den Einstellungen unter Modell.');
  const k = f.querySelector('button'); k.textContent = tx('Volle Leistung'); k.onclick = async () => { k.disabled = true; try { const r = await ruf('cpuVoll'); f.querySelector('b').textContent = r.gebremst ? tx('Windows hat die Änderung nicht übernommen') : tx('Die CPU läuft jetzt mit voller Leistung'); f.querySelector('small').textContent = ''; k.hidden = !r.gebremst; } catch (e) { f.querySelector('small').textContent = e.message; } k.disabled = false; };
}
let lage = { art: 'aus' };
// Der Balken im Fenster und die Zahl unten links laufen gemeinsam
LADE.beiStand(p => {
  const d = $('#dialog'), b = d.open && d.dataset.art === 'server' && d.querySelector('.balken'), z = p === null ? '' : `${Math.floor(p)} %`; if (b) { const i = b.querySelector('i'); i.classList.toggle('fest', p !== null); i.classList.toggle('glatt', p !== null); i.style.width = p === null ? '' : Math.max(1.5, p) + '%'; let n = d.querySelector('.proz'); if (!n) { n = el('b', 'proz'); b.before(n); }  if (n.textContent !== z) n.textContent = z; }
  if (verb?.server && !verb.server.an && verb.server.startet) { const e = $('[data-v=server] em'); const w = z ? tx('lädt') + ' ' + z : tx('lädt'); if (e.textContent !== w) e.textContent = w; }
});
function lageZeigen(l) {
  lage = l; if (verb.server) verb.server.lage = l; if (l.art === 'startet' && l.seit) LADE.an(l.seit, l.dauer); else if (l.art !== 'an') LADE.aus();
  const d = $('#dialog'); if (!d.open || d.dataset.art !== 'server' || !d.querySelector('.was')) return;
  if (l.art === 'fehler') { d.innerHTML = tx(`<h2>Das hat nicht geklappt</h2><p></p><pre class="roh" hidden></pre><div class="knoepfe"><button class="knopf" data-mehr>Einzelheiten</button><button class="knopf" data-rep>Reparieren</button><button class="knopf haupt">Nochmal versuchen</button></div>`); d.querySelector('[data-rep]').onclick = () => { d.close(); E.auf('reparatur'); ruf('reparaturPruefen', true).catch(() => {}); }; d.querySelector('p').textContent = l.text; d.querySelector('[data-mehr]').onclick = async e => { const r = d.querySelector('.roh'); r.hidden = false; r.textContent = await ruf('serverProtokoll'); e.target.remove(); }; d.querySelector('.haupt').onclick = () => serverDialog(nachStart); return; }
  d.querySelector('h2').textContent = l.art === 'laedt' ? tx('Qwen wird eingerichtet') : tx`${verb.server?.modell?.kurz || 'Qwen'} wird geladen`; d.querySelector('.was').textContent = l.text || tx('Gleich geht es los');
  cpuZeigen();
  if (!LADE.laeuft()) { const i = d.querySelector('.balken i'); i.classList.remove('glatt'); i.classList.toggle('fest', l.prozent != null); i.style.width = l.prozent != null ? Math.max(2, l.prozent) + '%' : ''; }
  d.querySelector('.klein').textContent = l.art === 'laedt' ? tx('Das dauert je nach Internet eine halbe bis mehrere Stunden. Du kannst die App schließen, sie macht neben der Uhr weiter. Nach einer Unterbrechung geht es dort weiter, wo es aufgehört hat.') : l.zuGross ? tx`${kurz(ausK(l.zuGross.gewollt))} passen nicht in den Speicher dieses PCs. Ich lade mit ${kurz(ausK(l.zuGross.statt))}.`: nachStart ? tx('Deine Nachricht geht danach von allein raus.') : '';
}
window.qwen.bei('server_lage', lageZeigen);
// ---------- Die App hat bei der Selbstpruefung etwas gefunden, das sie nicht allein beheben darf ----------
let repWartet = false;
function reparaturMelden(r) {
  if ($('#dialog').open) { if (!repWartet) $('#dialog').addEventListener('close', () => setTimeout(async () => { repWartet = false; const n = await ruf('reparaturStand'); if (n.zeigen && !n.laeuft) reparaturMelden(n); }, 800), { once: true }); repWartet = true; return; }      // erst, wenn das offene Fenster zu ist
  ruf('reparaturGesehen'); const f = r.liste.filter(b => b.stand === 'fehler'), d = dialog('server', tx`<h2>Etwas stimmt nicht</h2><div class="repliste"></div><div class="knoepfe"><button class="knopf" data-zu>Später</button><button class="knopf haupt">Ansehen und beheben</button></div>`);
  for (const b of f) { const p = el('p'), n = el('b'); n.textContent = b.name + ': '; p.append(n, b.text); d.querySelector('.repliste').append(p); } d.querySelector('.haupt').onclick = () => { d.close(); E.auf('reparatur'); };
}
// ---------- Fuer diesen PC optimieren ----------
async function optimieren(direkt) {
  const st = await ruf('optimierStand'); if (st.laeuft) return optimierDialog(st);
  const c = verb.server?.cpu || {}; if (direkt && !c.gebremst) return optimierDialog(await ruf('optimieren', {}));      // schon zugestimmt, und es gibt nichts weiter zu entscheiden
  const d = dialog('server', tx`<h2>Für diesen PC optimieren</h2><p>Die App lädt Qwen mehrmals mit anderen Einstellungen, misst das Tempo und behält die schnellsten. An der Qualität der Antworten ändert sich nichts.</p>
    <p class="klein">Das dauert etwa 5 bis 12 Minuten. Schließ das Netzteil an und benutze den PC solange möglichst nicht, sonst stimmen die Messwerte nicht.</p>
    ${c.gebremst ? tx`<label><input type="checkbox" data-voll checked><span>Volle CPU-Leistung einschalten<small>Windows bremst deine CPU. Mit voller Leistung wird der PC wärmer und lauter. Rückgängig geht es in den Einstellungen unter Modell.</small></span></label>` : ''}
    <div class="knoepfe"><button class="knopf" data-zu>Nicht jetzt</button><button class="knopf haupt">Optimieren</button></div>`);
  d.querySelector('.haupt').onclick = async () => { const b = d.querySelector('.haupt'); b.disabled = true; try { optimierDialog(await ruf('optimieren', { cpu: !!d.querySelector('[data-voll]')?.checked })); } catch (e) { b.disabled = false; let p = d.querySelector('.fehlt'); if (!p) { p = el('p', 'fehlt'); d.querySelector('.knoepfe').before(p); } p.textContent = e.message.replace(/^Error invoking remote method '\w+': (Error: )?/, ''); } };
}
function optimierDialog(st) {
  const d = $('#dialog'); if (d.dataset.art !== 'optimieren' || !d.open) dialog('optimieren', tx`<h2></h2><p class="was"></p><div class="balken"><i class="fest"></i></div><div class="roh" hidden></div><div class="knoepfe"><button class="knopf" data-ab>Abbrechen</button><button class="knopf haupt" data-weg>Im Hintergrund weiter</button></div>`);
  const e = st.ergebnis, q = x => d.querySelector(x), t = n => Math.round(n).toLocaleString(LOKAL);
  q('h2').textContent = st.laeuft ? tx('Wird optimiert') : st.fehler ? tx('Optimierung beendet') : tx('Fertig');
  q('.was').textContent = st.laeuft ? st.schritt ? tx`Versuch ${st.schritt} von höchstens ${st.von}: ${st.text}` : st.text : st.fehler || (e?.geaendert ? tx`Qwen schreibt jetzt ${t(e.nachher)} statt ${t(e.vorher)} Tokens je Sekunde. Die Einstellung ist gespeichert.` : tx`Deine Einstellungen waren schon die schnellsten (${t(e?.vorher || 0)} Tokens je Sekunde).`);
  q('.balken').hidden = !st.laeuft; q('.balken i').style.width = Math.max(3, 100 * (st.schritt - 0.5) / (st.von || 6)) + '%';
  const r = q('.roh'); r.hidden = !st.zeilen.length; r.textContent = st.zeilen.map(z => tx`${z.text}: ${t(z.tps)} Tokens je Sekunde`).join('\n');
  q('[data-ab]').hidden = !st.laeuft; q('[data-ab]').onclick = () => { q('[data-ab]').disabled = true; ruf('optimierAbbruch'); }; q('[data-weg]').textContent = st.laeuft ? tx('Im Hintergrund weiter') : tx('Schließen'); q('[data-weg]').onclick = () => d.close();
}
window.qwen.bei('optimieren', st => { const d = $('#dialog'); if (d.open && d.dataset.art === 'optimieren') optimierDialog(st); });
// ---------- Update ----------
function updateZeigen(u) { const b = $('#update'); b.hidden = u.art !== 'bereit'; b.querySelector('span').textContent = tx`Version ${u.version} ist bereit`; b.onclick = () => {
  const d = dialog('update', tx`<h2>Version ${esc(u.version)} ist bereit</h2><p class="notizen"></p><p class="klein">Die App startet dafür kurz neu. Deine Gespräche und das Modell bleiben. Ohne Klick wird das Update beim nächsten Beenden eingespielt.</p><div class="knoepfe"><button class="knopf" data-zu>Später</button><button class="knopf haupt">Jetzt neu starten</button></div>`);
  d.querySelector('.notizen').textContent = u.notizen || ''; d.querySelector('.haupt').onclick = async () => { if (await ruf('updateEinspielen') === 'arbeitet') d.querySelector('.klein').textContent = tx('Qwen arbeitet gerade noch. Warte, bis die Aufgabe fertig ist, oder stoppe sie.'); }; }; }
window.qwen.bei('update', updateZeigen); ruf('update').then(u => { if (u.art === 'bereit') updateZeigen(u); });
$('#verbindungen').onclick = e => {
  const v = e.target.closest('button')?.dataset.v;
  if (v === 'computer') { ruf('einstSetzen', { computer: einst.computer === false }).then(e => { Object.assign(einst, e); computerZeigen(); }); return; }
  if (v === 'einstellungen') E.auf(); if (v === 'plugins') E.auf('plugins'); if (v === 'browser') browserDialog(); if (v === 'whatsapp') waDialog();
  if (v === 'server') { if (verb.server.an) { const l = verb.server.lage || {}, k = el('div', 'kontext'), x = el('dl'); for (const [a, b] of [[tx('Kontext'), `${Math.round(verb.server.kontext / 1024)}K`], l.tps ? [tx('Letzte Antwort'), `${Math.round(l.tps)} tok/s`] : null, l.resident ? [tx('Modell im RAM'), `${l.resident.toLocaleString(LOKAL)} GB`] : null].filter(Boolean)) { const t = el('dt'), w = el('dd'); t.textContent = a; w.textContent = b; x.append(t, w); } k.append(x); menue(e.target.closest('button'), [{ text: tx('Modell entladen'), klein: tx('Gibt RAM und Grafikspeicher frei.'), tun: () => ruf('serverStopp') }], k); } else serverDialog(); }
};
function browserDialog() {
  if (verb.browser) return dialog('browser', tx('<h2>Dein Browser ist verbunden</h2><p>Sag dem Modell „nimm meinen Browser“, dann öffnet es Seiten dort in einem eigenen Fenster, mit deinen Anmeldungen. Auf deine anderen Tabs hat es keinen Zugriff, bis du in so einem Tab auf das Symbol von Arnolds Harness klickst. Nochmal klicken nimmt den Zugriff wieder weg. Das Modell bleibt beim zuletzt benutzten Browser, am Anfang ist es der Browser rechts in der App.</p><div class="knoepfe"><button class="knopf haupt" data-zu>Schließen</button></div>'));
  const NAMEN = [['edge', 'Edge'], ['chrome', 'Chrome'], ['brave', 'Brave'], ['opera', 'Opera'], ['vivaldi', 'Vivaldi'], ['firefox', 'Firefox']];
  const d = dialog('browser', tx('<h2>Deinen Browser verbinden</h2><p>Nötig ist das nur, wenn das Modell Seiten mit deinen eigenen Anmeldungen bedienen soll. Für alles andere gibt es den Browser rechts in der App (Strg+B).</p>') + '<div class="browserwahl" role="radiogroup"></div><ol class="wegweiser"></ol>' + tx('<p class="klein" role="status">Wartet auf die Erweiterung. Sobald sie verbunden ist, steht es hier.</p><div class="knoepfe"><button class="knopf" data-zu>Später</button></div>'));
  const wahl = d.querySelector('.browserwahl'), weg = d.querySelector('.wegweiser'), status = d.querySelector('.klein');
  const knopf = (text, was, arg, danach, haupt) => { const b = el('button', 'knopf' + (haupt ? ' haupt' : '')); b.textContent = text; b.onclick = async () => { try { const r = await ruf(was, arg); if (typeof r === 'string') { schritt.code.textContent = r; } b.textContent = danach; setTimeout(() => { b.textContent = text; }, 5000); } catch (e) { status.textContent = String(e.message).replace(/^.*Error: /, ''); } }; return b; };
  const schritt = {}, zeile = (html, ...k) => { const li = el('li'), s = el('span'); s.innerHTML = html; li.append(s, ...k.filter(Boolean)); weg.append(li); return li; };
  const zeigen = async art => {
    wahl.querySelectorAll('button').forEach(b => { b.classList.toggle('an', b.dataset.b === art); b.ariaChecked = b.dataset.b === art; }); weg.textContent = ''; localStorage.browserWahl = art;
    const name = NAMEN.find(n => n[0] === art)[1];
    if (art === 'firefox') {
      zeile(tx('Öffne Firefox, drück in der Adresszeile <b>Strg + V</b> und <b>Enter</b>.'), knopf(tx('Firefox öffnen'), 'browserOeffnen', 'firefox', tx('Adresse kopiert'), true));
      zeile(tx('Klick auf <b>Temporäres Add-on laden</b>, drück im Fenster <b>Strg + V</b> und öffne die Datei.'), knopf(tx('Pfad kopieren'), 'erweiterungOrdner', 'firefox', tx('Pfad kopiert')));
      const c = el('code', 'kopplung'); schritt.code = c; c.textContent = await ruf('kopplungscode');
      zeile(tx('Öffne bei der Erweiterung <b>Einstellungen</b> und trag diesen Code ein:'), c, knopf(tx('Code kopieren'), 'kopieren', c.textContent, tx('Kopiert')));
      zeile(tx('In <b>about:addons</b> bei Arnolds Harness unter <b>Berechtigungen</b> „Auf Ihre Daten für alle Websites zugreifen“ einschalten.'));
      const p = el('p', 'klein'); p.textContent = tx('Die Datei ist arnolds-harness.xpi. Normales Firefox vergisst sie beim Beenden, weil Mozilla sie nicht unterschrieben hat. Dauerhaft geht es in Firefox Developer Edition, Nightly oder ESR: in about:config xpinstall.signatures.required auf false stellen, dann in about:addons über das Zahnrad „Add-on aus Datei installieren“.'); weg.append(p);
    } else {
      zeile(tx`Öffne ${name}, drück in der Adresszeile <b>Strg + V</b> und <b>Enter</b>.`, knopf(tx`${name} öffnen`, 'browserOeffnen', art, tx('Adresse kopiert'), true));
      zeile(tx('Schalte dort den <b>Entwicklermodus</b> ein und lass ihn an.'));
      zeile(tx('Klick auf <b>Entpackte Erweiterung laden</b>, drück im Fenster <b>Strg + V</b> und wähle den Ordner aus.'), knopf(tx('Ordner kopieren'), 'erweiterungOrdner', art, tx('Ordner kopiert')));
    }
  };
  ruf('browserDa').then(da => {
    for (const [a, n] of NAMEN) { const b = el('button', 'knopf'); b.dataset.b = a; b.role = 'radio'; b.textContent = n + (da[a] ? '' : ' ·'); if (!da[a]) b.title = tx('Auf diesem PC nicht gefunden'); b.onclick = () => zeigen(a); wahl.append(b); }
    zeigen(localStorage.browserWahl && da[localStorage.browserWahl] ? localStorage.browserWahl : NAMEN.find(([a]) => da[a])?.[0] || 'edge');
  });
}
// Beim ersten Einrichten: waehrend das Modell laedt, ist Zeit fuer den Browser
function browserAnbieten() { if (eigenerPc || einst.browserGefragt || verb.browser) return false; einst.browserGefragt = true; ruf('einstSetzen', { browserGefragt: true }); browserDialog(); return true; }
// ---------- Warnung vor Onlydel ----------
function onlydelWarnung() {
  if (einst.onlydelOk) return Promise.resolve(true);
  return new Promise(res => {
    const d = dialog('onlydel', tx(`<h2>Onlydel: das Modell handelt ohne dich</h2><p>In dieser Stufe kann es fast alles auf deinem PC tun, ohne zu fragen:</p>
      <ul><li>Dateien ändern, überschreiben und einzeln löschen</li><li>Befehle und Programme ausführen</li><li>Webseiten öffnen und Daten ins Internet schicken</li></ul>
      <p><b>Die letzte Sicherung:</b> Löscht ein Befehl mehrere Dinge auf einmal, hält es an und fragt dich. Diese Prüfung erkennt nicht jeden Weg.</p>
      <p>Nachfragen kommen außerdem beim Kaufen, Senden und Löschen auf Webseiten und in Plugins, bei Dateien mit Zugangsdaten und vor dem Installieren von Skills und Plugins.</p>
      <p>Wichtige Dateien solltest du gesichert haben.</p><label><input type="checkbox"><span>Nicht mehr warnen</span></label><div class="knoepfe"><button class="knopf warn">Onlydel einschalten</button><button class="knopf haupt" data-nein>Abbrechen</button></div>`));
    let ja = false; d.querySelector('.warn').onclick = () => { ja = true; if (d.querySelector('[type=checkbox]').checked) { einst.onlydelOk = true; ruf('einstSetzen', { onlydelOk: true }); } d.close(); };
    d.querySelector('[data-nein]').onclick = () => d.close(); d.querySelector('[data-nein]').focus(); d.addEventListener('close', () => res(ja), { once: true });
  });
}
function waDialog() { const d = dialog('wa', tx`<h2>${verb.whatsapp.verbunden ? tx('WhatsApp ist verbunden') : tx('WhatsApp ist aus')}</h2><p>${verb.whatsapp.verbunden ? tx('Schreib in die Gruppe „Qwen“, dann arbeitet das Modell hier in der App. Mit /weg kommen alle Fragen und Freigaben aufs Handy, mit /da wieder nur hierher.') : tx('WhatsApp startet zusammen mit dem Server. Falls du noch nie angemeldet warst, starte einmal whatsapp.cmd und scanne den QR-Code.')}</p><label><input type="checkbox" ${einst.waMeldung !== 'aus' ? 'checked' : ''}><span>Längere Aufgaben aufs Handy melden<small>Wenn eine Aufgabe über eine Minute dauert und du nicht auf das Fenster schaust.</small></span></label><div class="knoepfe"><button class="knopf haupt" data-zu>Schließen</button></div>`); d.querySelector('input').onchange = x => { einst.waMeldung = x.target.checked ? 'weg' : 'aus'; ruf('meldung', einst.waMeldung); }; }

// ---------- Tasten ----------
addEventListener('keydown', e => {
  if (E.offen()) { if ((e.key === 'Escape' && !$('#dialog').open) || (e.ctrlKey && e.key === ',')) { e.preventDefault(); E.zu(); } return; }
  if (e.ctrlKey && e.key === ',') { e.preventDefault(); E.auf(); }
  else if (e.ctrlKey && e.key.toLowerCase() === 'o') { e.preventDefault(); waehlen(); }
  else if (e.key === 'Tab' && e.shiftKey && !$('#dialog').open) { e.preventDefault(); const i = STUFEN.findIndex(s => s[0] === (chat?.modus || einst.modus)); aendern({ modus: STUFEN[(i + 1) % 4][0] }); }
  else if (e.ctrlKey && e.key.toLowerCase() === 'n') { e.preventDefault(); neu(); }
  else if (e.ctrlKey && e.key.toLowerCase() === 'b') { e.preventDefault(); B.umschalten(); }
  else if (e.ctrlKey && e.key === 'Enter' && offeneFrage?.typ === 'freigabe') { e.preventDefault(); offeneFrage.antworten({ ja: true }); }
  else if (/^[1-5]$/.test(e.key) && offeneFrage?.optionen?.[e.key - 1] && !$('#text').value) { e.preventDefault(); const o = offeneFrage.optionen[e.key - 1]; ruf('antworten', chat.id, offeneFrage.id, { ja: true, text: o }); }
  else if (e.key === 'Escape' && !$('#dialog').open) { if (!$('#lupe').hidden) $('#lupe').hidden = true; else if (!$('#menue').hidden) $('#menue').hidden = true; else if (offeneFrage?.typ === 'freigabe') offeneFrage.antworten({ ja: false }); else if (arbeitet()) ruf('stoppen', chat.id); }
});
document.addEventListener('click', e => { const b = e.target.closest('[data-kopieren]'); if (b) { ruf('kopieren', b.closest('.block').querySelector('code').textContent); b.textContent = tx('Kopiert'); setTimeout(() => { b.textContent = tx('Kopieren'); }, 1400); } });
const hell = matchMedia('(prefers-color-scheme: light)'), thema = () => ruf('thema', hell.matches ? '#486168' : '#93aaad'); hell.onchange = () => { thema(); takt.farben(); };

// ---------- Anfang ----------
const a = await ruf('anfang'); chats = a.chats; einst = a.einst; eigenerPc = a.eigen; thema(); verbZeigen(a.verbindungen); computerZeigen(); listeZeigen();
B.bereit({ zoom: () => (einst.schrift || 100) / 100 });
E.bereit({ neuigkeiten: v => ST.neuigkeiten(v, { vonHand: true }), modellwahl: async () => ST.modellwahl(await ruf('modelleSuchen'), { vonHand: true }), optimieren, reparaturMelden, einst, eigen: eigenerPc, STUFEN, LEVEL, dialog, serverDialog, lokalWechsel, einrichten, browserDialog, waDialog, onlydelWarnung, verb: () => verb, chat: () => chat, vorgeben: fuegeEin, geaendert: () => { kopfZeigen(); computerZeigen(); }, listeNeu: async () => { chat = null; chats = await ruf('liste'); listeZeigen(); zeigen(); } });
ST.bereit({ ruf, dialog, el, einst, optimieren, einrichten, verb: () => verb, geaendert: () => { kopfZeigen(); neu(); } });
window.qwen.bei('ende', d => window.intro.ende(d.text)); window.qwen.bei('schliessen', ST.schliessenFragen);
const letzter = localStorage.chat; if (letzter && chats.some(c => c.id === letzter)) await oeffnen(letzter); else zeigen();
// Ganz neu hier: noch hinter dem Vorhang nachsehen, welche Modelle schon auf dem PC sind. Die Sprache kommt danach, darum hier nur Namen und Zahlen
let funde = []; const neuHier = !verb.server.eingerichtet && !einst.modelle?.length && !einst.gesucht;
if (neuHier && einst.sprache) { window.intro.text(tx('Sehe nach, welche Modelle du schon hast')); window.qwen.bei('fund', f => window.intro.fund(f.zahl === 1 ? tx`${f.name}: 1 Modell` : tx`${f.name}: ${f.zahl} Modelle`)); funde = await ruf('modelleSuchen').catch(e => { console.error('Modellsuche:', e.message); return []; }); if (funde.some(f => f.modelle.length)) { window.intro.text(tx('Gefunden')); await new Promise(r => setTimeout(r, 1100)); } }
await window.intro.fertig();
// Erster Start: zuerst die Sprache. Beide Sprachen in einem Dialog, weil noch keine gewaehlt ist
if (!einst.sprache) await new Promise(res => {
  const d = dialog('sprache', '<h2>Language / Sprache</h2><p>You can change this later in the settings.<br>Das lässt sich später in den Einstellungen ändern.</p><div class="sprachen"><button class="knopf" lang="en" data-l="en">English</button><button class="knopf" lang="de" data-l="de">Deutsch</button></div>');
  d.querySelectorAll('[data-l]').forEach(b => { b.onclick = async () => { d.querySelectorAll('button').forEach(x => { x.disabled = true; }); einst.sprache = b.dataset.l; if (await ruf('sprache', b.dataset.l) === 'gleich') d.close(); }; });
  d.querySelector(`[data-l=${SPRACHE}]`).classList.add('haupt'); d.querySelector(`[data-l=${SPRACHE}]`).focus(); d.addEventListener('close', res, { once: true });
});
// Nur fragen, wenn das Gespraech (oder neue Gespraeche) wirklich Qwen auf diesem PC brauchen
const neueVersion = await ruf('neuheiten'); let abgestimmt = false; if (neueVersion) abgestimmt = await ST.neuigkeiten(neueVersion);
if (!abgestimmt) { if (neuHier && funde.some(f => f.modelle.length)) await ST.modellwahl(funde); else if (!verb.server.an && !verb.server.startet && !fremdesModell()) serverDialog(); }
$('#text').focus(); hoehe();
