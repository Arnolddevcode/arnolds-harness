// Welcher eingebaute Skill passt zur Aufgabe? Das entscheidet die App, nicht das Modell: Bei "Animation mit einem Porsche, in html" fand es keinen Skill mit dem Wort Animation
// in der Beschreibung und baute ein flaches Bild (28.12.2026). Ergebnis: Name oder null. Lieber nichts laden als etwas Falsches
const BAUEN = /\b(erstell\w*|bau\w*|mach\w*|programmier\w*|entwickl\w*|gestalt\w*|design\w*|animier\w*|modellier\w*|render\w*|zeichne\w*|schreib\w*|generier\w*|nachbau\w*|verbesser\w*|create|build|make|develop|design|draw|animate|model|generate|recreate|rebuild|code|write|improve)\b/i;
const WISSEN = /^\s*(wie|was|warum|wieso|weshalb|wer|wann|wo|welche[rsn]?|kannst du mir (sagen|erklaeren|erklären)|erkl[aä]r|how|what|why|who|when|where|which|explain|can you (tell|explain))\b/i;
const GLEICH = /(1\s*(zu|:|to)\s*1|eins zu eins|nachbau|nachmach|nachgebaut|genau ?so|genauso|so wie (auf|in|im)|exakt wie|recreat|replicat|rebuild|copy of|same as|look like)/i;
const VIDEO = /\.(mp4|mov|webm|mkv|avi)\b/i, BILD = /\.(png|jpe?g|webp|bmp)\b/i;
// Aenderungswuensche an etwas Fertigem: "bei intro fehlt der ring, behebe das" enthielt kein einziges Bau-Wort (29.12.2026)
const AENDERN = /\b(fehl(t|en|er|erhaft)\w*|falsch\w*|beheb\w*|behoben|reparier\w*|korrigier\w*|[aä]e?nder\w*|ergaenz\w*|erg[aä]nz\w*|f[uü]e?g\w*|ersetz\w*|entfern\w*|l[oö]e?sch\w*|besser\w*|schneller|langsamer|gr[oö]e?(ss|ß)er|kleiner|statt|anders|nochmal|noch ?mal|neu|weg|soll\w*|fix\w*|missing|wrong|change|replace|remove|add|bigger|smaller|faster|slower|again|should)\b/i;
export function passenderSkill(text, { bilder = 0, da = [], edit = false } = {}) {
  // Im Ordner liegt schon ein Edit: Jeder Wunsch daran ist Edit-Arbeit, egal wie er formuliert ist. Reine Fragen nicht
  if (edit && da.includes('edit') && !String(text || '').trim().startsWith('/') && (BAUEN.test(text) || AENDERN.test(text)) && !(WISSEN.test(text) && /\?\s*$/.test(String(text).trim()))) return 'edit';
  const t = String(text || ''), hat = n => da.includes(n) ? n : null; if (!t.trim() || t.trim().startsWith('/')) return null; const baut = BAUEN.test(t); if (!baut && !GLEICH.test(t)) return null; if (WISSEN.test(t) && /\?\s*$/.test(t.trim())) return null;
  if (VIDEO.test(t) && (GLEICH.test(t) || /\b(edit|clip|vorlage|referenz|reference)\b/i.test(t))) return hat('edit');
  if (/\bedit\b/i.test(t) && /\b(musik|beat|song|lied|music|tiktok|auto|car)\b/i.test(t)) return hat('edit');
  if ((bilder || BILD.test(t)) && GLEICH.test(t)) return hat('nachbau');
  if (/\bblender\b/i.test(t) && /\b(animation|animiert\w*|film|kurzfilm|clip|video|trailer|render\w*|animated|movie)\b/i.test(t)) return hat('blender-clip'); if (/\bblender\b/i.test(t)) return null;
  const html = /\b(html|web|browser|three(\.?js)?|webgl)\b/i.test(t);
  if (/\b(3d|three(\.?js)?|webgl)\b/i.test(t) || /3d-/i.test(t)) return hat('3d-szene');
  if (/(werbevideo|erkl[aä]rvideo|trailer|intro\b|outro\b|\breel\b|\bshort\b|\bmp4\b|\bvideo\b|promo|motion design)/i.test(t) && !html) return hat('video');
  if (/\b(spiel|game|minispiel|simulator|simulation)\b/i.test(t) && !/\b(2d|text|quiz|karten|konsole|terminal|python|card|schach|chess|tic.?tac)\b/i.test(t)) return hat('3d-szene');
  if (/(animation|animiert|animated|\btanz|\bdanc)/i.test(t) && !/\b(2d|css|svg|flach|button|knopf|hover|lade|loading|flat)\b/i.test(t)) return hat('3d-szene');
  if (/(webseite|website|homepage|landing ?page|dashboard|portfolio|online.?shop|web.?app|formular|\bhtml\b|web ?page|oberfl[aä]che)/i.test(t)) return hat('webseite'); return null;
}
// Netz fuer den Fall, dass die Worte nichts verrieten: Woran erkennt man es an der ersten geschriebenen Datei?
export function skillFuerDatei(name, inhalt, da = []) {
  const n = String(name), t = String(inhalt || '').slice(0, 60000), hat = x => da.includes(x) ? x : null; if (/\.py$/i.test(n)) return /\bimport bpy\b/.test(t) && /keyframe_insert|frame_end|animation/i.test(t) ? hat('blender-clip') : null; if (!/\.(html?|jsx|tsx|js|mjs)$/i.test(n)) return null;
  if (/\bTHREE\.|three(\.min|\.module)?\.js|WebGLRenderer|getContext\(['"`]webgl/i.test(t)) return hat('3d-szene'); if (!/\.html?$/i.test(n) || t.length < 1500) return null; return /<body[\s>]/i.test(t) ? hat('webseite') : null;
}
