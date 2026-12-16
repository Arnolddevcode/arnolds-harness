// Postfach: nur lesen. Der Ordner wird schreibgeschuetzt geoeffnet, nichts wird als gelesen markiert. Senden kann die App nicht.
import { tx } from './sprache.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { einst, einstSpeichern, neueId } from './konfig.mjs';
import * as tresor from './tresor.mjs';
const brauche = createRequire(import.meta.url);
const ANBIETER = { 'gmail.com': 'imap.gmail.com', 'googlemail.com': 'imap.gmail.com', 'gmx.de': 'imap.gmx.net', 'gmx.net': 'imap.gmx.net', 'gmx.at': 'imap.gmx.net', 'gmx.ch': 'imap.gmx.net', 'web.de': 'imap.web.de', 't-online.de': 'secureimap.t-online.de', 'icloud.com': 'imap.mail.me.com', 'me.com': 'imap.mail.me.com', 'yahoo.com': 'imap.mail.yahoo.com', 'yahoo.de': 'imap.mail.yahoo.com', 'freenet.de': 'mx.freenet.de', 'posteo.de': 'posteo.de', 'mailbox.org': 'imap.mailbox.org' };
export const serverVon = a => ANBIETER[String(a).split('@')[1]?.toLowerCase()] || '';

async function mit(k, tun) {
  const { ImapFlow } = brauche('imapflow'), pass = k.passwort || tresor.lesen('mail:' + k.id); if (!pass) throw new Error(tx('Es fehlt das Passwort.'));
  const [host, port] = k.server.split(':'), lokal = process.env.QWEN_MAIL_TEST === k.server;
  const c = new ImapFlow({ host, port: Number(port) || 993, secure: !lokal, ...(lokal ? { doSTARTTLS: false } : {}), auth: { user: k.adresse, pass }, logger: false, socketTimeout: 40000, greetingTimeout: 12000, connectionTimeout: 12000 }); c.on('error', () => {});
  try { await c.connect(); }
  catch (e) {
    c.close(); throw new Error(e.authenticationFailed ? tx('Adresse oder App-Passwort stimmt nicht, oder IMAP ist bei deinem Anbieter noch aus.') : /ENOTFOUND|ECONN|ETIMEDOUT|timeout/i.test(`${e.code || ''}${e.message}`) ? tx`Der Mailserver ${host} antwortet nicht.` : e.message);
  }
  try { return await tun(c); } finally { c.logout().catch(() => c.close()); }
}
export async function verbinden({ adresse, passwort, server }) {
  adresse = String(adresse || '').trim(); if (!/^[^\s@]+@[^\s@]+$/.test(adresse)) throw new Error(tx('Das ist keine E-Mail-Adresse.'));
  if (!server && /@(outlook|hotmail|live|msn)\./i.test(adresse)) throw new Error(tx('Outlook.com und Hotmail erlauben den Zugriff mit App-Passwort nicht mehr. Speichere die Mail dort als Datei (.eml) und häng sie an.'));
  const k = { id: neueId(), adresse, server: String(server || serverVon(adresse)).trim() };
  if (!k.server) throw new Error(tx('Diesen Anbieter kenne ich nicht. Trag den IMAP-Server ein, er steht in der Hilfe deines Anbieters.'));
  if (einst.mail.some(x => x.adresse === adresse)) throw new Error(tx('Dieses Postfach ist schon verbunden.'));
  const pass = k.server === 'imap.gmail.com' ? String(passwort || '').replace(/\s+/g, '') : String(passwort || '');      // Google zeigt es mit Leerzeichen an
  await mit({ ...k, passwort: pass }, c => c.mailboxOpen('INBOX', { readOnly: true }));
  tresor.ablegen('mail:' + k.id, pass); einst.mail.push(k); einstSpeichern(); return k;
}
export function entfernen(id) { einst.mail = einst.mail.filter(x => x.id !== id); tresor.ablegen('mail:' + id, null); einstSpeichern(); }
const konto = id => { const k = einst.mail.find(x => x.id === id) || einst.mail[0]; if (!k) throw new Error(tx('Es ist kein Postfach verbunden.')); return k; };
const anhaenge = s => (s?.disposition === 'attachment' ? 1 : 0) + (s?.childNodes || []).reduce((n, x) => n + anhaenge(x), 0);
export const suchen = (id, q) => mit(konto(id), async c => {
  const b = await c.mailboxOpen('INBOX', { readOnly: true }), l = []; if (!b.exists) return l;
  q = String(q || '').trim(); let wahl = `${Math.max(1, b.exists - 39)}:*`, o = {};
  if (q) { const u = await c.search({ or: [{ from: q }, { subject: q }, { body: q }] }, { uid: true }); if (!u?.length) return l; wahl = u.slice(-40); o = { uid: true }; }
  for await (const m of c.fetch(wahl, { uid: true, envelope: true, flags: true, bodyStructure: true }, o)) { const f = m.envelope.from?.[0]; l.push({ uid: m.uid, von: f?.name || f?.address || '', betreff: m.envelope.subject || tx('(ohne Betreff)'), zeit: +new Date(m.envelope.date || 0), neu: !m.flags.has('\\Seen'), anhaenge: anhaenge(m.bodyStructure) }); }
  return l.sort((a, b) => b.zeit - a.zeit);
});
// Legt die Mail als .eml ab; gelesen wird sie wie jede andere angehaengte Datei
export const holen = (id, uid, ziel) => mit(konto(id), async c => {
  await c.mailboxOpen('INBOX', { readOnly: true });
  const m = await c.fetchOne(String(Number(uid)), { source: { maxLength: 40e6 }, envelope: true }, { uid: true }); if (!m) throw new Error(tx('Die Mail gibt es nicht mehr.'));
  const n = (m.envelope.subject || 'Mail').replace(/[^\p{L}\p{N} _-]/gu, '').trim().slice(0, 50) || 'Mail', p = path.join(ziel, `${n} ${neueId().slice(-5)}.eml`);
  fs.mkdirSync(ziel, { recursive: true }); fs.writeFileSync(p, m.source); return { pfad: p, name: m.envelope.subject || 'Mail' };
});
