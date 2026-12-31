// Entscheidet vor jeder Aktion: erlauben, fragen oder ablehnen.
// Die Regeln fuers Loeschen und fuer Onlydel/LAuto kommen unveraendert aus ..\claude_lokal_hook.py.
import { tx } from './sprache.mjs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { python } from './strata.mjs';
import { SYSTEM, TMP, APP_PORT, einst, imOrdner } from './konfig.mjs';
import * as mcp from './mcp.mjs';
import { STEUERT } from './computer.mjs';

// Das Python der Engine ist immer dabei, sobald ein Modell eingerichtet ist
export const MODI = ['fragen', 'mittel', 'lauto', 'onlydel'];

const FREI = new Set(['System', 'Skill', 'SkillSearch', 'McpSearch', 'Notizen', 'ToolSearch', 'Read', 'Glob', 'Grep', 'TodoWrite', 'AskUser', 'WebSearch', 'Process', 'ImageCrop', 'ImageCompare', 'ImageMeasure', 'ImageDepth', 'Screenshot', 'VideoRecord', 'VideoView', 'VideoMeasure', 'VideoCompare', 'VideoRechnen', 'MaterialSuchen', 'ImageTrace',
  'BrowserTabs', 'BrowserRead', 'BrowserScroll', 'BrowserScreenshot', 'BrowserClose']);
const GEHEIM = /(\\|\/)(\.ssh|\.aws|\.gnupg|anmeldung)(\\|\/)|(\\|\/)(\.env(\.[^\\/]*)?|creds\.json|token\.txt|tresor\.json|id_(rsa|ed25519)[^\\/]*|login data|cookies|\.credentials\.json)$/i;
const KAUF = /(kauf|bestell|bezahl|zahlung|\bpay\b|\bbuy\b|checkout|purchase|\border\b|abonn|subscribe|überweis|ueberweis|transfer|löschen|loeschen|\bdelete\b|\bremove\b|entfernen|senden|\bsend\b|absenden|veröffentlich|posten|\bpost\b|publish|teilen|\bshare\b|konto schließen)/i;
// Befehle, die nur lesen. Umleitungen, Unterausdruecke und Bloecke schliessen die Liste aus.
const LESEND = /^\s*(ls|dir|gci|pwd|gl|cd|sl|echo|cat|type|gc|head|tail|where|where\.exe|findstr|tree|hostname|Get-(ChildItem|Content|Item|ItemProperty|Location|Date|Process|Command|Help|FileHash)|Test-Path|Resolve-Path|Select-String|Select-Object|select|Sort-Object|sort|Measure-Object|measure|Format-(Table|List)|ft|fl|Out-String|git\s+(status|diff|log|show|branch|rev-parse|remote\s+-v)|(python|py)\s+(-V|--version)|node\s+(-v|--version)|npm\s+(ls|-v))(\s|$)/i;

