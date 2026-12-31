// Befunde der Selbstpruefung einer 3D-Szene ueber mehrere Bilder hinweg. Die Seite wird fuer jedes Bild neu geladen und kann selbst nicht zaehlen.
// Anlass: Der Farbabstand eines Laternenmasts kostete vier Denkrunden, waehrend anderes noch schwebte (Hinweise von capitaharlock und nootxlm im
// Hugging-Face-Forum, 30.12.2026). Darum: hoechstens zwei Versuche je Befund, dann UNGELOEST, und Unsicheres steht getrennt als MOEGLICH.
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto';
import { tx } from './sprache.mjs';

export const GRENZE = 2;
const hash = t => crypto.createHash('sha1').update(t).digest('hex').slice(0, 12), ZAHL = /\d+(?:[.,]\d+)?/g;
// "Haus 1: SCHWEBT 0.40 m ..." und "Haus 2: SCHWEBT ..." sind zwei Befunde, 0.40 und 0.35 m derselbe
const teilVon = z => /^([^:]{1,60}): /.exec(z)?.[1] || '', ART = [[/NIE im Bild|^: nur [\d.]+ % des Bildes/, 'zu sehen'], [/VERDECKT/, 'verdeckt'], [/ABGESCHNITTEN/, 'abgeschnitten'], [/SCHWEBT/, 'schwebt'], [/besteht nur aus/, 'grob'], [/hebt sich/, 'farbe']];
// Gleiche Art = gleicher Befund, auch wenn jetzt etwas anderes davorsteht: Sonst finge das Zaehlen bei jedem neuen Platz von vorn an
const schluessel = z => { const n = teilVon(z), r = z.slice(n.length), a = n && ART.find(x => x[0].test(r)); return n + '|' + (a ? a[1] : r.replace(ZAHL, '#')); };
const werte = z => (z.slice(teilVon(z).length).match(ZAHL) || []).map(x => Number(x.replace(',', '.')));
const bewegt = (a, b) => a.length !== b.length || a.some((x, i) => Math.abs(x - b[i]) > Math.max(.005, .1 * Math.max(Math.abs(x), Math.abs(b[i]))));

