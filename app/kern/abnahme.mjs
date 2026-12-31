// Abnahme: Hat das Modell etwas Groesseres gebaut und will aufhoeren, legt die App ihm den Auftrag noch einmal woertlich vor. Es geht jede genannte
// Sache einzeln am ERGEBNIS durch und bessert nach. Anlass (17.12.2026, Haeuser-Auftrag): "Gras" stand im Code (150 Halme auf 160 x 160 m), im
// Bild sah man keins. Auf "Ist Gras zu sehen?" sagt Qwen Ja, auf "Ist das Gras dicht?" Nein. Darum fragt die Abnahme gezielt und nie nach Ja oder Nein.
// Seit 24.12.2026 nur noch in Ultracode (Nutzerwunsch): Sonst meldet das Modell mehrmals "fertig" und arbeitet weiter, das verwirrt.
// Gemessen am selben Tag: Es sieht Maengel und erklaert sie fuer in Ordnung ("Vordergrund leer, acceptable"; drei Rechtecke, "Shapes differ, OK").
import { tx } from './sprache.mjs'; import { ungeloest } from './befunde.mjs';

export const RUNDEN = 3;                                      // Qualitaet geht vor Zeit (Nutzerwunsch 22.12.2026): hoechstens so viele Abnahmen je Lauf
export const AB_ZEICHEN = 1500;                               // so viel muss in diesem Lauf geschrieben worden sein, sonst lohnt es sich nicht
const SICHTBAR = /\.(html?|svg|css|jsx|tsx|vue|svelte|glsl|blend|scad|gd|tscn|unity|png|jpe?g)$/i;

