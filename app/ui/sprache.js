// Deutsch oder Englisch. Der deutsche Text steht im Code und ist zugleich der Schluessel: tx('Text') oder tx`Text ${wert}`.
import EN from './en.js';
export const SPRACHE = new URLSearchParams(location.search).get('sprache') === 'en' ? 'en' : 'de', LOKAL = SPRACHE === 'en' ? 'en-US' : 'de-DE';
export function tx(s, ...w) {
  const k = typeof s === 'string' ? s : s.reduce((a, q, i) => a + (i ? `{${i - 1}}` : '') + q, ''), e = SPRACHE === 'en' ? EN[k] ?? k : k;
  return typeof s === 'string' ? e : e.replace(/\{(\d+)\}/g, (_, i) => String(w[i]));
}
// Feste Texte aus index.html
if (SPRACHE === 'en') {
  document.documentElement.lang = 'en';
  const alle = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); for (let n; (n = alle.nextNode());) { const k = n.data.trim(); if (EN[k]) n.data = n.data.replace(k, EN[k]); }
  for (const a of ['title', 'placeholder', 'aria-label']) for (const e of document.querySelectorAll(`[${a}]`)) e.setAttribute(a, tx(e.getAttribute(a)));
}