// Quelltext der Seite mit ihren eigenen Skripten, ohne Baukaesten und Bibliotheken
export function quelleVon(datei) {
  try { const t = fs.readFileSync(datei, 'utf8'), l = [t]; for (const m of t.matchAll(/<script[^>]+src=["']([^"':?#]+\.m?js)/gi)) { const p = path.resolve(path.dirname(datei), m[1]); if (/(three|szene|fahrzeug|bausteine)[^\\/]*\.js$/i.test(p) || !fs.existsSync(p) || fs.statSync(p).size > 3e5) continue; l.push(fs.readFileSync(p, 'utf8')); } return l.join('\n'); } catch { return ''; }
}
// Der Aufruf S.teil('Name', ...) bis zu seiner schliessenden Klammer. '' = nicht gefunden (Name aus einer Schleife)
export function block(quelle, name) {
  const n = name.replace(/ \d+$/, ''); let a = -1; for (const x of [name, n]) for (const q of ['\'', '"', '`']) { if (a < 0) { const m = new RegExp(`\\b(?:teil|ding)\\(\\s*${q}${x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}${q}`).exec(quelle); if (m) a = m.index; } }
  if (a < 0) return ''; let tief = 0, i = quelle.indexOf('(', a);
  for (; i < quelle.length; i++) { const c = quelle[i]; if (c === '\'' || c === '"' || c === '`') { for (i++; i < quelle.length && quelle[i] !== c; i++) if (quelle[i] === '\\') i++; } else if (c === '/' && quelle[i + 1] === '/') { const e = quelle.indexOf('\n', i); i = e < 0 ? quelle.length : e; } else if ('([{'.includes(c)) tief++; else if (')]}'.includes(c) && !--tief) return quelle.slice(a, i + 1); }
  return quelle.slice(a, a + 4000);
}
// Ein Versuch zaehlt nur, wenn er diesem Befund galt: Das Teil selbst wurde geaendert (1) oder sein Messwert hat sich durch etwas anderes bewegt, etwa die
// Kamera (1/2). Hat ein Teil mehrere Befunde, galt die Aenderung dem, dessen Messwert sich bewegt hat, den anderen nur halb. Ein zweites Foto ohne Aenderung oder Arbeit an einem anderen Teil zaehlt nicht. Zaehler bleiben stehen, auch wenn ein Befund kurz weg war (Pendeln).
export function verfolgen(chat, seite, zeilen, moeglich, quelle) {
  const B = chat.befunde ||= {}, ziel = (quelle.match(/\bziel\s*:\s*(\[[^\]]*\]|[^,}\n]+)/g) || []).join('|'), h = hash(quelle), S = B[seite] ||= { h, ziel, e: {}, m: {} }, neu = S.h !== h, zaehlt = neu && S.ziel === ziel, offen = [], fest = [], letzte = [];
  const ks = Object.keys(B); if (ks.length > 8) delete B[ks[0]];
  for (const e of Object.values(S.e)) e.da = false;
  const je = {}; for (const z of [...zeilen, ...moeglich]) je[teilVon(z)] = (je[teilVon(z)] || 0) + 1;
  for (const z of zeilen) {
    const k = schluessel(z), name = teilVon(z), b = name ? block(quelle, name) : '', w = werte(z), e = S.e[k];
    if (!e) S.e[k] = { n: 0, w, b: hash(b), z, da: true };
    else { if (zaehlt) { const weg = bewegt(e.w, w); e.n += b && e.b !== hash(b) ? (weg || je[name] === 1 ? 1 : .5) : weg ? (b ? .5 : 1) : 0; } Object.assign(e, { w, b: hash(b), z, da: true }); }
    const n = S.e[k].n; if (n >= GRENZE && n < GRENZE + 1) letzte.push(z); (n >= GRENZE ? fest : offen).push(n >= GRENZE ? z : z + (n >= 1 ? tx(' (schon einmal versucht, noch nicht behoben)') : ''));
  }
  // Moegliches zeigt die App bei hoechstens zwei Staenden der Seite, dann ist es entschieden
  const sehen = moeglich.filter(z => { const k = schluessel(z), m = S.m[k]; if (m === undefined) S.m[k] = 1; else if (neu) S.m[k]++; return S.m[k] <= GRENZE; });
  Object.assign(S, { h, ziel }); return { offen, fest, sehen, letzte };
}
// Alles, was nach zwei Versuchen noch da ist: fuer die Abnahme und die Antwort am Ende
export const ungeloest = chat => [...new Set(Object.values(chat.befunde || {}).flatMap(s => Object.values(s.e).filter(e => e.da && e.n >= GRENZE).map(e => e.z)))];

const liste = (log, kopf) => { const t = log.findLast(x => x.startsWith(kopf + ':\n- ')); return t ? t.slice(kopf.length + 4).split('\n- ').map(x => x.trim()).filter(Boolean) : []; };
// Nimmt die Befunde aus dem Protokoll der Seite und schreibt sie fuer das Modell auf. { log: der Rest, text }
export function auswerten(chat, datei, groesse, log) {
  const da = log.findLast(x => x.startsWith('SZENE MAENGEL')); if (!da || !datei) return { log, text: '' };
  const M = liste(log, 'SZENE MAENGEL'), W = liste(log, 'SZENE MOEGLICH'), r = verfolgen(chat, datei + '|' + groesse, M, W, quelleVon(datei)), l = [];
  if (r.sehen.length) l.push(tx`MOEGLICH, bitte einmal ansehen. Das ist unsicher gemessen und oft in Ordnung: Ist die Sache im Bild gut zu erkennen, lass sie so.\n- ${r.sehen.join('\n- ')}`);
  const fest = r.offen.length ? r.fest : r.fest.filter(x => !r.letzte.includes(x));
  if (fest.length) l.push(tx`UNGELOEST nach zwei Versuchen. Lass diese Punkte jetzt liegen und nimm dir die anderen vor. Nenne sie dem Nutzer am Ende ehrlich:\n- ${fest.join('\n- ')}`);
  // Alles andere ist behoben: Was der Nutzer ausdruecklich wollte, ist einen letzten, ganz anderen Versuch wert (das Fahrrad im Cafe, 31.12.2026)
  if (!r.offen.length && r.letzte.length) l.push(tx`Sonst ist alles behoben. Hat der Nutzer etwas davon ausdruecklich verlangt, gib ihm EINEN letzten Versuch auf einem ganz anderen Weg, zum Beispiel an einem anderen Platz vorn im Bild:\n- ${r.letzte.join('\n- ')}`);
  l.push(r.offen.length ? tx`SZENE MAENGEL, sicher gemessen, bitte beheben:\n- ${r.offen.join('\n- ')}` : M.length ? tx('SZENE MAENGEL: sonst keine messbaren.') : da);
  l.push(tx('NICHT GEMESSEN: ob ein Fremder jede Sache sofort erkennt, ob etwas leer wirkt und ob der Stil passt. Das siehst du nur selbst am Bild.'));
  return { log: log.filter(x => !/^SZENE (MAENGEL|MOEGLICH)/.test(x)), text: l.join('\n\n') };
}
