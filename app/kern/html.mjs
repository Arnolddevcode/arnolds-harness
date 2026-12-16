// HTML in lesbaren Text umwandeln
import { tx } from './sprache.mjs';
export function htmlText(h) {
  const titel = h.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.trim() || '';
  const ent = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', auml: 'ä', ouml: 'ö', uuml: 'ü', Auml: 'Ä', Ouml: 'Ö', Uuml: 'Ü', szlig: 'ß', ndash: '–', mdash: '—', hellip: '…', bdquo: '„', ldquo: '“', rdquo: '”', euro: '€' };
  const zeichen = x => { try { return String.fromCodePoint(x || 32); } catch { return ''; } };
  const text = h.replace(/<(script|style|noscript|svg|template|head)\b[\s\S]*?<\/\1>/gi, '').replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<a\b[^>]*href="(https?:[^"]+)"[^>]*>([\s\S]*?)<\/a>/gi, (_, u, x) => { const i = x.replace(/<[^>]+>/g, '').trim(); return i ? `${i} (${u})` : ''; })
    .replace(/<li\b[^>]*>/gi, '\n- ').replace(/<h([1-6])\b[^>]*>/gi, (_, k) => '\n\n' + '#'.repeat(k) + ' ').replace(/<(br|\/p|\/div|\/h\d|\/tr|\/section|\/article|p)\b[^>]*>/gi, '\n').replace(/<\/t[dh]>/gi, ' | ')
    .replace(/<[^>]+>/g, '').replace(/&#x([0-9a-f]+);/gi, (_, x) => zeichen(parseInt(x, 16))).replace(/&#(\d+);/g, (_, x) => zeichen(+x)).replace(/&(\w+);/g, (m, x) => ent[x] ?? m)
    .replace(/[ \t]+/g, ' ').replace(/ ?\r?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  return (titel ? tx`Titel: ${titel}\n\n` : '') + text;
}
