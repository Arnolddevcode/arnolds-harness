// Laeuft IN der Webseite: Text und bedienbare Elemente lesen, klicken, tippen, scrollen.
// Gemeinsam fuer die Erweiterung (Edge, Chrome, Firefox) und den eingebauten Browser der App. Nur Funktionen, keine Seiteneffekte.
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
