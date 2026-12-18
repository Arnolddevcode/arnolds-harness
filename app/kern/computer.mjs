// Werkzeug "Computer": Bildschirm sehen, Maus und Tastatur bedienen.
// Fotos, Bildschirme und Esc macht die App selbst (main.mjs, haken). hand.exe (system\hand) bewegt nur Maus und Tastatur und liest Bedienelemente:
// ein Programm, das zugleich Tasten abfragt, Fotos macht und Eingaben schickt, haelt Bitdefender fuer einen Fernsteuer-Trojaner.
// Koordinaten kommen vom Modell als 0 bis 1000 relativ zum letzten Bildschirmfoto (so gibt Qwen4 Klickpunkte von sich aus an).
import { tx } from './sprache.mjs';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { SYSTEM, TMP, einst } from './konfig.mjs';

const HAND = process.env.QWEN_HAND || path.join(SYSTEM, 'hand', 'hand.exe');
const BREITE = 1280, HOEHE = 800;                      // passt zu den ~1024 Bild-Tokens des Bildlesers

export const da = () => process.platform === 'win32' && einst.computer !== false && fs.existsSync(HAND);

// Die App haengt sich hier ein: Fenster verkleinern/zurueckholen, Hinweisleiste, Not-Stopp
export const haken = { beginnt: () => {}, zeigt: () => {}, endet: () => {}, notstopp: () => {}, escFrei: () => {}, foto: null, bildschirme: null };

