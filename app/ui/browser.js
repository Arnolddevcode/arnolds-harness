// Die rechte Leiste mit dem eingebauten Browser. Die Seite selbst zeichnet der Hauptprozess (WebContentsView) genau ueber #bFlaeche;
// hier gibt es nur Tab-Leiste, Adresszeile und die Meldung, wo der Platz ist. Liegt etwas darueber (Einstellungen, Dialog), verschwindet sie.
import { tx } from './sprache.js';
const $ = q => document.querySelector(q), ruf = window.qwen.ruf;
let zoom = () => 1, stand = { tabs: [], aktiv: null }, offen = false, letzter = '';

const verdeckt = () => !$('#einst').hidden || $('#dialog').open || !$('#lupe').hidden || !$('#ablegen').hidden;
function melden() {
  const f = $('#bFlaeche'), r = f.getBoundingClientRect(), z = zoom();
  const w = offen && stand.tabs.length && !verdeckt() ? { x: r.left * z, y: r.top * z, w: r.width * z, h: r.height * z } : null;
  const k = JSON.stringify(w); if (k === letzter) return; letzter = k; ruf('innenPlatz', w);
}
export function auf() {
  if (!offen) { offen = true; document.body.classList.add('mitBrowser'); $('#browser').hidden = $('#trenner').hidden = false; $('#browserKnopf').classList.add('an'); }
  if (!stand.tabs.length) ruf('innenAuf'); requestAnimationFrame(() => requestAnimationFrame(melden));
}
export function zu() { offen = false; document.body.classList.remove('mitBrowser'); $('#browser').hidden = $('#trenner').hidden = true; $('#browserKnopf').classList.remove('an'); melden(); }
export const umschalten = () => offen ? zu() : auf();

function zeichnen() {
  const l = $('#bTabs'); l.textContent = '';
  for (const t of stand.tabs) {
    const b = document.createElement('button'), s = document.createElement('span'), x = document.createElement('i');
    b.role = 'tab'; b.ariaSelected = t.aktiv; b.className = (t.aktiv ? 'an ' : '') + (t.laedt ? 'laedt' : ''); b.title = `${t.titel}\n${t.url}`;
    s.textContent = t.titel || t.url || tx('Neuer Tab'); x.textContent = '×'; x.title = tx('Tab schließen'); x.ariaLabel = tx('Tab schließen');
    x.onclick = e => { e.stopPropagation(); ruf('innen', 'schliessen', { nr: t.nr }); };
    b.onclick = () => ruf('innen', 'zeigen', { nr: t.nr }); b.onauxclick = e => { if (e.button === 1) ruf('innen', 'schliessen', { nr: t.nr }); };
    b.append(s, x); l.append(b);
  }
  const a = stand.tabs.find(t => t.aktiv), adr = $('#bAdresse');
  if (document.activeElement !== adr) adr.value = a?.url && !a.url.startsWith('about:') ? a.url : '';
  $('#bZurueck').disabled = !stand.zurueck; $('#bVor').disabled = !stand.vor; $('#bExtern').disabled = !a;
  $('#bLeer').hidden = !!stand.tabs.length;
  melden();
}
export function bereit(o) {
  zoom = o.zoom;
  window.qwen.bei('innen', d => { stand = { ...stand, ...d }; if (d.oeffnen) auf(); zeichnen(); });
  $('#browserKnopf').onclick = umschalten; $('#bZu').onclick = zu; $('#bNeu').onclick = () => ruf('innen', 'neu');
  $('#bZurueck').onclick = () => ruf('innen', 'zurueck'); $('#bVor').onclick = () => ruf('innen', 'vor'); $('#bNeuLaden').onclick = () => ruf('innen', 'neuladen'); $('#bExtern').onclick = () => ruf('innen', 'extern');
  $('#bLeiste').onsubmit = e => { e.preventDefault(); const u = $('#bAdresse').value.trim(); if (u) { ruf('innen', 'gehe', { url: u }); $('#bAdresse').blur(); } };
  $('#bAdresse').onfocus = () => $('#bAdresse').select();
  // Breite mit der Trennlinie (Maus oder Pfeiltasten), gemerkt fuer den naechsten Start
  const breite = p => { p = Math.max(25, Math.min(70, p)); document.body.style.setProperty('--bb', p + '%'); localStorage.browserBreite = p; melden(); };
  if (localStorage.browserBreite) document.body.style.setProperty('--bb', localStorage.browserBreite + '%');
  const t = $('#trenner');
  t.onpointerdown = e => { t.setPointerCapture(e.pointerId); t.classList.add('zieht'); t.onpointermove = m => breite(100 * (innerWidth - m.clientX) / innerWidth); };
  t.onpointerup = () => { t.onpointermove = null; t.classList.remove('zieht'); };
  t.onkeydown = e => { const jetzt = Number(localStorage.browserBreite || 46); if (e.key === 'ArrowLeft') breite(jetzt + 2); if (e.key === 'ArrowRight') breite(jetzt - 2); };
  new ResizeObserver(melden).observe($('#bFlaeche')); addEventListener('resize', melden);
  // Liegt etwas ueber dem Browser, muss die Seite weg: sie wuerde sonst darueber gezeichnet
  const mo = new MutationObserver(melden); for (const s of ['#einst', '#lupe', '#ablegen']) mo.observe($(s), { attributes: true, attributeFilter: ['hidden'] }); mo.observe($('#dialog'), { attributes: true, attributeFilter: ['open'] });
}
