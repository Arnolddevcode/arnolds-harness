// Welche Modelle es gibt: Strata (lokal, Standard) und beliebig viele weitere Server, lokal oder in der Cloud.
// Schluessel liegen verschluesselt im Tresor ("anbieter:<id>"), die Oberflaeche sieht nur, ob einer da ist.
import { tx } from './sprache.mjs';
import { einst, einstSpeichern, neueId } from './konfig.mjs';
import * as tresor from './tresor.mjs';
import * as F from './fremd.mjs';
import { modellName, ort } from './strata.mjs';

// Vorlagen: Adresse und Art sind vorausgefuellt. cloud = Gespraeche verlassen den PC. denken = Server versteht reasoning_effort.
export const VORLAGEN = [
  { vorlage: 'ollama', name: 'Ollama', art: 'chat', url: 'http://127.0.0.1:11434/v1', cloud: false, denken: false, schluessel: false },
  { vorlage: 'lmstudio', name: 'LM Studio', art: 'chat', url: 'http://127.0.0.1:1234/v1', cloud: false, denken: false, schluessel: false },
  { vorlage: 'llamacpp', name: 'llama.cpp', art: 'chat', url: 'http://127.0.0.1:8081/v1', cloud: false, denken: false, schluessel: false },
  { vorlage: 'openai', name: 'OpenAI', art: 'chat', url: 'https://api.openai.com/v1', cloud: true, denken: true, schluessel: true, seite: 'https://platform.openai.com/api-keys' },
  { vorlage: 'anthropic', name: 'Anthropic', art: 'anthropic', url: 'https://api.anthropic.com', cloud: true, denken: true, schluessel: true, seite: 'https://console.anthropic.com/settings/keys' },
  { vorlage: 'openrouter', name: 'OpenRouter', art: 'chat', url: 'https://openrouter.ai/api/v1', cloud: true, denken: true, schluessel: true, seite: 'https://openrouter.ai/keys' },
  { vorlage: 'eigen', name: tx('Eigener Server'), art: 'chat', url: 'http://127.0.0.1:8000/v1', cloud: false, denken: false, schluessel: false }
];
export const STRATA = 'strata';
const liste = () => (einst.anbieter ||= []);
const lokal = url => { try { return ['127.0.0.1', 'localhost', '[::1]', '::1'].includes(new URL(url).hostname); } catch { return false; } };

// Was die Oberflaeche sieht (ohne Schluessel)
export const alle = () => liste().map(a => ({ ...a, hat: tresor.hat('anbieter:' + a.id), cloud: !lokal(a.url) }));
export const finde = id => liste().find(a => a.id === id) || null;
export const standard = () => finde(einst.standardModell) ? einst.standardModell : STRATA;
export const gueltig = id => id === STRATA || !!finde(id);

function pruefen(w) {
  const art = w.art === 'anthropic' ? 'anthropic' : 'chat', url = String(w.url || '').trim(), modell = String(w.modell || '').trim();
  if (!/^https?:\/\//i.test(url) || !URL.canParse(url)) throw new Error(tx('Die Adresse muss mit http:// oder https:// beginnen.'));
  if (!modell) throw new Error(tx('Gib den Namen des Modells an, zum Beispiel über „Modelle abrufen“.'));
  const kontext = Math.round(Number(w.kontext) || 0);
  if (kontext < 8000 || kontext > 2000000) throw new Error(tx('Der Kontext muss zwischen 8.000 und 2.000.000 Tokens liegen.'));
  const ausgabe = Math.round(Number(w.ausgabe) || 0);
  if (ausgabe && (ausgabe < 1000 || ausgabe > kontext)) throw new Error(tx('Die längste Antwort muss zwischen 1.000 Tokens und dem Kontext liegen.'));
  return { art, url: url.replace(/\/+$/, ''), modell, kontext, ausgabe, name: String(w.name || modell).trim().slice(0, 60) || modell, bilder: w.bilder !== false, denken: !!w.denken };
}
// w: { id?, name, art, url, modell, kontext, ausgabe, bilder, denken, schluessel? }  schluessel: undefined = unveraendert, '' = loeschen
export function speichern(w) {
  const neu = pruefen(w), alt = w.id && finde(w.id), a = alt || { id: neueId() };
  Object.assign(a, neu); if (!alt) liste().push(a);
  if (typeof w.schluessel === 'string') tresor.ablegen('anbieter:' + a.id, w.schluessel.trim() || null);
  einstSpeichern(); return a.id;
}
export function entfernen(id) {
  einst.anbieter = liste().filter(a => a.id !== id); tresor.ablegen('anbieter:' + id, null);
  if (einst.standardModell === id) einst.standardModell = STRATA;
  einstSpeichern();
}
// Ziel fuer fremd.mjs. denken = Stufe des Gespraechs (aus, low ... max)
const AUFWAND = { aus: 'off', low: 'low', medium: 'medium', high: 'high', xhigh: 'high', max: 'high' };
export function ziel(id, denken = 'high') {
  const a = finde(id); if (!a) return null;
  return { wire: a.art, base: a.art === 'anthropic' ? a.url.replace(/\/v1$/, '') : a.url, model: a.modell, key: tresor.lesen('anbieter:' + a.id) || '', effort: a.denken || a.art === 'anthropic' ? AUFWAND[denken] || 'high' : 'default',
    maxOutput: a.ausgabe || 0, images: a.bilder !== false, strata: false, retries: 4, kontext: a.kontext, cloud: !lokal(a.url), name: a.name };
}
// Fuer "Modelle abrufen": mit gespeichertem oder gerade eingegebenem Schluessel
export async function abrufen(w) {
  const art = w.art === 'anthropic' ? 'anthropic' : 'chat', url = String(w.url || '').trim().replace(/\/+$/, '');
  if (!/^https?:\/\//i.test(url) || !URL.canParse(url)) throw new Error(tx('Die Adresse muss mit http:// oder https:// beginnen.'));
  const key = typeof w.schluessel === 'string' && w.schluessel ? w.schluessel.trim() : (w.id && tresor.lesen('anbieter:' + w.id)) || '';
  try { return await F.modelle({ wire: art, base: art === 'anthropic' ? url.replace(/\/v1$/, '') : url, key }); }
  catch (e) {
    if (e.status === 401 || e.status === 403) throw new Error(tx('Der Server lehnt den Schlüssel ab.'));
    if (e.status) throw new Error(tx`Der Server meldet ${e.status}.`);
    throw new Error(lokal(url) ? tx('Unter dieser Adresse antwortet kein Server. Läuft das Programm?') : tx('Der Server ist nicht erreichbar.'));
  }
}
// Fuer den Systemprompt: welches Modell antwortet
export function beschreibung(id) {
  const a = id && id !== STRATA && finde(id);
  if (!a) { const m = modellName(ort()?.modell); return tx`${m.name} (Grundmodell ${m.echt}), laeuft lokal auf diesem PC (Strata).`; }
  return lokal(a.url) ? tx`${a.modell}, laeuft lokal ueber ${a.name}.` : tx`${a.modell} bei ${a.name} (Cloud). Was im Gespraech steht, geht an diesen Anbieter.`;
}
