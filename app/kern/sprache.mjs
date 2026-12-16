// Deutsch oder Englisch. Der deutsche Text steht im Code und ist zugleich der Schluessel: tx('Text') oder tx`Text ${wert}`.
import { einst } from './konfig.mjs';
import EN from './en.mjs';
// Solange nichts gewaehlt ist, entscheidet die Sprache von Windows
const windows = /^de\b/i.test(process.env.QWEN_SPRACHE || Intl.DateTimeFormat().resolvedOptions().locale) ? 'de' : 'en';
export const sprache = () => einst.sprache || windows;
export const englisch = () => sprache() === 'en';
export function tx(s, ...w) {
  const k = typeof s === 'string' ? s : s.reduce((a, q, i) => a + (i ? `{${i - 1}}` : '') + q, ''), e = englisch() ? EN[k] ?? k : k;
  return typeof s === 'string' ? e : e.replace(/\{(\d+)\}/g, (_, i) => String(w[i]));
}
