// Denklevel und Ultracode.
// Das Modell kennt nur drei Denkstufen (low, high, xhigh). Das Wort steht ganz vorn im Prompt: wechselt es, liest der Server das
// Gespraech neu ein. Das Token-Limit (budget) setzt der Server durch, es aendert den Prompt nicht. So werden fuenf Level daraus.
import { tx } from './sprache.mjs';
export const LEVEL = {
  aus: { wort: null, budget: 0 },
  low: { wort: 'low', budget: 1000 },
  medium: { wort: 'high', budget: 2500 },
  high: { wort: 'high', budget: 12000 },
  xhigh: { wort: 'xhigh', budget: 24000 },
  max: { wort: 'xhigh', budget: 48000 }
};
export const ANTWORT = 16000;                                 // Platz fuer die Antwort, zusaetzlich zum Denken
// Aeltere Gespraeche haben hier true oder false stehen
export const level = v => v === false ? 'aus' : Object.hasOwn(LEVEL, v) ? v : 'high';

// Automatisch zusammenfassen in zwei Stufen (Nutzerwunsch 19.12.2026; vorher 80 %, das verschenkte bis zu einem Viertel):
//  normal 87 %: nach einer fertigen Aufgabe, bevor die naechste beginnt
//  zwang  92 %: Obergrenze, die App fasst mitten in der Aufgabe vor dem naechsten Schritt zusammen
// Denken und Antwort werden vom freien Rest begrenzt (frei in modell.mjs).
export const KOMPAKT = { normal: 0.87, zwang: 0.92 };
export const grenze = (max, denken, stufe = 'normal') => Math.round(max * KOMPAKT[stufe]);
// Letzter Aufruf + Ergebnis, wenn sie zusammen mit der Zusammenfassung (bis 10.000 Tokens) nicht mehr ins Fenster passen. Sonst leer
export function abtrennen(m, lang, max) { const i = m.findLastIndex(x => x.role === 'assistant'), e = m.slice(i); return i > 2 && lang + 11500 > max && e.length > 1 && e.slice(1).some(x => Array.isArray(x.content) && x.content.some(y => y.type === 'tool_result')) ? e : []; }

// Ultracode: nach dem Nachdenken muss das Modell seine Ergebnisse mit "Notizen" festhalten und denkt auf dieser Grundlage weiter.
// Kurze Runden statt einer langen (gemessen: ohne eigenes Limit dachte xhigh 14.640 Tokens am Stueck, fast 6 Minuten, bis zur ersten Notiz).
export const RUNDEN = { low: 2, medium: 3, high: 3, xhigh: 4, max: 5 };
export const RUNDE_BUDGET = { low: 1000, medium: 1500, high: 4000, xhigh: 6000, max: 10000 };
export const AUFFRISCHEN = 10;                                // nach so vielen Schritten ohne Notizen noch eine Runde
export const ULTRA_START = tx('[Ultracode] Denk zuerst gruendlich nach, bevor du handelst: Was genau ist verlangt, welche Wege gibt es, was kann schiefgehen? Danach haeltst du das Wichtige mit Notizen fest und denkst auf dieser Grundlage weiter. Nur die Notizen bleiben dir erhalten, deine Gedanken nicht. Wird das Nachdenken unterbrochen, ist das normal: notiere den Stand, du denkst in der naechsten Runde weiter. Bei einer einfachen Frage reicht eine Notiz ohne offene Punkte.');
// Wieviel steht in den neuen Notizen, was noch nicht dastand? Gemessen am 26.12.2026: 14 von 15 Folgerunden enthielten unter 20 % Neues, oft 0 %
const woerter = l => new Set(l.join(' ').toLowerCase().match(/\p{L}{5,}|\d+(?:[.,]\d+)?/gu) || []);
export const NEU_MIN = .2;
export function neuesIn(neu, alt) { const n = woerter(neu), a = woerter(alt); let x = 0; for (const w of n) if (!a.has(w)) x++; return n.size ? x / n.size : 0; }
export function notizAntwort(offen, weiter, imKreis = false) {
  if (imKreis) return tx`Notiert, aber darin steht kaum Neues: Durch Nachdenken kommst du hier nicht weiter. Klaere die offenen Punkte jetzt durch HANDELN: nachsehen, messen, ausprobieren.${offen.length ? '\n' + offen.map((o, i) => `${i + 1}. ${o}`).join('\n') : ''}`;
  if (!weiter) return tx('Notiert. Arbeite jetzt auf Grundlage deiner Notizen: Aufgabe ausfuehren oder antworten. Der Nutzer sieht die Notizen, wiederhole sie nicht.');
  if (!offen.length) return tx('Notiert. Handle noch NICHT, denk weiter: Geh deine Notizen kritisch durch, spiel zwei oder drei konkrete Faelle Schritt fuer Schritt damit durch, auch Grenzfaelle, und such gezielt nach dem Punkt, der nicht stimmt. Notiere danach nur Neues und Korrekturen.');
  return tx`Notiert. Handle noch NICHT, denk jetzt ausfuehrlich weiter ueber:\n${offen.map((o, i) => `${i + 1}. ${o}`).join('\n')}\nGeh jeden Punkt einzeln durch, spiel konkrete Faelle durch und such gezielt nach einem Fehler in deinen bisherigen Notizen. Was nur durch Nachsehen oder Ausprobieren zu klaeren ist, gehoert nicht mehr in offen. Notiere danach nur Neues und Korrekturen.`;
}
// Qwen schreibt den Werkzeugaufruf manchmal ans Ende des Denkens statt in die Antwort. Steht er dort vollstaendig, ist er so gemeint: Die App fuehrt ihn aus
// (mit derselben Freigabe wie sonst), statt das Modell alles noch einmal schreiben zu lassen. Am 27.12.2026 ging so eine ganze index.html verloren.
const IM_DENKEN = /(?:\s*<tool_call>\s*<function=[\w.-]+>(?:(?!<\/tool_call>)[\s\S])*<\/function>\s*<\/tool_call>)+\s*$/;
export function aufrufAusDenken(inhalt, defs) {
  const i = inhalt.findLastIndex(b => b.type === 'thinking'); if (i < 0 || inhalt.some(b => b.type !== 'thinking')) return null; const text = inhalt[i].thinking || '', m = IM_DENKEN.exec(text); if (!m) return null; const rufe = [];
  for (const [, name, innen] of m[0].matchAll(/<function=([\w.-]+)>([\s\S]*?)<\/function>\s*<\/tool_call>/g)) { const d = defs.find(x => x.name === name); if (!d) return null; const input = {};
    for (const [, k, roh] of innen.matchAll(/<parameter=([\w.-]+)>\n?([\s\S]*?)\n?<\/parameter>/g)) { const art = d.input_schema?.properties?.[k]?.type, w = roh.trim(); let v = roh; if (art === 'number' || art === 'integer') v = w !== '' && Number.isFinite(+w) ? +w : roh; else if (art === 'boolean') v = /^true$/i.test(w); else if (art === 'array' || art === 'object') { try { v = JSON.parse(w); } catch { return null; } } input[k] = v; }
    rufe.push({ type: 'tool_use', id: 'toolu_d' + Math.random().toString(36).slice(2, 12) + rufe.length, name, input }); }
  if (!rufe.length) return null; return [...inhalt.slice(0, i), { ...inhalt[i], thinking: text.slice(0, m.index).trimEnd() || '...' }, ...inhalt.slice(i + 1), ...rufe];
}
