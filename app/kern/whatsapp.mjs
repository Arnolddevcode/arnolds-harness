// Sendet ueber die vorhandene WhatsApp-Bruecke (..\whatsapp\bot.mjs). Eingehende Nachrichten schickt die Bruecke an die App.
import { tx } from './sprache.mjs';
import { WA } from './konfig.mjs';
export const whatsapp = {
  fern: false, verbunden: false,
  async stand() {
    try { const r = await (await fetch(WA + '/status', { signal: AbortSignal.timeout(1500) })).json(); this.fern = !!r.fern; this.verbunden = !!r.verbunden; }
    catch { this.fern = this.verbunden = false; }
    return { verbunden: this.verbunden, fern: this.fern };
  },
  async senden(text, bilder = []) {
    if (!this.verbunden) return false;
    const r = await fetch(WA + '/senden', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text, bilder }), signal: AbortSignal.timeout(60000) });
    return r.ok;
  }
};