// ---------- Verbindung zu hand.exe ----------
let p = null, puffer = '', nr = 0, start = null, abgewuergt = false; const offen = new Map();
function hand() {
  if (p) return start;
  p = spawn(HAND, [], { windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'] });
  start = new Promise((ok, nein) => { offen.set('bereit', { ok, nein }); });
  p.stdout.setEncoding('utf8');
  p.stdout.on('data', d => {
    puffer += d; let i;
    while ((i = puffer.indexOf('\n')) >= 0) {
      const z = puffer.slice(0, i).trim(); puffer = puffer.slice(i + 1); if (!z) continue;
      let j; try { j = JSON.parse(z); } catch { continue; }
      const w = offen.get(j.bereit ? 'bereit' : j.id); if (!w) continue; offen.delete(j.bereit ? 'bereit' : j.id);
      j.bereit || j.ok ? w.ok(j) : w.nein(new Error(j.fehler));
    }
  });
  const ich = p;
  const weg = e => { if (p !== ich) return; p = null; for (const w of offen.values()) w.nein(e || new Error(tx('Das Hilfsprogramm für Maus und Tastatur wurde beendet.'))); offen.clear(); };
  p.on('error', e => weg(new Error(tx`Das Hilfsprogramm startet nicht: ${e.message}. Vielleicht hat der Virenschutz es blockiert.`)));
  p.on('exit', () => weg());
  p.stdin.on('error', () => {});
  if (abgewuergt) { abgewuergt = false; start = start.then(async x => { await senden({ art: 'loslassen' }).catch(() => {}); return x; }); }
  return start;
}
async function auftrag(a, ms = 20000) { await hand(); return senden(a, ms); }
function senden(a, ms = 20000) {
  const id = ++nr;
  return new Promise((ok, nein) => {
    const t = setTimeout(() => { offen.delete(id); nein(new Error(tx('Das Hilfsprogramm antwortet nicht.'))); }, ms);
    offen.set(id, { ok: x => { clearTimeout(t); ok(x); }, nein: e => { clearTimeout(t); nein(e); } });
    p.stdin.write(JSON.stringify({ ...a, id }) + '\n');
  });
}
// aktiv: in diesem Lauf wird der PC gesteuert (App-Fenster weg, Hinweisleiste, Esc wird beobachtet). gestoppt: der Nutzer hat Esc gedrueckt
let aktiv = false, gestoppt = false;
function anfangen() { aktiv = true; }
// Esc oder Strg+Alt+Ende (globale Tasten der App): sofort aufhoeren, auch mitten im Ziehen oder Tippen. hand.exe wird beendet;
// beim naechsten Start laesst sie zuerst alle Maustasten und Umschalttasten los.
export function notEsc() {
  if (!aktiv) return false;
  gestoppt = true;
  if (p) {
    const e = new Error(tx('Der Nutzer hat mit Esc abgebrochen.')); for (const w of offen.values()) w.nein(e); offen.clear();
    abgewuergt = true; try { p.kill(); } catch { } p = null; hand().catch(() => {});
  }   // gleich neu starten: loslassen, damit keine Maus- oder Strg-Taste haengen bleibt
  haken.notstopp(); return true;
}
export function wiederFrei() { gestoppt = false; }                   // nach einer Antwort des Nutzers
export function fertig(chat) { if (aktiv) haken.endet(chat, false); aktiv = false; gestoppt = false; beenden(); }
export function beenden() { try { p?.kill(); } catch { } p = null; }

// ---------- Bildschirme und Foto ----------
async function bildschirme() { if (!haken.bildschirme) throw new Error(tx('Bildschirmfotos gehen nur in der App.')); return haken.bildschirme(); }
async function waehlen(chat, nrWunsch) {
  const l = await bildschirme();
  const b = l.find(x => x.nr === nrWunsch) || l.find(x => x.nr === chat.computer?.bildschirm) || l.find(x => x.haupt) || l[0];
  return { b, l };
}
// Foto: speichert, merkt sich den Bereich fuer spaetere Klicks
async function foto(chat, { bildschirm, bereich } = {}) {
  const { b, l } = await waehlen(chat, bildschirm);
  let x = b.x, y = b.y, w = b.w, h = b.h;
  const zoom = Array.isArray(bereich) && bereich.length === 4;
  if (zoom) {
    const r = chat.computer || { x, y, w, h }, k = bereich.map(v => Math.max(0, Math.min(1000, Number(v) || 0)));
    const [x1, x2] = [Math.min(k[0], k[2]), Math.max(k[0], k[2])], [y1, y2] = [Math.min(k[1], k[3]), Math.max(k[1], k[3])];
    if (x2 - x1 < 10 || y2 - y1 < 10) throw new Error(tx('Der Ausschnitt ist zu klein.'));
    x = Math.round(r.x + r.w * x1 / 1000); y = Math.round(r.y + r.h * y1 / 1000); w = Math.round(r.w * (x2 - x1) / 1000); h = Math.round(r.h * (y2 - y1) / 1000);
  }
  const ordner = path.join(TMP, 'computer'); fs.mkdirSync(ordner, { recursive: true });
  const datei = path.join(ordner, crypto.randomBytes(5).toString('hex') + '.png');
  const r = await haken.foto({ x, y, w, h, breite: BREITE, hoehe: HOEHE, datei, vergroessern: zoom ? 3 : 1 });
  if (!zoom) chat.computer = { x, y, w, h, bildschirm: b.nr };
  const mehr = l.length > 1 ? tx` Bildschirm ${b.nr} von ${l.length}.` : '';
  return { datei, text: zoom ? tx`Ausschnitt (${r.w}x${r.h}). Klickpunkte beziehen sich weiter auf das ganze Bildschirmfoto.` : tx`Bildschirm (${b.w}x${b.h} Pixel, gezeigt als ${r.w}x${r.h}).${mehr} Gib Punkte als x,y von 0 bis 1000 an (0,0 = oben links, 1000,1000 = unten rechts).` };
}

// 0..1000 -> echte Pixel im zuletzt fotografierten Bereich
function punkt(chat, x, y) {
  const r = chat.computer; if (!r) throw new Error(tx('Mach zuerst ein Bildschirmfoto (aktion bild).'));
  const f = v => { const z = Number(v); if (!Number.isFinite(z) || z < 0 || z > 1000) throw new Error(tx('x und y gehen von 0 bis 1000.')); return z; };
  return { x: Math.round(r.x + r.w * f(x) / 1000), y: Math.round(r.y + r.h * f(y) / 1000) };
}

// ---------- Eine Aktion ----------
const KNOPF = { klick: ['links', 1], doppelklick: ['links', 2], dreifachklick: ['links', 3], rechtsklick: ['rechts', 1], mittelklick: ['mitte', 1] };
// Wurde das Zielfenster (zuletzt mit fokus geholt) von einem anderen Programm verdeckt, kommt es vor der Eingabe wieder nach vorne.
// Dialoge desselben Programms zaehlen nicht als Verdecken.
async function zielVorne(chat) {
  const z = chat.computerZiel; if (!z) return '';
  const v = await auftrag({ art: 'vorne' });
  if (v.pid === z.pid || String(v.titel).toLowerCase().includes(z.titel.toLowerCase())) return '';
  try { const f = await auftrag({ art: 'fokus', titel: z.titel }); z.pid = f.pid; await new Promise(r => setTimeout(r, 250)); return tx` (${f.titel} war verdeckt und wurde wieder nach vorne geholt)`; }
  catch { chat.computerZiel = null; return ''; }
}
async function eins(chat, a) {
  const art = a.aktion;
  const hinweis = KNOPF[art] || ['ziehen', 'scrollen', 'tippen', 'taste'].includes(art) ? await zielVorne(chat) : '';
  return (await eins2(chat, a)) + hinweis;
}
async function eins2(chat, a) {
  const art = a.aktion;
  if (KNOPF[art]) { const q = punkt(chat, a.x, a.y); await auftrag({ art: 'klick', ...q, knopf: KNOPF[art][0], anzahl: KNOPF[art][1], tasten: a.tasten || '' }); return tx`${art} bei ${a.x},${a.y}`; }
  switch (art) {
    case 'bewegen': await auftrag({ art: 'bewegen', ...punkt(chat, a.x, a.y) }); return tx`Maus auf ${a.x},${a.y}`;
    case 'ziehen': { const v = punkt(chat, a.x, a.y), n = punkt(chat, a.x2, a.y2); await auftrag({ art: 'ziehen', x1: v.x, y1: v.y, x2: n.x, y2: n.y }); return tx`gezogen von ${a.x},${a.y} nach ${a.x2},${a.y2}`; }
    case 'scrollen': { const q = a.x == null ? punkt(chat, 500, 500) : punkt(chat, a.x, a.y); await auftrag({ art: 'scrollen', ...q, richtung: a.richtung || 'unten', menge: a.menge || 3, tasten: a.tasten || '' }); return tx`gescrollt ${a.richtung || 'unten'}`; }
    case 'tippen': if (typeof a.text !== 'string' || !a.text) throw new Error(tx('text fehlt.')); await auftrag({ art: 'tippen', text: a.text }, 60000 + a.text.length * 30); return tx`getippt: ${a.text.length > 60 ? a.text.slice(0, 60) + '…' : a.text}`;
    case 'taste': {
      if (!a.taste) throw new Error(tx('taste fehlt, z.B. "enter" oder "ctrl+s".'));
      const esc = /(^|\+)\s*(esc|escape)\s*$/i.test(String(a.taste));
      if (esc) haken.escFrei(true);
      try { await auftrag({ art: 'taste', taste: a.taste, wiederholen: a.menge || 1 }); } finally { if (esc) setTimeout(() => haken.escFrei(false), 150); }
      return tx`Taste ${a.taste}`;
    }
    case 'fokus': { const r = await auftrag({ art: 'fokus', titel: String(a.titel || '') }); chat.computerZiel = { titel: String(a.titel || ''), pid: r.pid }; return tx`Fenster vorne: ${r.titel}${r.vorne ? '' : tx(' (Windows hat es nicht ganz nach vorne gelassen)')}`; }
    case 'warten': await auftrag({ art: 'warten', ms: Math.round(Math.min(30, Math.max(0.1, Number(a.sekunden) || 1)) * 1000) }, 35000); return tx`${a.sekunden || 1} s gewartet`;
    default: throw new Error(tx`Unbekannte Aktion: ${art}`);
  }
}
export const STEUERT = new Set([...Object.keys(KNOPF), 'bewegen', 'ziehen', 'scrollen', 'tippen', 'taste', 'fokus', 'warten', 'schritte']);

// ---------- Werkzeug ----------
// Rueckgabe: { text, bild? } – bild = Pfad zu einem PNG
export async function ausfuehren(chat, a, signal) {
  if (!da()) throw new Error(process.platform === 'win32' ? tx('Die Computer-Steuerung ist aus (Einstellungen, Browser) oder das Hilfsprogramm fehlt.') : tx('Die Computer-Steuerung gibt es nur unter Windows.'));
  const art = a.aktion;
  if (gestoppt) throw new Error(tx('Der Nutzer hat die Steuerung mit Esc beendet. Mach nicht weiter, frag ihn mit AskUser.'));
  if (art !== 'bildschirme' && art !== 'fenster') { anfangen(); if (haken.beginnt(chat)) await new Promise(r => setTimeout(r, 450)); }
  if (art === 'bild') { const f = await foto(chat, { bildschirm: a.bildschirm }); return { text: f.text, bild: f.datei }; }
  if (art === 'zoom') { if (!chat.computer) await foto(chat, {}); const f = await foto(chat, { bereich: a.bereich }); return { text: f.text, bild: f.datei }; }
  if (art === 'fenster') {
    const l = (await auftrag({ art: 'fenster' })).fenster.slice(0, 40);
    return { text: l.map(f => `${f.vorne ? '* ' : ''}${f.titel} [${f.programm}]${f.klein ? tx(' (verkleinert)') : ''}`).join('\n') + tx('\n\n* = vorne. Mit aktion fokus und einem Teil des Titels nach vorne holen.') };
  }
  if (art === 'elemente') {
    if (!chat.computer) { const { b } = await waehlen(chat, a.bildschirm); chat.computer = { x: b.x, y: b.y, w: b.w, h: b.h, bildschirm: b.nr }; }
    const r = await auftrag({ art: 'elemente', titel: String(a.titel || ''), max: 300 }, 15000), c = chat.computer, zeilen = [];
    const rel = (v, o, g) => Math.round((v - o) / g * 1000);
    for (const e of r.elemente) {
      const mx = e.x + e.w / 2, my = e.y + e.h / 2;
      if (mx < c.x || my < c.y || mx > c.x + c.w || my > c.y + c.h) continue;
      zeilen.push(`${e.typ} "${e.name}"${e.wert ? ` = "${e.wert}"` : ''}${e.aus ? tx(' (gesperrt)') : ''} @ ${rel(mx, c.x, c.w)},${rel(my, c.y, c.h)}`);
    }
    const nurRahmen = zeilen.filter(z => !/^(TitleBar|MenuBar|MenuItem "System|Pane "(Non Client|AppWindow)|Button "(Minimi|Maximi|Close|Schlie)|Button "(Minimize|Maximize)")/.test(z)).length < 3;
    if (nurRahmen) zeilen.push(tx('Dieses Fenster zeigt seinen Inhalt nicht als Text (z.B. WhatsApp oder andere Web-Apps). Arbeite mit aktion bild und zoom.'));
    return { text: tx`Fenster: ${r.fenster}. Bedienelemente mit Mittelpunkt x,y (0 bis 1000 wie im Bildschirmfoto):` + '\n' + zeilen.join('\n') + (r.vollstaendig ? '' : tx('\n(abgebrochen, Fenster antwortet langsam)')) };
  }
  if (art === 'bildschirme') { const l = await bildschirme(); return { text: l.map(b => `${b.nr}: ${b.w}x${b.h}${b.haupt ? tx(' (Hauptbildschirm)') : ''}`).join('\n') }; }
  if (!STEUERT.has(art)) throw new Error(tx`Unbekannte Aktion: ${art}`);
  let liste = art === 'schritte' ? (Array.isArray(a.schritte) ? a.schritte : []) : [a];
  const fotoAmEnde = liste.some(s => s?.aktion === 'bild'); liste = liste.filter(s => s?.aktion !== 'bild');   // "bild" in der Kette = Foto am Ende
  if (!liste.length) throw new Error(tx('schritte ist leer.'));
  if (liste.length > 30) throw new Error(tx('Höchstens 30 Schritte auf einmal.'));
  const erledigt = [];
  for (const [i, s] of liste.entries()) {
    signal?.throwIfAborted();
    if (s?.aktion === 'schritte' || !STEUERT.has(s?.aktion)) throw new Error(tx`Schritt ${i + 1}: unbekannte Aktion ${s?.aktion}. Erlaubt: ${[...STEUERT].filter(x => x !== 'schritte').join(', ')}.`);
    try { const t = await eins(chat, s); erledigt.push(t); haken.zeigt(t); }
    catch (e) {
      if (gestoppt) throw new Error(tx('Der Nutzer hat die Steuerung mit Esc beendet. Mach nicht weiter, frag ihn mit AskUser.'));
      throw new Error((erledigt.length ? tx`Erledigt: ${erledigt.join('; ')}. ` : '') + tx`Schritt ${i + 1} ging nicht: ${e.message}`);
    }
    if (liste.length > 1) await new Promise(r => setTimeout(r, 150));
  }
  let text = erledigt.join('; ') + '.';
  if (a.bild || fotoAmEnde || art === 'schritte' && a.bild !== false) { await new Promise(r => setTimeout(r, 500)); const f = await foto(chat, {}); return { text: text + '\n' + f.text, bild: f.datei }; }
  return { text: text + tx(' Mit aktion bild siehst du das Ergebnis.') };
}
