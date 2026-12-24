// Der Takt: ein laufender Schrieb vom Tempo des Modells. Hoehe = Tokens je Sekunde, Blau = liest, Bernstein = schreibt.
import { tx, LOKAL } from './sprache.js';
const SCHRITT = 125, BREIT = 4, LUECKE = 2;                  // ein Strich je 125 ms
export class Takt {
  constructor(c, text) {
    this.c = c; this.text = text; this.x = c.getContext('2d'); this.werte = []; this.z = 0; this.s = 'ruhe'; this.liest = false; this.glatt = 0;
    this.farben(); new ResizeObserver(() => this.malen()).observe(c);
    setInterval(() => this.schlag(), SCHRITT);
  }
  farben() { const s = getComputedStyle(document.documentElement); this.f = { schreibt: s.getPropertyValue('--schreibt'), liest: s.getPropertyValue('--liest'), ruhe: s.getPropertyValue('--linie') }; this.malen(); }
  leer() { this.werte = []; this.z = 0; this.glatt = 0; this.liest = false; this.text.textContent = ''; this.malen(); }
  stand(s) { this.s = s; const t = { wartet: tx('wartet auf ein anderes Gespräch'), fragt: tx('wartet auf dich'), prueft: tx('prüft die Aktion'), fasst: tx('fasst das Gespräch zusammen') }[s]; if (t) { this.liest = false; this.text.textContent = t; } else if (s === 'ruhe') { this.liest = false; if (!/tok/.test(this.text.textContent)) this.text.textContent = ''; } else if (!this.liest && !/tok/.test(this.text.textContent)) this.text.textContent = 'arbeitet'; }
  lesen(n) { this.liest = true; this.text.textContent = n > 50 ? tx`liest ${Math.round(n).toLocaleString(LOKAL)} Tokens` : tx('liest'); }
  zeichen(n) { this.liest = false; this.z += n; }
  genau(tps) { this.liest = false; this.text.textContent = `${Math.round(tps)} tok/s`; this.glatt = 0; }
  schlag() {
    let tps = this.z / 3.4 / (SCHRITT / 1000); this.z = 0; if (tps > 900) tps = this.glatt;      // ein ganzer Block auf einmal (Werkzeugaufruf) sagt nichts ueber das Tempo
    this.glatt = this.glatt ? this.glatt * 0.8 + tps * 0.2 : tps;
    if (this.s === 'ruhe' && !tps && !this.werte.some(w => w.h)) return;
    if (tps && this.glatt > 1) this.text.textContent = `${Math.round(this.glatt)} tok/s`;
    const h = this.liest ? 0.22 + 0.16 * Math.sin(performance.now() / 160) : Math.min(1, tps / 130);
    this.werte.push({ h: Math.max(0, h), l: this.liest }); if (this.werte.length > 400) this.werte.shift(); this.malen();
  }
  malen() {
    const c = this.c, d = devicePixelRatio, w = c.clientWidth, h = c.clientHeight; if (!w) return;
    if (c.width !== Math.round(w * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d); }
    const x = this.x; x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, w, h);
    x.fillStyle = this.f.ruhe; x.fillRect(0, h - 2, w, 1);
    const n = Math.floor(w / (BREIT + LUECKE));
    for (let i = 0; i < n; i++) {
      const v = this.werte[this.werte.length - 1 - i]; if (!v || !v.h) continue;
      const y = Math.max(2, v.h * (h - 5)); x.globalAlpha = 0.25 + 0.75 * (1 - i / n); x.fillStyle = v.l ? this.f.liest : this.f.schreibt; x.fillRect(w - (i + 1) * (BREIT + LUECKE), h - 2 - y, BREIT, y);
    }
    x.globalAlpha = 1;
  }
}
