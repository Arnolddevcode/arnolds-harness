// Verbindung zur Edge-Erweiterung und die kleine lokale Schnittstelle der App (nur 127.0.0.1)
import { tx, englisch } from './sprache.mjs';
import http from 'node:http';
import crypto from 'node:crypto';
import { WebSocketServer } from 'ws';
import { APP_PORT, TOKEN } from './konfig.mjs';

// Feste Kennung der Erweiterung (ergibt sich aus "key" in ..\browser-erweiterung\manifest.json).
// Webseiten koennen diese Herkunft nicht vortaeuschen, darum ist sie die Zugangskontrolle.
export const ERWEITERUNG = 'chrome-extension://loklfipjdpmfkkgjccaeaigodjfnpppf';
let ws = null, nr = 0; const offen = new Map();
export const browser = {
  get verbunden() { return !!ws; },
  geaendert: () => {},
  rufen(art, daten = {}, ms = 15000) {
    if (!ws) return Promise.reject(new Error(tx('Die Browser-Erweiterung ist nicht verbunden. Der Nutzer muss Edge oeffnen und die Erweiterung "Arnolds Harness" einschalten. Fuer reines Lesen geht WebFetch.')));
    return new Promise((res, rej) => {
      const id = ++nr, uhr = setTimeout(() => { offen.delete(id); rej(new Error(tx('Der Browser antwortet nicht.'))); }, ms);
      offen.set(id, { res, rej, uhr }); ws.send(JSON.stringify({ ...daten, id, art }));
    });
  }
};
// Die Erweiterung antwortet auf Deutsch. Fuer ein englisches Gespraech uebersetzen wir hier Elementarten und Fehler
const ART = { 'Passwortfeld (nur der Nutzer)': 'Password field (user only)', Knopf: 'Button', 'Kästchen an': 'Checkbox on', 'Kästchen aus': 'Checkbox off', 'Auswahl an': 'Radio on', 'Auswahl aus': 'Radio off', Feld: 'Field', Liste: 'List' };
const elemente = x => x.replace(/^(\[\d+\] )(Passwortfeld \(nur der Nutzer\)|Knopf|Kästchen an|Kästchen aus|Auswahl an|Auswahl aus|Feld|Liste)(?=$| |:)/gm, (_, n, a) => n + ART[a]);
const MELDUNG = [[/^Kein Tab offen\. Zuerst BrowserOpen\./, 'No tab open. Use BrowserOpen first.'], [/^Auf Tab (\d+) gibt es keinen Zugriff\..*/, 'No access to tab $1. The user can share it with the Arnolds Harness icon in Edge.'], [/^Tab (\d+) gibt es nicht mehr\./, 'Tab $1 no longer exists.'],
  [/^Der Tab wurde geschlossen\./, 'The tab was closed.'], [/^Diese Seite laesst sich nicht lesen \((.*)\)\./, 'This page cannot be read ($1).'], [/^Kein Zugriff auf die Seite: /, 'No access to the page: '], [/^Element (\d+) ist unbekannt\. Zuerst BrowserRead\./, 'Element $1 is unknown. Use BrowserRead first.'],
  [/^Passwoerter, Karten- und Kontodaten.*/, 'Only the user enters passwords, card and account details. Ask them to do it.'], [/^Diesen Eintrag gibt es nicht: /, 'This entry does not exist: '], [/^Nur http- und https-Adressen\./, 'Only http and https addresses.'], [/^Nur eigene Tabs darf ich schliessen\./, 'I may only close my own tabs.']];
const uebersetzt = x => englisch() ? MELDUNG.reduce((a, [m, e]) => a.replace(m, e), x) : x;
const koerper = (req, max = 5e6) => new Promise((res, rej) => {
  let b = ''; req.setEncoding('utf8');
  req.on('data', d => { b += d; if (b.length > max) { rej(new Error(tx('zu gross'))); req.destroy(); } });
  req.on('end', () => { try { res(JSON.parse(b || '{}')); } catch (e) { rej(e); } });
});

// rufe: { whatsapp(daten), richter(prompt) }
export function schnittstelle(rufe) {
  const srv = http.createServer(async (req, res) => {
    const json = (c, o) => { res.writeHead(c, { 'content-type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(o)); };
    try {
      // Anfragen von Webseiten tragen eine Herkunft; fremde Host-Namen deuten auf DNS-Tricks hin
      if (req.headers.origin || ![`127.0.0.1:${APP_PORT}`, `localhost:${APP_PORT}`].includes(req.headers.host)) return json(403, { fehler: tx('nicht erlaubt') });
      if (req.method !== 'POST') return json(404, {});
      if (req.url === '/v1/chat/completions') {
        const d = await koerper(req);
        return json(200, { choices: [{ message: { content: await rufe.richter(String(d.messages?.at(-1)?.content || '')) } }] });
      }
      const tok = Buffer.from(String(req.headers['x-token'] || '')), soll = Buffer.from(TOKEN);
      if (tok.length !== soll.length || !crypto.timingSafeEqual(tok, soll)) return json(403, { fehler: tx('Token fehlt') });
      if (req.url === '/whatsapp') return json(200, await rufe.whatsapp(await koerper(req)));
      json(404, {});
    } catch (e) { if (!res.headersSent) json(500, { fehler: e.message }); }
  });
  const wss = new WebSocketServer({ noServer: true, maxPayload: 30e6 });
  srv.on('upgrade', (req, sock, kopf) => {
    if (req.headers.origin !== ERWEITERUNG || req.url !== '/erweiterung') return sock.destroy();
    wss.handleUpgrade(req, sock, kopf, s => {
      const alt = ws; ws = s; alt?.close(); browser.geaendert();
      const puls = setInterval(() => { if (s.readyState === 1) s.send('{"art":"puls"}'); }, 20000);   // haelt die Erweiterung wach
      s.on('message', m => {
        let d; try { d = JSON.parse(m); } catch { return; }
        const o = offen.get(d.id); if (!o) return;
        offen.delete(d.id); clearTimeout(o.uhr); d.fehler ? o.rej(new Error(uebersetzt(d.fehler))) : o.res(d.daten?.text && englisch() ? { ...d.daten, text: elemente(d.daten.text) } : d.daten);
      });
      s.on('error', () => {});
      s.on('close', () => {
        clearInterval(puls); if (ws !== s) return;
        ws = null; for (const o of offen.values()) { clearTimeout(o.uhr); o.rej(new Error(tx('Die Verbindung zum Browser ist weg.'))); }
        offen.clear(); browser.geaendert();
      });
    });
  });
  return new Promise((res, rej) => { srv.once('error', rej); srv.listen(APP_PORT, '127.0.0.1', () => res(srv)); });
}