export function nurLesend(cmd) {
  if (/[>`&{}]|\$\(|\(/.test(cmd) || /\.ssh|\.aws|\.env\b|creds\.json|token\.txt|id_(rsa|ed25519)|login data|cookies|credentials/i.test(cmd)) return false;
  if (/\bgit\s+branch\s+\S/.test(cmd)) return false;
  return cmd.split(/;|\||\r?\n/).filter(t => t.trim()).every(t => LESEND.test(t));
}

function hook(chat, name, input, modus) {
  return new Promise(res => {
    const p = spawn(python() || 'python', ['-I', path.join(SYSTEM, 'claude_lokal_hook.py')], { windowsHide: true,
      // QWEN_PORT zeigt auf die App: sie haengt die LAuto-Bewertung ans laufende Gespraech an, statt dessen Cache zu verdraengen.
      // CLAUDE_LOKAL_PROMPT_DATEI schaltet die eigene WhatsApp-Frage des Hooks ab, die uebernimmt hier die App.
      env: { ...process.env, QWEN_PORT: String(APP_PORT), CLAUDE_LOKAL_PROMPT_DATEI: path.join(TMP, 'app'), PYTHONIOENCODING: 'utf-8' } });
    let out = ''; const t = setTimeout(() => p.kill(), 75000);
    p.stdout.on('data', d => out += d);
    p.on('error', () => res({ e: 'ask', grund: tx('Die Freigabe-Prüfung ließ sich nicht starten.') }));
    p.on('close', code => {
      clearTimeout(t);
      if (!out.trim()) return res(code === 0 ? null : { e: 'ask', grund: tx('Die Freigabe-Prüfung ist fehlgeschlagen.') });
      try { const h = JSON.parse(out).hookSpecificOutput; res({ e: h.permissionDecision, grund: /Mehrere Dinge/.test(h.permissionDecisionReason) ? tx('Der Befehl löscht mehrere Dinge auf einmal.') : /bewertet/.test(h.permissionDecisionReason) ? tx('LAuto ist sich unsicher und fragt dich lieber.') : h.permissionDecisionReason }); }
      catch { res({ e: 'ask', grund: tx('Die Freigabe-Prüfung war unlesbar.') }); }
    });
    p.stdin.on('error', () => {});
    p.stdin.end(JSON.stringify({ tool_name: name, tool_input: input, permission_mode: modus, cwd: chat.ordner }));
  });
}
const host = u => { try { return new URL(u).hostname; } catch { return ''; } };
const lokal = h => ['localhost', '127.0.0.1', '[::1]'].includes(h);

// Eigene Regeln aus den Einstellungen: { art: 'erlauben' | 'verbieten', ziel: 'befehl' | 'seite', muster }. * steht fuer beliebigen Text
const passt = (muster, text) => new RegExp('^' + muster.trim().split('*').map(x => x.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('[\\s\\S]*') + '$', 'i').test(text.trim());
export function regel(name, input) {
  const cmd = name === 'PowerShell' ? String(input.command || '') : null, h = ['WebFetch', 'BrowserOpen'].includes(name) ? host(input.url) : null; if (!cmd && !h) return null;
  const teile = cmd ? [cmd, ...cmd.split(/;|\||&|\r?\n/)] : null, treffer = art => (einst.regeln || []).find(r => r.art === art && (r.ziel === 'befehl' ? cmd && teile.some(t => passt(r.muster, t)) : h && (passt(r.muster, h) || h.endsWith('.' + r.muster.trim().toLowerCase()))));
  if (treffer('verbieten')) return 'verbieten';
  // Erlaubt ist nur der einzelne Befehl, nicht was jemand mit ; oder | dahinterhaengt
  return treffer('erlauben') && !(cmd && /[;|&`\n]|\$\(/.test(cmd)) ? 'erlauben' : null;
}

// Ergebnis: { e: 'allow' | 'ask' | 'deny', grund, merken }   merken = Schluessel fuer "in diesem Chat immer erlauben"
export async function pruefen(chat, name, input, info = {}) {
  if (name === 'Entladen') return pruefen(chat, 'PowerShell', { command: String(input.befehl || '') }, info);   // gleiche Regeln wie jeder Befehl
  if (name === 'FilmRender') return pruefen(chat, 'PowerShell', { command: `blender.exe -b -P echtfilm.py -- ${String(input.skript || 'film.py').replace(/[;|&`\r\n]/g, ' ')}` }, info);      // fuehrt ein Python-Skript des Modells aus
  const ask = (grund, merken) => merken && chat.erlaubt?.includes(merken) ? { e: 'allow' } : { e: 'ask', grund, merken };
  const modus = chat.modus;
  const datei = input.file_path && path.resolve(chat.ordner, input.file_path);
  if (datei && GEHEIM.test(datei)) return ask(tx('Diese Datei kann Zugangsdaten enthalten.'));
  if (name === 'Grep' && input.path && GEHEIM.test(path.resolve(chat.ordner, input.path) + '\\')) return ask(tx('Dieser Ordner kann Zugangsdaten enthalten.'));
  if (FREI.has(name)) return { e: 'allow' };
  const r = regel(name, input); if (r === 'verbieten') return { e: 'deny', grund: tx('Das verbietet eine Regel des Nutzers (Einstellungen, Freigaben). Nicht auf anderem Weg versuchen.') };

  // Fremde Anleitungen und Programme dauerhaft einrichten: fragt in JEDER Stufe, der Nutzer sieht vorher, was es ist
  if (name === 'SkillInstall') return ask(tx`Skill „${info.vorbereitet?.name}“ installieren.`);
  if (name === 'McpAdd') return ask(input.url ? tx`Plugin „${input.name}“ verbinden: ${host(input.url)} bekommt, was das Modell dorthin schickt.` : tx`Plugin „${input.name}“ einrichten: startet ein fremdes Programm auf deinem PC.`);
  if (name === 'MaterialLaden') return ask(tx`Freies Material (CC0) von polyhaven.com laden: ${String(input.namen || '').slice(0, 200)}. Je Foto-Himmel rund 25 MB, je Oberflaeche rund 10 MB.`);
  if (name === 'SkillCreate') return modus === 'onlydel' ? { e: 'allow' } : ask(tx('Einen eigenen Skill anlegen, der ab jetzt in jedem Gespräch bereitsteht.'));
  if (mcp.ist(name)) {
    const i = mcp.info(name), wort = i.tool.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ');
    if (i.zerstoert || (!i.liest && KAUF.test(wort))) return ask(tx`${i.server} soll etwas tun, das sich vielleicht nicht zurücknehmen lässt: ${wort}.`);
    if (modus === 'onlydel' || (i.liest && modus !== 'fragen')) return { e: 'allow' };
    if (modus === 'lauto') return chat.erlaubt?.includes('mcp:' + name) ? { e: 'allow' } : (await hook(chat, `mcp__${i.server}__${i.tool}`, input, 'auto')) || ask(`${i.server}: ${wort}`, 'mcp:' + name);
    return ask(`${i.server}: ${wort}`, 'mcp:' + name);
  }

  if (name === 'Computer' || name === 'PcAuftrag') {
    // Schauen ist frei. Steuern: in Onlydel frei (Wunsch des Nutzers), sonst einmal fragen und fuer dieses Gespraech merken
    if (name === 'Computer' && !STEUERT.has(input.aktion)) return { e: 'allow' };
    if (modus === 'onlydel') return { e: 'allow' };
    return ask(tx('Maus und Tastatur übernehmen. Das Modell kann dann alles bedienen, was du auch bedienen kannst. Mit Esc beendest du es jederzeit.'), 'computer');
  }
  if (name === 'BrowserClick' || name === 'BrowserType') {
    // Kaufen, Senden, Loeschen usw. fragt in JEDER Stufe nach: das passiert in deinen angemeldeten Konten
    // Ausnahme bei Onlydel: Seiten von diesem PC (localhost). Dort testet das Modell die Formulare, die es selbst gebaut hat; angemeldete Konten gibt es nicht
    if (!(modus === 'onlydel' && lokal(info.host)) && (info.kritisch || KAUF.test(info.beschriftung || ''))) return ask(tx`Das kann etwas auslösen, das sich nicht zurücknehmen lässt: „${(info.beschriftung || tx('Formular absenden')).slice(0, 80)}“ auf ${info.host}.`);
    if (modus === 'onlydel') return { e: 'allow' };
    if (modus === 'lauto') return hook(chat, name, { ...input, seite: info.host, element: info.beschriftung }, 'auto');
    return ask(tx`Auf ${info.host || tx('der Seite')} klicken und tippen.`, info.host && modus === 'mittel' ? 'klick:' + info.host : null);
  }
  if (modus === 'onlydel') return (await hook(chat, name, input, 'bypassPermissions')) || { e: 'allow' };
  if (modus === 'lauto') {
    if (datei && imOrdner(datei, chat.ordner)) return { e: 'allow' };
    if (name === 'PowerShell' && nurLesend(input.command || '')) return { e: 'allow' };
    if (r === 'erlauben' && name !== 'PowerShell') return { e: 'allow' };
    if (name === 'ReferenceImages' || name === 'MeasureShape') return { e: 'allow' };
    if ((name === 'WebFetch' || name === 'BrowserOpen') && (lokal(host(input.url)) || chat.erlaubt?.includes('web:' + host(input.url)))) return { e: 'allow' };
    return (await hook(chat, name, input, 'auto')) || { e: 'ask', grund: tx('Keine Entscheidung der Prüfung.') };
  }
  // Stufen "fragen" und "mittel"
  if (r === 'erlauben' && name !== 'PowerShell') return { e: 'allow' };
  const mittel = modus === 'mittel';
  if (name === 'Write' || name === 'Edit') {
    if (mittel && imOrdner(datei, chat.ordner)) return { e: 'allow' };
    return ask(imOrdner(datei, chat.ordner) ? tx('Datei ändern.') : tx('Die Datei liegt außerhalb des Arbeitsordners.'));
  }
  if (name === 'PowerShell') {
    const cmd = input.command || '';
    const h = await hook(chat, name, input, 'acceptEdits');
    if (h?.e === 'ask') return ask(tx('Der Befehl löscht etwas oder ändert den git-Stand.'));
    if (r === 'erlauben' || nurLesend(cmd)) return { e: 'allow' };
    return ask(mittel ? tx('Bei Befehlen, die etwas verändern können, fragt die Stufe Mittel nach.') : tx('In dieser Stufe fragt jeder Befehl nach.'), mittel ? 'befehl:' + cmd : null);
  }
  if (name === 'WebFetch' || name === 'BrowserOpen') {
    const h = host(input.url);
    if (mittel && lokal(h)) return { e: 'allow' };
    return ask(tx`Webseite ${h} öffnen.`, mittel && h ? 'web:' + h : null);
  }
  if (name === 'ReferenceImages' || name === 'MeasureShape') return ask(tx('Bilder aus der Bing-Bildersuche laden.'), mittel ? 'referenzen' : null);
  return ask(tx('Unbekanntes Werkzeug.'));
}