// Merkt sich, was in diesem Lauf entstanden ist. aufruf = tool_use, fehler = Werkzeug meldete Fehler
export function merken(lauf, aufruf, fehler) {
  if (fehler || !['Write', 'Edit'].includes(aufruf.name)) return;
  const i = aufruf.input || {}, text = i.content ?? i.new_string ?? i.neu ?? '';
  const g = lauf.gebaut ||= { zeichen: 0, sichtbar: false }; lauf.seitAbnahme = true;
  g.zeichen += String(text).length || JSON.stringify(i).length; g.sichtbar ||= SICHTBAR.test(String(i.file_path || i.path || i.pfad || ''));
}
// Der Auftrag in den Worten des Nutzers: alles, was er seit dem Start dieses Laufs geschrieben hat
export function auftragText(messages, seit) {
  return messages.slice(seit).filter(m => m.role === 'user' && !m._versteckt && Array.isArray(m.content)).flatMap(m => m.content.filter(b => b.type === 'text' && (b._anzeige || b._datei)).map(b => b._anzeige || b.text)).join('\n\n').trim().slice(0, 12000);
}
// Text der Abnahme, oder null, wenn keine noetig ist. Wurde dabei etwas geaendert, folgt eine weitere Runde mit frischem Blick, bis nichts mehr
// zu aendern war oder RUNDEN erreicht ist.
// gemessen: Vergleich eines Video-Nachbaus mit seiner Vorlage (videoNote). Unter SCHWELLE gibt es bis zu zwei Runden mehr, solange die Note steigt
export const SCHWELLE = 7;
export function abnahme(lauf, { letzter = '', gemessen = null } = {}) {
  const g = lauf.gebaut, schlecht = gemessen && gemessen.note < SCHWELLE, steigt = schlecht && gemessen.note > (lauf.noteVorher ?? -1) + .15;
  if (!lauf.chat.ultra || (lauf.abnahmen || 0) >= RUNDEN + (steigt ? 2 : 0) || !lauf.seitAbnahme || !g || g.zeichen < AB_ZEICHEN || lauf.chat.denken === 'aus' || /\?\s*$/.test(letzter)) return null;
  // "weiter" nach einem Stopp oder Neustart ist kein Auftrag: Dann gilt, was der Nutzer im ganzen Gespraech wollte. Vorher fiel die Abnahme dadurch still aus (28.12.2026)
  let auftrag = lauf.auftrag || auftragText(lauf.chat.messages, lauf.ab0 || 0); if (auftrag.length < 40) auftrag = auftragText([...(lauf.chat.archiv || []), ...lauf.chat.messages], 0); if (auftrag.length < 40) return null;
  lauf.seitAbnahme = false; lauf.abnahmen = (lauf.abnahmen || 0) + 1; if (gemessen) lauf.noteVorher = gemessen.note;
  if (schlecht) return tx`[Abnahme durch die App, Runde ${lauf.abnahmen}] Die App hat dein Video gegen die Vorlage gemessen. Es ist NICHT fertig.
${gemessen.text}

So gehst du vor:
1. Ruf VideoCompare fuer dein Video auf und sieh dir die Bildpaare an. Schreib je Paar auf, was rechts zu sehen ist und links fehlt.
2. Behebe den ERSTEN Punkt der Liste oben zuerst, er kostet am meisten. Steht dort KAMERA STEHT oder ZU LEER, reicht kein Nachstellen von Zahlen: Dann ist der Aufbau falsch. Lade Skill("edit") und baue die Szene raeumlich mit fahrender Kamera neu auf.
3. Neu rendern, wieder VideoCompare. Die Note muss steigen. Steigt sie zweimal nicht, wechsle den Weg.
4. Schreib dem Nutzer erst danach. Nenne ihm die gemessene Note ehrlich und was noch anders ist. Er sieht NUR diese eine Antwort, die Abnahme nicht erwaehnen.`;
  // Was nach zwei Versuchen blieb, soll die Abnahme nicht wieder aufrollen
  const rest = ungeloest(lauf.chat), ausnahme = rest.length ? '\n\n' + tx`AUSNAHME: Diese Punkte sind nach zwei Versuchen ungeloest. Lass sie liegen, auch wenn du sie oben als MANGEL zaehlst, und nenne sie dem Nutzer in der Antwort ehrlich:\n- ${rest.join('\n- ')}` : '';
  if (lauf.abnahmen > 1) return tx`[Abnahme durch die App, Runde ${lauf.abnahmen}] Du hast nachgebessert. Pruefe das Ergebnis jetzt noch einmal mit frischem Blick, als haette es jemand anders gemacht. ${g.sichtbar ? tx('Sieh dir neue Bilder an, auch aus anderen Blickwinkeln, zu anderen Zeitpunkten und in anderer Groesse. Vergleiche es in Gedanken mit der besten Arbeit, die du dir zu diesem Auftrag vorstellen kannst: Was fehlt noch, was wirkt billig, falsch gebaut oder unfertig?') : tx('Suche gezielt Faelle, die du noch nicht probiert hast, und fuehre sie aus.')} Lies noch einmal alle sichtbaren Texte: Ist ein erfundenes Wort, ein sinnloser Satz oder ein Tippfehler dabei? Haben die letzten Aenderungen etwas kaputt gemacht? Behebe, was du findest. Was du selbst leer, klein, dunkel, verdeckt oder einfach nennst, behebst du auch, statt es als akzeptabel zu begruenden. Schreib danach die Antwort an den Nutzer. Er sieht NUR diese eine Antwort, deine bisherigen Texte nicht: Sag kurz, was insgesamt entstanden ist, wo es liegt und was du nicht pruefen konntest. Keine Liste der letzten Aenderungen, keine Runden, die Abnahme nicht erwaehnen.` + ausnahme;
  return tx`[Abnahme durch die App, nicht vom Nutzer] Bevor du aufhoerst, pruefe dein Ergebnis gegen den Auftrag. Das war er, woertlich:
<auftrag>
${auftrag}
</auftrag>
1. Geh den Auftrag Satz fuer Satz durch und schreib fuer JEDE genannte Sache und Vorgabe eine kurze Zeile: was verlangt ist, woran du es am fertigen Ergebnis geprueft hast, und OK oder MANGEL. Dass es im Code steht, zaehlt nicht als geprueft. Verlangt der Auftrag "jede", "andere", "verschieden" oder eine Zahl, schreib eine Zeile je Stueck mit dem, was es ausmacht (Umriss, Farbe, Inhalt, Regel), und vergleiche die Zeilen: Zwei gleiche sind ein MANGEL, auch wenn sich anderes daran unterscheidet.
2. ${g.sichtbar ? tx('Sieh dir dafuer frische Bilder an, bei Animationen von mehreren Zeitpunkten. Frag bei jeder Sache nicht, ob sie da ist, sondern gezielt nach ihrer Schwaeche: Erkennt ein Fremder sie sofort? Ist sie dicht, gross und deutlich genug? Schwebt etwas, steckt etwas ineinander, ist etwas abgeschnitten? Was wirkt leer, flach, eintoenig oder unfertig? Mindestens die zwei schwaechsten Stellen sind MANGEL. Nennst du etwas selbst leer, klein, dunkel, verdeckt oder einfach, ist es ein MANGEL: beheben, nicht als akzeptabel begruenden.') : tx('Fuehre dafuer das Ergebnis wirklich aus, auch mit den Grenzfaellen aus dem Auftrag: falsche Eingaben, leere und kaputte Daten, Sonderzeichen. Vergleiche die Ausgabe mit dem Wortlaut des Auftrags.')}
3. Korrekturlesen: Schreib dir ALLE sichtbaren Texte des Ergebnisses heraus (Ueberschriften, Saetze, Namen, Knoepfe, Meldungen) und pruefe jeden einzeln: Gibt es das Wort wirklich? Ergibt der Satz Sinn, wuerde ein Muttersprachler ihn so sagen? Passt die Angabe zur Sache? Stehen echte Umlaute da statt ae, oe, ue? Im Zweifel ersetze es durch einen kurzen, einfachen Satz.
4. Behebe jetzt jeden MANGEL und pruefe ihn danach noch einmal. Ist alles OK, aendere nichts mehr.
5. Schreib zum Schluss die Antwort an den Nutzer. Er sieht NUR diese eine Antwort, deine bisherigen Texte nicht: Sag kurz, was insgesamt entstanden ist, wo es liegt und was du nicht pruefen konntest. Keine Liste der letzten Aenderungen, keine Runden, die Abnahme nicht erwaehnen.` + ausnahme;
}
