// Kleiner Markdown-Umsetzer. Alles wird zuerst entschaerft (esc), darum kann Text vom Modell kein HTML einschleusen.
import { tx, LOKAL } from './sprache.js';
export const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

function zeile(t) {
  const code = [];
  t = t.replace(/(`+)(.+?)\1(?!`)/g, (_, __, c) => { code.push(`<code>${esc(c.trim())}</code>`); return `\u0001${code.length - 1}\u0002`; });
  t = esc(t)
    .replace(/!?\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank">$1</a>')
    .replace(/(^|[\s(*])(https?:\/\/[^\s<)*]+[^\s<).,;:!?*])/g, '$1<a href="$2" target="_blank">$2</a>')
    .replace(/\*\*(?=\S)(.+?)\*\*/g, '<strong>$1</strong>').replace(/__(?=\S)(.+?)__/g, '<strong>$1</strong>')
    .replace(/(^|[^\w*])\*(?=\S)([^*]+?)\*(?!\w)/g, '$1<em>$2</em>').replace(/~~(.+?)~~/g, '<s>$1</s>');
  return t.replace(/\u0001(\d+)\u0002/g, (_, i) => code[i]);
}
const WORTE = /\b(function|const|let|var|return|if|else|for|while|class|new|import|from|export|default|async|await|try|catch|finally|throw|def|self|elif|in|not|and|or|is|None|True|False|true|false|null|undefined|public|private|static|void|int|float|string|bool|struct|enum|switch|case|break|continue|this|lambda|with|as|pass|yield|using|namespace|param|foreach|echo)\b/;
function farbe(t, art) {
  if (t.length > 40000) return esc(t);
  const raute = /^(py|python|ps1|powershell|sh|bash|yaml|yml|toml|ruby)$/i.test(art);
  const re = new RegExp(`(${raute ? '#[^\\n]*' : '//[^\\n]*|/\\*[\\s\\S]*?\\*/|<!--[\\s\\S]*?-->'})|("(?:\\\\.|[^"\\\\\\n])*"|'(?:\\\\.|[^'\\\\\\n])*'|\`(?:\\\\.|[^\`\\\\])*\`)|(\\b\\d[\\d.]*\\b)|([A-Za-z_]\\w*)`, 'g');
  let aus = '', pos = 0, m;
  while ((m = re.exec(t))) {
    aus += esc(t.slice(pos, m.index)); pos = re.lastIndex;
    const k = m[1] ? 'c' : m[2] ? 's' : m[3] ? 'n' : WORTE.test(m[4]) && m[4].match(WORTE)[0] === m[4] ? 'k' : '';
    aus += k ? `<span class="c-${k}">${esc(m[0])}</span>` : esc(m[0]);
  }
  return aus + esc(t.slice(pos));
}
const zellen = z => z.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map(c => c.replace(/\\\|/g, '|').trim());

export function markdown(text) {
  const z = text.replace(/\r/g, '').split('\n'); let i = 0, aus = '';
  const istListe = s => /^\s*([-*+]|\d+[.)])\s+/.test(s);
  function liste(einzug) {
    const geordnet = /^\s*\d/.test(z[i]); let h = geordnet ? `<ol start="${parseInt(z[i].trim(), 10)}">` : '<ul>';
    while (i < z.length) {
      const m = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/.exec(z[i]);
      if (!m || m[1].length < einzug || /^\d/.test(m[2]) !== geordnet && m[1].length <= einzug) break;
      let inhalt = m[3]; i++; let innen = '';
      while (i < z.length) {
        const n = /^(\s*)/.exec(z[i])[1].length;
        if (!z[i].trim()) { if (z[i + 1] && /^\s*/.exec(z[i + 1])[0].length > m[1].length || istListe(z[i + 1] || '')) { i++; continue; } break; }
        if (istListe(z[i])) { if (n > m[1].length + 1) { innen += liste(n); continue; } break; }
        if (n > m[1].length) { inhalt += ' ' + z[i].trim(); i++; } else break;
      }
      const k = /^\[([ xX])\]\s+(.*)$/.exec(inhalt);
      h += `<li>${k ? (k[1] === ' ' ? '☐ ' : '☑ ') + zeile(k[2]) : zeile(inhalt)}${innen}</li>`;
    }
    return h + (geordnet ? '</ol>' : '</ul>');
  }
  while (i < z.length) {
    const s = z[i]; let m;
    if (!s.trim()) { i++; continue; }
    if ((m = /^\s*(```+|~~~+)\s*([\w+#.-]*)/.exec(s))) {
      const ein = /^\s*/.exec(s)[0].length, b = []; i++;
      while (i < z.length && !z[i].trim().startsWith(m[1])) b.push(z[i++].slice(Math.min(ein, /^\s*/.exec(z[i - 1])[0].length))); i++;
      aus += tx`<div class="block"><header><span>${esc(m[2] || 'Text')}</span><button data-kopieren>Kopieren</button></header><pre><code>${farbe(b.join('\n'), m[2])}</code></pre></div>`; continue;
    }
    if ((m = /^(#{1,6})\s+(.*)$/.exec(s))) { const n = Math.min(4, m[1].length); aus += `<h${n}>${zeile(m[2].replace(/\s+#+$/, ''))}</h${n}>`; i++; continue; }
    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(s)) { aus += '<hr>'; i++; continue; }
    if (s.includes('|') && /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(z[i + 1] || '')) {
      aus += `<div class="tab"><table><thead><tr>${zellen(s).map(c => `<th>${zeile(c)}</th>`).join('')}</tr></thead><tbody>`; i += 2;
      while (i < z.length && z[i].includes('|') && z[i].trim()) aus += `<tr>${zellen(z[i++]).map(c => `<td>${zeile(c)}</td>`).join('')}</tr>`;
      aus += '</tbody></table></div>'; continue;
    }
    if (/^\s*>/.test(s)) { const b = []; while (i < z.length && /^\s*>/.test(z[i])) b.push(z[i++].replace(/^\s*>\s?/, '')); aus += `<blockquote>${markdown(b.join('\n'))}</blockquote>`; continue; }
    if (istListe(s)) { const vor = i; aus += liste(/^\s*/.exec(s)[0].length); if (i === vor) i++; continue; }
    const p = []; do p.push(z[i++]); while (i < z.length && z[i].trim() && !istListe(z[i]) && !/^\s*(```|~~~|>|#{1,6}\s)/.test(z[i]) && !(z[i].includes('|') && /^\s*\|?\s*:?-{2,}/.test(z[i + 1] || '')));
    aus += `<p>${p.map(zeile).join('<br>')}</p>`;
  }
  return aus;
}
