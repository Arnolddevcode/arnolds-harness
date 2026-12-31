// Einstellungen: eigene Ansicht ueber dem Fenster. Aenderungen gelten sofort, es gibt keinen Speichern-Knopf (ausser bei Acode.md).
import { tx, LOKAL, SPRACHE } from './sprache.js';
import { esc } from './markdown.js';
import { regler, reglerMitWarnung, KMAX_STRATA, alsK, ausK } from './kontext.js';
const $ = q => document.querySelector(q), ruf = window.qwen.ruf;
const el = (tag, klasse = '', html = '') => { const e = document.createElement(tag); if (klasse) e.className = klasse; if (html) e.innerHTML = html; return e; };
const mb = n => n > 1e9 ? (n / 1e9).toLocaleString(LOKAL, { maximumFractionDigits: 1 }) + ' GB' : Math.max(1, Math.round(n / 1e6)).toLocaleString(LOKAL) + ' MB';
const klar = e => String(e?.message || e).replace(/^Error invoking remote method 'ruf': (Error: )?/, '');
let k = {}, s = {}, seite = 'allgemein';                     // k = was app.js mitgibt, s = Stand aus dem Hauptprozess

const SEITEN = [['allgemein', tx('Allgemein')], ['modell', tx('Modell')], ['freigaben', tx('Freigaben')], ['anweisungen', tx('Anweisungen')], ['skills', 'Skills'], ['plugins', 'Plugins'], ['suche', tx('Websuche')], ['mail', tx('E-Mail')], ['verbindungen', tx('Browser und Handy')], ['daten', tx('Daten')], ['erweitert', tx('Erweitert')], ['reparatur', tx('Reparatur')], ['info', tx('Info und Updates')]];

// ---------- Bausteine ----------
const titel = (t, p) => { const h = el('h2'); h.textContent = t; const l = [h]; if (p) { const x = el('p', 'vor'); x.textContent = p; l.push(x); } return l; };
const unter = t => { const h = el('h3'); h.textContent = t; return h; };
function zeile(text, klein, rechts) { const z = el('div', 'zeile'), a = el('div'), b = el('b'); b.textContent = text; a.append(b); if (klein) { const m = el('small'); m.textContent = klein; a.append(m); } z.append(a); if (rechts) z.append(...[rechts].flat()); return z; }
function schalter(an, tun, name) { const b = el('button', 'kipp', '<i></i>'); b.setAttribute('role', 'switch'); b.ariaLabel = name; b.ariaChecked = !!an; b.onclick = async () => { const neu = b.ariaChecked !== 'true'; b.ariaChecked = neu; try { await tun(neu); } catch (e) { b.ariaChecked = !neu; melden(klar(e)); } }; return b; }
function auswahl(werte, jetzt, tun, name) { const w = el('select'); w.ariaLabel = name; for (const [v, t] of werte) { const o = el('option'); o.value = v; o.textContent = t; o.selected = v === jetzt; w.append(o); } w.onchange = () => tun(w.value); return w; }
function knopf(t, tun, klasse = '') { const b = el('button', 'knopf ' + klasse); b.textContent = t; b.onclick = async () => { if (b.disabled) return; b.disabled = true; try { await tun(b); } catch (e) { melden(klar(e)); } b.disabled = false; }; return b; }
function zahlFeld(wert, min, max, tun, name) { const i = feld(name, '', 'number', String(wert)); i.min = min; i.max = max; i.classList.add('zahl'); i.onchange = () => tun(Number(i.value)); return i; }
function feld(name, platz = '', art = 'text', wert = '') { const i = el('input', 'feld'); i.type = art; i.placeholder = platz; i.ariaLabel = name; i.value = wert; i.autocomplete = 'off'; i.spellcheck = false; return i; }
let uhr; function melden(t, gut) { const m = $('#einstMeldung'); m.textContent = t; m.className = gut ? 'gut' : ''; m.hidden = false; clearTimeout(uhr); uhr = setTimeout(() => { m.hidden = true; }, 7000); }
const setze = async w => { Object.assign(s.einst, await ruf('einstSetzen', w)); Object.assign(k.einst, s.einst); k.geaendert(); };

// ---------- Seiten ----------
const BAU = {
  allgemein: z => {
    const e = s.einst;
    z.append(...titel(tx('Allgemein')),
      zeile(tx('Sprache'), tx('Ab dem nächsten Start der App spricht auch das Modell diese Sprache.'), auswahl([['en', 'English'], ['de', 'Deutsch']], SPRACHE, v => ruf('sprache', v), tx('Sprache'))),
      zeile(tx('Aussehen'), '', auswahl([['system', tx('Wie Windows')], ['dark', tx('Dunkel')], ['light', tx('Hell')]], e.aussehen, v => setze({ aussehen: v }), tx('Aussehen'))),
      zeile(tx('Schriftgröße'), '', auswahl([[90, '90 %'], [100, '100 %'], [110, '110 %'], [125, '125 %'], [150, '150 %']].map(([a, b]) => [String(a), b]), String(e.schrift), v => setze({ schrift: Number(v) }), tx('Schriftgröße'))),
      zeile(tx('Nachricht senden mit'), tx('Die andere Taste macht eine neue Zeile.'), auswahl([['enter', 'Enter'], ['strg', tx('Strg + Enter')]], e.sendenMit, v => setze({ sendenMit: v }), tx('Senden mit'))),
      zeile(tx('Kreuz am Fenster'), tx('Im Hintergrund laufen Aufgaben weiter, du findest die App neben der Uhr.'), auswahl([['', tx('Nachfragen')], ['tray', tx('Im Hintergrund bleiben')], ['ende', tx('Ganz beenden')]], e.schliessen, v => setze({ schliessen: v }), tx('Kreuz am Fenster'))),
      zeile(tx('Animation beim Starten und Beenden'), tx('Aus: Das Fenster blendet nur kurz ein und aus.'), schalter(e.animation, v => setze({ animation: v }), tx('Animation beim Starten und Beenden'))),
      zeile(tx('Was ist neu'), tx('Zeigt noch einmal, was diese Version kann.'), knopf(tx('Ansehen'), async () => { zu(); k.neuigkeiten(await ruf('version')); })),
      zeile(tx('Windows-Meldungen'), tx('Wenn eine Aufgabe fertig ist oder eine Frage wartet und du gerade woanders bist.'), schalter(e.meldungen, v => setze({ meldungen: v }), tx('Meldungen'))),
      unter(tx('Tasten')));
    const d = el('dl', 'tasten'); for (const [a, b] of [[tx('Strg + N'), tx('Neues Gespräch')], [tx('Strg + O'), tx('Dateien anhängen')], [tx('Strg + Komma'), tx('Einstellungen')], [tx('Umschalt + Tab'), tx('Freigabe-Stufe wechseln')], [tx('Strg + Enter'), tx('Anfrage erlauben')], ['Esc', tx('Anfrage ablehnen oder stoppen')], ['/', tx('Befehle und Skills')]]) { const t = el('dt'), x = el('dd'); t.textContent = a; x.textContent = b; d.append(t, x); } z.append(d);
  },
  modell: z => {
    const e = s.einst, v = k.verb().server, l = v.lage || {};
    z.append(...titel(tx('Modell'), tx('Qwen4 rechnet auf deinem PC, nichts verlässt ihn. Weitere Modelle kannst du unten hinzufügen, lokal oder in der Cloud.')), unter(v.modell?.name || 'Qwen4'),
      zeile(v.an ? tx('Modell ist geladen') : v.startet ? tx('Modell lädt gerade') : tx('Modell ist nicht geladen'), [v.modell?.echt, l.tps ? tx`zuletzt ${Math.round(l.tps)} Tokens je Sekunde` : ''].filter(Boolean).join(', '), v.startet ? null : knopf(v.an ? tx('Entladen') : tx('Laden …'), async () => { if (v.an) await ruf('serverStopp'); else k.serverDialog(); }, v.an ? '' : 'haupt')),
      ...(v.lokale?.length ? [zeile(tx('Lokales Modell'), tx('Qwen ist schnell und für fast alles gut. Inkling trifft beim Klicken auf dem Bildschirm besser, schreibt aber deutlich langsamer und hat nur 48K Kontext. Es ist immer nur eines geladen.'), auswahl(v.lokale.map(m => [m.id, m.name]), v.lokale.find(m => m.an)?.id, async x => { const m = k.verb().server.lokale.find(y => y.id === x); if (k.verb().server.an) zu(); await k.lokalWechsel(m); if (!k.verb().server.an) zeig(); }, tx('Lokales Modell')))] : []),
      v.fest ? zeile(tx('Kontext'), tx`Bis zu ${v.fest}K, je nach freiem Speicher. Bei Inkling fest eingestellt, mehr würde es auf dieser Grafikkarte stark bremsen.`) : zeile(tx('Kontext'), tx('Wie viel Text das Modell gleichzeitig im Blick hat. Weniger lässt mehr Platz für Tempo. Zahl anklicken zum Eintippen. Gilt ab dem nächsten Laden.'), reglerMitWarnung({ ram: e.ram, wert: ausK(e.ctx), max: KMAX_STRATA, aendern: v => setze({ ctx: alsK(v) }) })),
      zeile(tx('Nachdenken in neuen Gesprächen'), k.LEVEL.find(x => x[0] === e.denken)?.[2] || '', auswahl(k.LEVEL.map(x => [x[0], x[1]]), e.denken, async x => { await setze({ denken: x }); zeig(); }, tx('Nachdenken'))));
    if (v.eingerichtet !== false && !v.fest) z.append(zeile(tx('Für diesen PC optimieren'), tx('Probiert verschiedene Einstellungen aus, misst das Tempo und behält die schnellste. Dauert 5 bis 12 Minuten.'), knopf(v.optimiert ? tx('Fortschritt') : tx('Optimieren …'), () => { zu(); k.optimieren(); })));
    if (!v.fest) z.append(zeile(tx('Kontext wächst mit'), tx('Lädt mit 128K und wechselt erst auf mehr, wenn ein Gespräch es braucht. Der Wechsel dauert etwa zwei Minuten. Danach geht es nach vier Minuten Ruhe von selbst zurück, denn mit kleinem Kontext antwortet Qwen schneller.'), schalter(e.kontextWaechst, x => setze({ kontextWaechst: x }), tx('Kontext wächst mit'))));
    const c = v.cpu || {}; if (c.gebremst || c.geaendert) z.append(zeile(c.gebremst ? c.max < 100 ? tx`Windows bremst deine CPU auf ${c.max} %` : tx('Der CPU-Boost ist ausgeschaltet') : tx('Volle CPU-Leistung ist an'), c.gebremst ? tx('Qwen schreibt dadurch langsamer. Gilt nur am Netzteil. Der PC wird wärmer und lauter.') : tx('Von dieser App eingestellt, nur am Netzteil.'), knopf(c.gebremst ? tx('Volle Leistung') : tx('Rückgängig'), async () => { const r = await ruf(c.gebremst ? 'cpuVoll' : 'cpuZurueck'); v.cpu = r; zeig(); })));
    if (s.eigen) z.append(zeile(tx('RAM vor dem Laden tief aufräumen'), l.aufraeumen === 'blockiert' ? tx('Beim letzten Laden hat dein Virenschutz das Aufräumen blockiert.') : l.aufraeumen === 'fehler' ? tx('Beim letzten Laden hat das Aufräumen nicht geklappt. Einzelheiten stehen unten im Protokoll.') : tx('Macht Antworten schneller, wenn viel offen ist. Windows fragt dafür einmal nach.'), schalter(e.tiefTrim, x => setze({ tiefTrim: x }), tx('RAM aufräumen'))));
    else z.append(zeile(tx('Anderes Modell'), tx('Zeigt, welche Modelle zu deinem PC passen.'), knopf(tx('Auswählen …'), () => { k.einrichten(); })));
    weitereModelle(z);
    const p = el('pre', 'roh'); p.hidden = true; z.append(zeile(tx('Protokoll des Servers'), tx('Hilft bei Fehlern.'), knopf(tx('Anzeigen'), async b => { p.hidden = !p.hidden; b.textContent = p.hidden ? tx('Anzeigen') : tx('Ausblenden'); p.textContent = await ruf('serverProtokoll') || tx('Noch leer.'); })), p);
  },
  erweitert: async z => {
    const r = await ruf('erweitert'), w = r.werte, st = r.standard, g = r.engine; if (seite !== 'erweitert' || !z.isConnected) return;
    const neu = async x => { try { Object.assign(w, await ruf('erweitertSetzen', { ...w, ...x })); melden(tx('Gespeichert. Gilt ab dem nächsten Laden des Modells.'), true); } catch (y) { melden(klar(y)); zeig(); } };
    const std = (k, t) => w[k] === st[k] ? tx(' (Standard)') : '';
    z.append(...titel(tx('Erweitert'), tx('Für Leute, die wissen, was sie tun. Falsche Werte können das Modell langsamer machen oder den Start verhindern. Alles gilt ab dem nächsten Laden, „Auf Standard zurücksetzen“ macht es rückgängig.')),
      unter('Engine'),
      zeile('Strata', g ? `${tx('Version')} ${g.version}, ${g.ordner}` : tx('Noch nicht eingerichtet.'), g ? knopf(tx('Ordner zeigen'), () => ruf('pfadZeigen', g.ordner)) : null),
      zeile(tx('Modell neu laden'), tx('Beendet Qwen und lädt es mit den Werten von dieser Seite.'), knopf(tx('Neu laden'), async () => { await ruf('serverNeustart'); melden(tx('Qwen wird neu geladen.'), true); })),
      unter(tx('Modell und Quantisierung')));
    for (const q of r.quants) z.append(zeile(q.name === 'Qwen4-35B-A3B' ? q.echt : `${q.name} (${q.echt})`, tx`${q.gb.toLocaleString(LOKAL)} GB, Download ${q.laden} GB, während der Einrichtung ${q.platz} GB frei nötig${q.treffer ? tx`, ${q.treffer.toLocaleString(LOKAL)} % gleiche Wörter wie das volle Modell` : ''}`, g?.modell === q.id ? Object.assign(el('span', 'marke'), { textContent: tx('aktiv') }) : null));
    if (!r.eigen) z.append(zeile(tx('Andere Quantisierung'), tx('Zeigt, was zu deinem PC passt, und lädt sie erst nach deiner Zustimmung herunter.'), knopf(tx('Auswählen …'), () => k.einrichten())));
    z.append(unter(tx('Modellstart')),
      zeile(tx('Kontext'), tx('Von 8K bis 1 Mio Tokens. Blau ist der Standard. Weniger lässt mehr Speicher für Tempo. Zahl anklicken zum Eintippen.'), reglerMitWarnung({ ram: s.einst.ram, wert: ausK(s.einst.ctx), max: KMAX_STRATA, aendern: v => setze({ ctx: alsK(v) }) })),
      zeile(tx('Gesprächsspeicher (KV-Cache)'), tx('q4_0 braucht halb so viel Speicher, kann aber ungenauer werden.') + std('kv'), auswahl([['standard', tx('Strata entscheidet')], ['int8', 'int8'], ['q4_0', 'q4_0'], ['k8v4', 'k8v4'], ['fp16', 'fp16']], w.kv, x => neu({ kv: x }), tx('KV-Cache'))),
      zeile(tx('Vorschau-Wörter (Drafter)'), tx('Rät Wörter voraus, damit Antworten schneller kommen.') + std('drafting'), auswahl([['standard', tx('Strata entscheidet')], ['auto', 'auto'], ['dflash2', 'DFlash2'], ['mtp', 'MTP'], ['off', tx('aus')]], w.drafting, x => neu({ drafting: x }), tx('Drafter'))),
      zeile(tx('VRAM-Reserve in MiB'), tx('So viel Grafikspeicher bleibt frei. Weniger heißt schneller, aber zu wenig kann den Start abbrechen. 0 = Strata entscheidet (640).') + std('vramReserve'), zahlFeld(w.vramReserve, 0, 4096, x => neu({ vramReserve: x }), tx('VRAM-Reserve'))),
      zeile(tx('CPU-Kerne für Qwen'), tx('0 = Strata entscheidet: ein Kern je Arbeiter, nie der zweite Thread. Der Task-Manager zeigt dann oft nur 50 %, das ist richtig so. Mehr ist meist langsamer, weil alle auf den langsamsten Kern warten.') + std('kerne'), zahlFeld(w.kerne, 0, 64, x => neu({ kerne: x }), tx('CPU-Kerne für Qwen'))),
      zeile(tx('Bilder lesen mit'), tx('Die Grafikkarte braucht dafür eigenen Speicher, der dann dem Modell fehlt.') + std('bild'), auswahl([['cpu', tx('Prozessor')], ['gpu', tx('Grafikkarte')], ['off', tx('aus (keine Bilder)')]], w.bild, x => neu({ bild: x }), tx('Bilder lesen mit'))),
      zeile(tx('Engine lernt mit'), tx('Merkt sich, welche Teile des Modells du wirklich brauchst, und legt sie beim nächsten Laden zuerst auf die Grafikkarte. Bleibt auf deinem PC.') + std('lernen'), [knopf(tx('Vergessen'), async () => { try { await ruf('gelerntesLoeschen'); melden(tx('Gelerntes gelöscht.'), true); } catch (y) { melden(klar(y)); } }), schalter(w.lernen, x => neu({ lernen: x }), tx('Engine lernt mit'))]),
      ...(w.bild === 'cpu' ? [zeile(tx('Bildleser nur bei Bedarf'), tx('Gibt 1 GB RAM für mehr Tempo frei, solange keine Bilder kommen. Das erste Bild dauert dafür etwa 15 Sekunden.') + std('bildBedarf'), schalter(w.bildBedarf, x => neu({ bildBedarf: x }), tx('Bildleser nur bei Bedarf')))] : []),
      zeile(tx('Bild-Tokens'), tx('Mehr Tokens zeigen feinere Details, kosten aber Zeit. Gemessen: 1024 liest kleine Schrift, 2048 bringt nichts mehr.') + std('bildTokens'), zahlFeld(w.bildTokens, 256, 4096, x => neu({ bildTokens: x }), tx('Bild-Tokens'))),
      unter(tx('Eigene Startangaben')));
    const zf = feld(tx('Zusätzliche Angaben für strata launch'), '--set beispiel=1', 'text', w.zusatz), zb = knopf(tx('Übernehmen'), () => neu({ zusatz: zf.value }));
    z.append(Object.assign(el('p', 'vor'), { textContent: tx('Werden an „strata launch“ angehängt. Adresse, Port, Zugang, Modell und Datenordner setzt die App selbst.') }), (() => { const d = el('div', 'reihe'); d.append(zf, zb); return d; })(),
      unter(tx('Zurücksetzen')), zeile(tx('Auf Standard zurücksetzen'), tx('Alle Werte dieser Seite wie bei der Einrichtung.'), knopf(tx('Zurücksetzen'), async () => { await ruf('erweitertZuruecksetzen'); melden(tx('Zurückgesetzt. Gilt ab dem nächsten Laden.'), true); zeig(); })));
  },
  freigaben: z => {
    const e = s.einst;
    z.append(...titel(tx('Freigaben'), tx('Wie viel das Modell ohne dich tun darf.')),
      zeile(tx('Stufe in neuen Gesprächen'), k.STUFEN.find(x => x[0] === e.modus)?.[2] || '', auswahl(k.STUFEN.map(x => [x[0], x[1]]), e.modus, async v => { if (v !== 'onlydel' || await k.onlydelWarnung()) await setze({ modus: v }); zeig(); }, tx('Stufe'))));
    const p = el('p', 'vor'); p.textContent = tx('In jeder Stufe fragen: Kaufen, Senden und Löschen auf Webseiten und in Plugins, mehreres auf einmal löschen und das Installieren von Skills und Plugins.'); z.append(p); if (e.onlydelOk) z.append(zeile(tx('Warnung vor Onlydel'), tx('Du hast sie ausgeschaltet.'), knopf(tx('Wieder einschalten'), async () => { await setze({ onlydelOk: false }); zeig(); }))); z.append(unter(tx('Eigene Regeln')));
    for (const r of e.regeln) z.append(zeile(r.muster, `${r.art === 'erlauben' ? tx('Immer erlaubt') : tx('Immer verboten')}, ${r.ziel === 'befehl' ? tx('Befehl') : tx('Webseite')}`, knopf(tx('Entfernen'), async () => { await setze({ regeln: e.regeln.filter(x => x !== r) }); zeig(); })));
    if (!e.regeln.length) z.append(Object.assign(el('p', 'vor'), { textContent: tx('Noch keine. Ein Stern steht für beliebigen Text, zum Beispiel „npm run *“ oder „*.wikipedia.org“.') }));
    let art = 'erlauben', ziel = 'befehl'; const m = feld(tx('Muster'), 'npm run *'), f = el('form', 'reihe');
    f.append(auswahl([['erlauben', tx('Erlauben')], ['verbieten', tx('Verbieten')]], art, v => { art = v; }, tx('Art der Regel')), auswahl([['befehl', tx('Befehl')], ['seite', tx('Webseite')]], ziel, v => { ziel = v; m.placeholder = v === 'befehl' ? 'npm run *' : '*.wikipedia.org'; }, tx('Wofür')), m, el('button', 'knopf', tx('Regel anlegen')));
    f.onsubmit = async x => { x.preventDefault(); if (!m.value.trim()) return m.focus(); await setze({ regeln: [...e.regeln, { art, ziel, muster: m.value.trim() }] }); zeig(); }; z.append(f);
  },
  anweisungen: z => {
    const t = el('textarea', 'feld acode'); t.value = s.acode; t.ariaLabel = 'Acode.md'; t.placeholder = tx('Zum Beispiel:\n- Antworte kurz.\n- Frag nach, statt zu raten.\n- Meine Projekte liegen in D:\\Projekte.'); t.spellcheck = false;
    const b = knopf(tx('Speichern'), async () => { await ruf('acodeSpeichern', t.value); s.acode = t.value; b.hidden = true; melden(tx('Gespeichert. Gilt für neue Gespräche.'), true); }, 'haupt'); b.hidden = true; t.oninput = () => { b.hidden = t.value === s.acode; };
    z.append(...titel(tx('Anweisungen'), tx('Was hier steht, gilt in jedem neuen Gespräch. Sag „merk dir das“, dann trägt das Modell es selbst ein. Die Datei heißt Acode.md.')), t, b,
      unter(tx('Regeln für ein Projekt')), Object.assign(el('p', 'vor'), { textContent: tx('Liegt im Projektordner eine Acode.md oder AGENTS.md, liest das Modell sie am Anfang mit, bei AGENTS.md auch aus den Ordnern darüber bis zum Anfang des git-Projekts.') }));
    for (const r of s.projektRegeln) z.append(zeile(r.name, r.pfad, knopf(tx('Zeigen'), () => ruf('pfadZeigen', r.pfad))));
    if (s.projekt && !s.projektRegeln.some(r => r.name === 'Acode.md')) z.append(zeile(tx('Acode.md für dieses Projekt'), s.projekt, knopf(tx('Vom Modell schreiben lassen'), () => { zu(); k.vorgeben(tx('Sieh dir dieses Projekt an und schreib eine kurze Acode.md mit Aufbau, wichtigen Befehlen und Regeln.')); })));
    if (s.claudeMd) z.append(unter(tx('Von Claude Code')), zeile(tx('CLAUDE.md mitlesen'), s.claudeMd, schalter(s.einst.claudeMd, v => setze({ claudeMd: v }), tx('CLAUDE.md mitlesen'))));
  },
  skills: z => {
    z.append(...titel('Skills', tx('Fertige Anleitungen für bestimmte Aufgaben. Das Modell lädt sie von selbst, wenn sie passen, oder du tippst „/“ und den Namen.')));
    const f = el('form', 'reihe'), i = feld(tx('Skills suchen'), tx('Stichwort auf Englisch, Name oder GitHub-Link')), t = el('div'); f.append(i, el('button', 'knopf haupt', tx('Suchen'))); z.append(f, t);
    f.onsubmit = async e => {
      e.preventDefault(); const q = i.value.trim(); if (!q) return i.focus(); if (/github\.com|^[\w.-]+\/[\w./-]+$/.test(q)) return skillAnsehen(q); t.textContent = tx('Sucht …');
      try { const l = await ruf('skillSuchen', q); t.textContent = l.length ? '' : tx('Nichts gefunden.'); for (const x of l) t.append(zeile(x.name, tx`${x.von}, ${x.zahl.toLocaleString(LOKAL)} Installationen`, knopf(tx('Ansehen …'), () => skillAnsehen(x.quelle)))); } catch (e) { t.textContent = klar(e); }
    };
    const liste = (art, name, vor) => { const l = s.skills.filter(x => x.art === art); if (!l.length && art !== 'eigen') return; z.append(unter(name)); if (vor) z.append(Object.assign(el('p', 'vor'), { textContent: vor })); if (!l.length) z.append(Object.assign(el('p', 'vor'), { textContent: tx('Noch keine. Such oben einen aus oder sag dem Modell im Gespräch, was es können soll.') }));
      for (const x of l) z.append(zeile(x.name, x.beschreibung.length > 220 ? x.beschreibung.slice(0, 220) + ' …' : x.beschreibung, [art === 'eigen' ? knopf(tx('Löschen'), async () => { if (await ruf('skillEntfernen', x.name)) neuLaden(); }) : null, schalter(x.an, v => ruf('skillSchalten', x.name, v), x.name)].filter(Boolean))); };
    liste('eigen', tx('Deine Skills')); liste('projekt', tx('Aus diesem Projekt')); liste('eingebaut', tx('In der App dabei'), tx('Fachwissen für bestimmte Aufgaben. Das Modell lädt es selbst, wenn es passt.')); liste('fremd', tx('Von anderen Programmen'), tx('Gefunden in .claude und .agents. Jeder eingeschaltete Skill verlängert den Anfang jedes Gesprächs ein wenig.'));
    z.append(zeile(tx('Ordner mit deinen Skills'), tx('Ein Skill ist ein Ordner mit einer SKILL.md.'), knopf(tx('Öffnen'), () => ruf('skillOrdner'))));
  },
  plugins: z => {
    z.append(...titel('Plugins', tx('Plugins verbinden das Modell mit Diensten und Programmen, über den offenen Standard MCP. Das Modell kann sie auf Wunsch auch selbst suchen und einrichten.')));
    const STAND = { an: tx('Verbunden'), verbindet: tx('Verbindet …'), anmelden: tx('Anmeldung nötig'), fehler: tx('Nicht verbunden'), aus: tx('Aus') };
    for (const x of s.mcp) {
      const r = zeile(x.name, x.ziel, [x.an && ['fehler', 'anmelden'].includes(x.stand) ? knopf(x.stand === 'anmelden' ? tx('Anmelden') : tx('Nochmal'), () => ruf('mcpVerbinden', x.id)) : null, knopf(tx('Entfernen'), async () => { if (await ruf('mcpEntfernen', x.id)) neuLaden(); }), schalter(x.an, v => ruf('mcpSchalten', x.id, v), x.name)].filter(Boolean)), a = r.firstChild, st = el('small', 'stand ' + x.stand);
      st.textContent = `${STAND[x.stand]}${x.stand === 'an' ? tx`, ${x.tools.length} Werkzeuge` : ''}${x.fehler ? `: ${x.fehler}` : ''}`; a.append(st);
      if (x.tools.length || (x.log && x.stand === 'fehler')) { const d = el('details'), u = el('summary'); u.textContent = x.tools.length ? tx('Werkzeuge ansehen') : tx('Ausgabe des Programms'); d.append(u); const p = el('div', 'roh'); p.textContent = x.tools.length ? x.tools.map(t => `${t.name}${t.liest ? tx(' (liest nur)') : ''}\n   ${t.info}`).join('\n') : x.log; d.append(p); a.append(d); }
      z.append(r);
    }
    z.append(zeile(tx('Eigenes Plugin'), tx('Mit einer Adresse, einem Befehl oder der Konfiguration aus einer Anleitung.'), knopf(tx('Hinzufügen …'), () => pluginDialog({}), s.mcp.length ? '' : 'haupt')));
    const f = el('form', 'reihe'), i = feld(tx('Plugins suchen'), tx('Im offiziellen Verzeichnis suchen, zum Beispiel calendar')), t = el('div'); f.append(i, el('button', 'knopf', tx('Suchen'))); z.append(unter(tx('Plugins finden')), f, t);
    const zeigL = (l, o) => { for (const x of l) t.append(zeile(x.name, [x.info, o ? x.voll : '', x.frei ? tx('Ohne Anmeldung') : ''].filter(Boolean).join('. '), knopf(tx('Einrichten …'), () => pluginDialog(x)))); };
    const da = new Set(s.mcp.map(x => x.name)); zeigL(s.vorschlaege.filter(x => !da.has(x.name)));
    f.onsubmit = async e => { e.preventDefault(); if (!i.value.trim()) return i.focus(); t.textContent = tx('Sucht …'); try { const l = await ruf('mcpSuchen', i.value.trim()); t.textContent = l.length ? tx('Jeder kann dort Plugins eintragen. Sieh nach, von wem sie sind.') : tx('Nichts gefunden.'); zeigL(l, true); } catch (e) { t.textContent = klar(e); } };
  },
  suche: z => {
    z.append(...titel(tx('Websuche'), tx('Womit das Modell im Internet sucht. Die Suchbegriffe gehen an diesen Anbieter. Fällt er aus, springen Exa und Bing ein. Findet auch das nichts, liest das Modell Seiten direkt oder sucht im Browser.')));
    const l = el('div', 'arten'), u = el('div'); let wahl = s.einst.suche.art; z.append(l, u);
    const unten = () => {
      u.textContent = ''; const a = s.suche.find(x => x.id === wahl), erg = el('p', 'vor'); if (wahl !== s.einst.suche.art) erg.textContent = tx`Bis das geprüft ist, sucht das Modell weiter mit ${s.suche.find(x => x.id === s.einst.suche.art).name}.`;
      const schl = a.schluessel && feld(tx('Schlüssel'), a.hat ? tx('Schlüssel ist gespeichert, zum Ändern neu eingeben') : a.frei ? tx('Schlüssel (API-Key), nicht nötig') : tx('Schlüssel (API-Key) einfügen'), 'password'), id = a.feld && feld(a.feld, a.feld, 'text', s.einst.suche.werte?.[a.id] || '');
      if (a.seite) { const p = el('p', 'vor'), b = el('button', 'link'); b.textContent = tx('Schlüssel holen'); b.onclick = () => ruf('seiteOeffnen', a.seite); p.append(tx('Das Konto legst du dort selbst an. '), b); u.append(p); }
      if (id) u.append(id); if (schl) u.append(schl);
      u.append(knopf(schl || id ? tx('Speichern und testen') : tx('Testen'), async () => { erg.textContent = tx('Sucht …'); try { const r = await ruf('sucheSpeichern', { art: a.id, id: id?.value.trim(), schluessel: schl?.value.trim() || undefined }); s.suche = r.arten; Object.assign(s.einst, r.einst); erg.textContent = tx`Geht: ${r.zahl} Treffer in ${(r.ms / 1000).toLocaleString(LOKAL, { maximumFractionDigits: 1 })} s. Erster Treffer: ${r.erster}`; if (schl) { schl.value = ''; schl.placeholder = tx('Schlüssel ist gespeichert, zum Ändern neu eingeben'); } } catch (e) { erg.textContent = klar(e); } }, 'haupt'), erg);
    };
    for (const a of s.suche) { const b = el('label', 'art', `<input type="radio" name="suchart"><span><b>${esc(a.name)}</b><small>${esc(a.info)}</small></span>`), i = b.querySelector('input'); i.checked = a.id === s.einst.suche.art; i.onchange = async () => { wahl = a.id; if ((!a.schluessel || a.hat || a.frei) && (!a.feld || s.einst.suche.werte?.[a.id])) await setze({ sucheArt: a.id }); unten(); }; l.append(b); } unten();
  },
  mail: z => {
    z.append(...titel(tx('E-Mail'), tx('Verbinde dein Postfach, dann hängst du Mails über das Plus im Gespräch an. Die App liest nur: Sie kann nichts senden, löschen oder als gelesen markieren.')));
    for (const m of s.einst.mail) z.append(zeile(m.adresse, m.server, knopf(tx('Trennen'), async () => { await ruf('mailEntfernen', m.id); neuLaden(); })));
    z.append(unter(s.einst.mail.length ? tx('Weiteres Postfach') : tx('Postfach verbinden'))); const a = feld(tx('E-Mail-Adresse'), tx('name@beispiel.de'), 'email'), p = feld(tx('App-Passwort'), tx('App-Passwort'), 'password'), v = feld(tx('IMAP-Server'), tx('IMAP-Server, zum Beispiel imap.anbieter.de')), h = el('p', 'vor'), f = el('form', 'spalte'), b = el('button', 'knopf haupt', tx('Verbinden')); v.hidden = true;
    const HILFE = [[/@(gmail|googlemail)\./i, tx('Google braucht ein App-Passwort (16 Buchstaben), nicht dein normales.'), 'https://myaccount.google.com/apppasswords'], [/@gmx\./i, tx('Schalte bei GMX zuerst „POP3/IMAP“ ein: E-Mail, Einstellungen, POP3/IMAP Abruf.'), 'https://www.gmx.net'], [/@web\.de/i, tx('Schalte bei WEB.DE zuerst „POP3/IMAP“ ein: E-Mail, Einstellungen, POP3/IMAP Abruf.'), 'https://web.de'], [/@(icloud|me)\.com/i, tx('Apple braucht ein App-Passwort aus deinem Apple-Konto.'), 'https://account.apple.com'], [/@(outlook|hotmail|live|msn)\./i, tx('Outlook.com erlaubt diesen Weg nicht mehr. Speichere die Mail dort als .eml-Datei und häng sie über das Plus an.'), '']];
    a.oninput = async () => { const x = HILFE.find(y => y[0].test(a.value)); h.textContent = x ? x[1] + ' ' : ''; if (x?.[2]) { const o = el('button', 'link'); o.type = 'button'; o.textContent = tx('Seite öffnen'); o.onclick = () => ruf('seiteOeffnen', x[2]); h.append(o); } v.hidden = !!x || !/@[^@\s]+\.\w{2,}$/.test(a.value) || !!await ruf('mailServer', a.value); };
    f.append(a, v, p, h, b); f.onsubmit = async e => { e.preventDefault(); b.disabled = true; b.textContent = tx('Verbindet …'); try { await ruf('mailNeu', { adresse: a.value, passwort: p.value, server: v.hidden ? '' : v.value }); await neuLaden(); melden(tx('Postfach verbunden.'), true); } catch (x) { h.textContent = klar(x); } b.disabled = false; b.textContent = tx('Verbinden'); };
    z.append(f, Object.assign(el('p', 'vor'), { textContent: tx('Das Passwort bleibt auf diesem PC, verschlüsselt mit deinem Windows-Konto. Ohne Postfach geht es auch: Mail als .eml speichern und anhängen.') }));
  },
  verbindungen: z => {
    const v = k.verb(); z.append(...titel(s.eigen ? tx('Browser und Handy') : 'Browser'), zeile(tx('Browser in der App'), tx('Immer da, rechts neben dem Chat (Strg+B). Eigenes Profil: Anmeldungen bleiben dort und sind von deinen anderen Browsern getrennt.')), zeile(tx('Dein Browser (Erweiterung)'), v.browser ? tx('Verbunden. Sag dem Modell „nimm meinen Browser“, dann bedient es deinen Browser mit deinen Anmeldungen, aber nur Tabs, die es selbst geöffnet hat oder die du freigibst.') : tx('Nicht verbunden. Edge, Chrome, Brave, Opera, Vivaldi oder Firefox. Nur nötig, wenn das Modell deine eigenen Anmeldungen nutzen soll.'), knopf(v.browser ? tx('Mehr dazu') : tx('Verbinden …'), () => k.browserDialog())));
    if (s.einst.computerDa) z.append(unter(tx('PC steuern')), zeile(tx('Maus und Tastatur'), tx('Das Modell darf Bildschirmfotos machen und den ganzen PC bedienen. In Onlydel ohne Nachfrage, sonst fragt es einmal je Gespräch. Mit Esc beendest du es jederzeit.'), schalter(s.einst.computer !== false, v => setze({ computer: v }), tx('PC steuern'))),
      zeile(tx('App-Fenster beim Steuern verkleinern'), tx('Damit das Modell sieht und anklickt, was dahinter liegt. Danach kommt das Fenster zurück.'), schalter(s.einst.computerVerkleinern !== false, v => setze({ computerVerkleinern: v }), tx('App-Fenster verkleinern'))),
      zeile(tx('Planer und Ausführer'), tx('Das Modell plant auf deiner Denkstufe und gibt das Klicken an sich selbst mit wenig Nachdenken ab (Low, bei schweren Aufgaben Medium). Deutlich schneller. Kommt der Ausführer nicht weiter, fragt er den Planer.'), schalter(s.einst.computerPlaner !== false, v => setze({ computerPlaner: v }), tx('Planer und Ausführer'))));
    if (s.einst.computerDa && s.einst.klickmodellDa) z.append(zeile(tx('Klick-Modell (Test)'), tx('Ein kleines Bildmodell (Holo 3.1, 0,8 Mrd.) findet Knöpfe und Werkzeuge in 0,3 s. Qwen lässt dafür 1,3 GB Grafikspeicher frei und schreibt etwa ein Drittel langsamer. Gilt ab dem nächsten Start von Qwen.'), schalter(s.einst.klickmodell === true, v => setze({ klickmodell: v }), tx('Klick-Modell'))));
    if (s.eigen) z.append(zeile('WhatsApp', v.whatsapp.verbunden ? tx('Verbunden, Gruppe „Qwen“.') : tx('Startet zusammen mit dem Modell.'), knopf(tx('Mehr dazu'), () => k.waDialog())), zeile(tx('Längere Aufgaben aufs Handy melden'), tx('Wenn eine Aufgabe über eine Minute dauert und du nicht auf das Fenster schaust.'), schalter(s.einst.waMeldung !== 'aus', x => setze({ waMeldung: x ? 'weg' : 'aus' }), tx('Aufs Handy melden'))));
  },
  daten: z => {
    z.append(...titel(tx('Daten'), tx('Alles liegt auf diesem PC. Schlüssel und Passwörter sind mit deinem Windows-Konto verschlüsselt.')),
      zeile(tx('Ordner der App'), s.daten.pfad, knopf(tx('Öffnen'), () => ruf('datenOrdner'))), zeile(tx('Gespräche'), tx`${s.daten.chats} Gespräche, mit Bildern und Sicherungen ${mb(s.daten.groesse)}`, knopf(tx('Alle löschen …'), async () => { if (await ruf('alleLoeschen')) { await k.listeNeu(); neuLaden(); } })),
      zeile(tx('Dieses Gespräch als Datei'), tx('Als Text in Markdown, ohne Gedanken des Modells.'), knopf(tx('Speichern …'), async () => { if (!k.chat()) throw new Error(tx('Öffne zuerst ein Gespräch.')); await ruf('export', k.chat().id); })));
  },
  reparatur: async z => {
    const r = await ruf('reparaturStand'); if (seite !== 'reparatur' || !z.isConnected) return; reparaturZeigen(z, r); if (!r.zeit && !r.laeuft) ruf('reparaturPruefen', true).catch(e => melden(klar(e)));
  },
  info: z => {
    const u = s.update, t = u.art === 'bereit' ? tx`Version ${u.version} ist geladen und bereit.` : u.art === 'laedt' ? tx`Version ${u.version} wird geladen.` : u.moeglich ? tx('Die App sucht alle 6 Stunden von selbst. Geladen wird im Hintergrund, eingespielt beim Beenden.') : tx('Diese Fassung läuft direkt aus dem Quellordner und aktualisiert sich nicht selbst.');
    const kopf = el('div', 'kopfbild'), i = el('img'); i.src = 'icon.png'; i.alt = ''; const x = el('div'); x.append(...titel('Arnolds Harness', `Version ${s.version}`)); kopf.append(i, x);
    z.append(kopf, zeile('Updates', t, !u.moeglich ? null : u.art === 'bereit' ? knopf(tx('Jetzt neu starten'), async () => { if (await ruf('updateEinspielen') === 'arbeitet') melden(tx('Das Modell arbeitet gerade noch.')); }, 'haupt') : knopf(tx('Jetzt suchen'), async b => { b.textContent = tx('Sucht …'); s.update = await ruf('updatePruefen'); zeig(); if (s.update.art !== 'bereit') melden(s.update.fehler ? s.update.fehler : tx('Du hast die neueste Version.'), !s.update.fehler); })),
      zeile(tx('Etwas funktioniert nicht?'), tx('Prüft Dateien, Einstellungen, Updates, Dienste und Modell-Server und behebt, was geht.'), knopf(tx('Prüfen und reparieren'), () => auf('reparatur'))),
      zeile(tx('Was drinsteckt'), tx('Modell Qwen4 35B, Engine Strata, Electron, MCP SDK, ImapFlow, pdf.js. Alle frei nutzbar.')));
  }
};

// ---------- Reparatur ----------
function reparaturZeigen(z, r) {
  z.textContent = ''; const f = r.liste.filter(b => b.stand === 'fehler'), b = el('div', 'reihe'), geht = f.filter(x => x.behebbar);
  z.append(...titel(tx('Reparatur'), tx('Prüft Dateien, Einstellungen, Updates, Dienste und Modell-Server. Läuft kurz nach jedem Start von selbst und behebt Harmloses gleich. An deinem Virenscanner ändert die App nie etwas.')));
  const s = el('p', 'repstand'); s.textContent = r.laeuft ? tx`Prüft … ${r.liste.length} fertig` : !r.zeit ? tx('Noch nicht geprüft.') : f.length ? f.length === 1 ? tx('Ein Problem gefunden.') : tx`${f.length} Probleme gefunden.` : tx('Alles in Ordnung.'); s.classList.toggle('schlecht', !r.laeuft && f.length > 0); z.append(s);
  if (geht.length && !r.laeuft) b.append(knopf(geht.length === 1 ? tx('Problem beheben') : tx('Alles beheben'), () => ruf('reparaturBeheben', null), 'haupt'));
  const n = knopf(tx('Gründlich prüfen'), () => ruf('reparaturPruefen', true)); n.disabled = r.laeuft; b.append(n, knopf(tx('Bericht kopieren'), async () => { await ruf('reparaturBericht'); melden(tx('Kopiert. Dein Name steht nicht darin.'), true); })); z.append(b);
  for (const g of r.getan) { const p = el('p', 'repgetan ' + (g.ok ? 'gut' : 'schlecht')); p.textContent = `${g.name}: ${g.text}`; z.append(p); }
  const rang = { fehler: 0, hinweis: 1, ok: 2 }; for (const x of [...r.liste].sort((a, c) => rang[a.stand] - rang[c.stand])) { const w = zeile(x.name, x.text || tx('In Ordnung.'), x.behebbar && x.stand !== 'ok' && !r.laeuft ? knopf(x.knopf || tx('Beheben'), () => ruf('reparaturBeheben', x.id)) : null); w.classList.add('rep', 'r-' + x.stand); if (x.ordner) { const o = el('div', 'roh'); o.textContent = x.ordner.join('\n'); w.firstChild.append(o); } z.append(w); }
}
// ---------- Dialoge ----------
async function skillAnsehen(quelle) {
  melden(tx('Lädt die Anleitung …'), true); let h; try { h = await ruf('skillHolen', quelle); } catch (e) { return melden(klar(e)); } $('#einstMeldung').hidden = true;
  const d = k.dialog('skill', tx`<h2>${esc(h.name)}</h2><p></p><div class="roh"></div><p class="klein">Das Modell folgt dieser Anleitung, sobald sie passt. Installiere nur, was du verstehst und wem du traust.</p><div class="knoepfe"><button class="knopf" data-zu>Nicht installieren</button><button class="knopf haupt">${h.schon ? tx('Ersetzen') : tx('Installieren')}</button></div>`);
  d.querySelector('p').textContent = h.beschreibung; d.querySelector('.roh').textContent = h.text; d.addEventListener('close', () => ruf('skillVerwerfen', h.name), { once: true });
  d.querySelector('.haupt').onclick = async () => { await ruf('skillUebernehmen', h.name); d.close(); await neuLaden(); melden(tx`${h.name} ist installiert.`, true); };
}
// "npx -y paket", eine Adresse oder die JSON-Konfiguration aus einer Anleitung
function verstehen(t) {
  t = t.trim(); if (/^https?:\/\//i.test(t)) return { url: t };
  if (t.startsWith('{') || t.startsWith('"')) { let j; try { j = JSON.parse(t.startsWith('{') ? t : `{${t}}`); } catch { throw new Error(tx('Die Konfiguration ist kein gültiges JSON.')); } j = j.mcpServers || j.servers || j; const [n, c] = j.command || j.url ? ['', j] : Object.entries(j)[0] || []; if (!c?.command && !c?.url) throw new Error(tx('In der Konfiguration steht weder command noch url.')); return { name: n, url: c.url, befehl: c.command, args: c.args || [], werte: c.env || c.headers || {} }; }
  const l = [...t.matchAll(/"([^"]*)"|(\S+)/g)].map(m => m[1] ?? m[2]); return { befehl: l[0], args: l.slice(1) };
}
// ---------- Weitere Modelle ----------
const neuEinst = r => { Object.assign(s.einst, r); Object.assign(k.einst, r); k.geaendert(); };
function weitereModelle(z) {
  const e = s.einst, l = e.modelle || [];
  z.append(unter(tx('Weitere Modelle')), Object.assign(el('p', 'vor'), { textContent: tx('Jedes Gespräch kann ein anderes Modell nehmen: Wähle es unten im Chat neben dem Nachdenken. Bei Cloud-Modellen geht alles, was im Gespräch steht, an den Anbieter, auch Dateien, die das Modell liest.') }));
  for (const m of l) z.append(zeile(m.name, `${m.modell}, ${m.kontext.toLocaleString(LOKAL)} Tokens, ${m.cloud ? tx('Cloud') : tx('lokal')}${m.hat ? tx(', Schlüssel gespeichert') : ''}`, [knopf(tx('Ändern …'), () => modellDialog(m)), knopf(tx('Entfernen'), async () => { const r = await ruf('modellEntfernen', m.id); if (r) { neuEinst(r); zeig(); } })]));
  if (l.length) z.append(zeile(tx('Modell für neue Gespräche'), tx('Ändert sich auch, wenn du im Chat ein anderes wählst.'), auswahl([['strata', k.verb().server?.modell?.name || 'Qwen4'], ...l.map(m => [m.id, m.name])], e.standardModell, async v => { neuEinst(await ruf('einstSetzen', { standardModell: v })); }, tx('Modell für neue Gespräche'))));
  z.append(zeile(tx('Auf diesem PC suchen'), tx('Findet Modelle in Ollama, LM Studio, llama.cpp, Jan, KoboldCpp und vLLM.'), knopf(tx('Suchen'), () => { zu(); k.modellwahl(); })));
  z.append(zeile(tx('Modell hinzufügen'), tx('Ollama, LM Studio, llama.cpp oder ein eigener Server auf diesem PC, oder ein Cloud-Anbieter mit deinem Schlüssel.'), knopf(tx('Hinzufügen …'), () => modellDialog(null))));
}
async function modellDialog(m) {
  const vorlagen = await ruf('modellVorlagen'), d = k.dialog('modell', ''), f = el('form', 'formular'), h = el('h2'); h.textContent = m ? tx`${m.name} ändern` : tx('Modell hinzufügen');
  const hinweis = el('p', 'satz'), fehlt = el('p', 'fehlt'); fehlt.hidden = true;
  const vorlage = auswahl(vorlagen.map(v => [v.vorlage, v.name]), m ? 'eigen' : 'ollama', v => fuellen(vorlagen.find(x => x.vorlage === v)), tx('Vorlage'));
  const name = feld(tx('Name'), tx('Name in der Liste')), url = feld(tx('Adresse'), 'http://127.0.0.1:11434/v1'), art = auswahl([['chat', tx('OpenAI-kompatibel')], ['anthropic', 'Anthropic']], 'chat', () => {}, tx('Schnittstelle'));
  const schl = feld(tx('Schlüssel'), m?.hat ? tx('gespeichert, leer lassen zum Behalten') : tx('nur bei Cloud-Anbietern nötig'), 'password'), seite = el('button', 'link'); seite.type = 'button'; seite.hidden = true;
  const modell = feld(tx('Modell'), tx('z. B. qwen3:8b oder gpt-5')), liste = el('datalist'); liste.id = 'modellListe'; modell.setAttribute('list', 'modellListe');
  const abrufen = el('button', 'knopf'); abrufen.type = 'button'; abrufen.textContent = tx('Modelle abrufen');
  const kontext = feld(tx('Kontext in Tokens'), '128000', 'number'), ausgabe = feld(tx('Längste Antwort in Tokens'), tx('leer = Standard des Servers'), 'number');
  const bilder = schalter(true, () => {}, tx('Nimmt Bilder')), denken = schalter(false, () => {}, tx('Denkstufe mitschicken'));
  // Regler bis 1 Mio, eintippen bis 2 Mio; das Zahlenfeld bleibt versteckt die Quelle fuer Speichern
  const kbox = el('span', 'kbox'); kontext.hidden = true;
  const kneu = () => kbox.replaceChildren(regler({ wert: Number(kontext.value) || 131072, max: 1048576, maxEingabe: 2000000, aendern: v => { kontext.value = v; } }));
  const reihe = (t, ...x) => { const r = el('label', 'mreihe'); const b = el('span'); b.textContent = t; r.append(b, ...x); return r; };
  function fuellen(v) { if (!v) return; name.value = v.vorlage === 'eigen' ? '' : v.name; url.value = v.url; art.value = v.art; denken.ariaChecked = !!v.denken; seite.hidden = !v.seite; seite.textContent = tx`Schlüssel bei ${v.name} holen`; seite.onclick = () => ruf('seiteOeffnen', v.seite); satz(); }
  const satz = () => { let c = false; try { c = !['127.0.0.1', 'localhost', '[::1]'].includes(new URL(url.value).hostname); } catch {} hinweis.textContent = c ? tx('Cloud: Alles, was in Gesprächen mit diesem Modell steht, geht an diesen Anbieter. Er rechnet nach seinen Preisen ab.') : tx('Lokal: Das Programm muss laufen, bevor du schreibst. Nichts verlässt den PC.'); };
  url.oninput = satz;
  if (m) { name.value = m.name; url.value = m.url; art.value = m.art; modell.value = m.modell; kontext.value = m.kontext; ausgabe.value = m.ausgabe || ''; bilder.ariaChecked = m.bilder !== false; denken.ariaChecked = !!m.denken; satz(); } else { fuellen(vorlagen[0]); kontext.value = 32768; }
  abrufen.onclick = async () => {
    abrufen.disabled = true; abrufen.textContent = tx('Ruft ab …'); fehlt.hidden = true;
    try {
      const l = await ruf('modellAbrufen', { id: m?.id, art: art.value, url: url.value, schluessel: schl.value });
      liste.textContent = ''; for (const x of l) { const o = el('option'); o.value = x.id; if (x.kontext) o.dataset.kontext = x.kontext; liste.append(o); }
      if (!l.length) throw new Error(tx('Der Server nennt keine Modelle. Trag den Namen selbst ein.'));
      if (!modell.value) modell.value = l[0].id; const k1 = l.find(x => x.id === modell.value)?.kontext; if (k1 && !kontext.value) { kontext.value = k1; kneu(); }
      hinweis.textContent = tx`${l.length} Modelle gefunden. Wähle eins im Feld „Modell“.`; modell.focus();
    } catch (x) { fehlt.textContent = klar(x); fehlt.hidden = false; }
    abrufen.disabled = false; abrufen.textContent = tx('Modelle abrufen');
  };
  modell.onchange = () => { const o = [...liste.options].find(x => x.value === modell.value); if (o?.dataset.kontext) { kontext.value = o.dataset.kontext; kneu(); } };
  const zu = el('button', 'knopf'); zu.type = 'button'; zu.textContent = tx('Abbrechen'); zu.onclick = () => d.close();
  const los = el('button', 'knopf haupt'); los.textContent = tx('Speichern'); const kn = el('div', 'knoepfe'); kn.append(zu, los);
  f.append(...(m ? [] : [reihe(tx('Vorlage'), vorlage)]), reihe(tx('Name'), name), reihe(tx('Adresse'), url), reihe(tx('Schnittstelle'), art), reihe(tx('Schlüssel'), schl), seite, reihe(tx('Modell'), modell, abrufen), liste,
    reihe(tx('Kontext'), kbox, kontext), reihe(tx('Längste Antwort'), ausgabe), reihe(tx('Nimmt Bilder'), bilder), reihe(tx('Denkstufe mitschicken'), denken), hinweis, fehlt, kn);
  kneu(); d.append(h, f); (m ? modell : vorlage).focus();
  f.onsubmit = async x => {
    x.preventDefault(); fehlt.hidden = true; los.disabled = true;
    try {
      const r = await ruf('modellSpeichern', { id: m?.id, name: name.value, art: art.value, url: url.value, modell: modell.value, kontext: Number(kontext.value || 0), ausgabe: Number(ausgabe.value || 0), bilder: bilder.ariaChecked === 'true', denken: denken.ariaChecked === 'true', ...(schl.value ? { schluessel: schl.value } : {}) });
      neuEinst(r.einst); d.close(); melden(tx('Gespeichert. Du findest das Modell unten im Chat.'), true); neuLaden();
    } catch (y) { fehlt.textContent = klar(y); fehlt.hidden = false; }
    los.disabled = false;
  };
}
function pluginDialog(v) {
  const ziel = v.url || [v.befehl, ...(v.args || [])].filter(Boolean).map(x => /\s/.test(x) ? `"${x}"` : x).join(' '), felder = v.kopf ? [{ name: v.kopf, info: v.kopfInfo, muss: true }] : v.env || [];
  const d = k.dialog('plugin', tx`<h2>${v.name ? tx`${esc(v.name)} einrichten` : tx('Plugin hinzufügen')}</h2><p class="satz"></p><form><input class="feld" data-name aria-label="Name" placeholder="Name"><textarea class="feld" data-ziel rows="2" aria-label="Adresse, Befehl oder Konfiguration" placeholder="https://…  oder  npx -y paket  oder  JSON aus der Anleitung" spellcheck="false"></textarea><div class="schl"></div><button type="button" class="link">Schlüssel hinzufügen</button><p class="fehlt" hidden></p><div class="knoepfe"><button type="button" class="knopf" data-zu>Abbrechen</button><button class="knopf haupt">Verbinden</button></div></form>`);
  const n = d.querySelector('[data-name]'), z = d.querySelector('[data-ziel]'), f = d.querySelector('.fehlt'), sl = d.querySelector('.schl'), los = d.querySelector('.haupt'); n.value = v.name || ''; z.value = ziel;
  const satz = () => { const t = z.value.trim(); d.querySelector('.satz').textContent = !t ? tx('Füge ein, was in der Anleitung des Plugins steht.') : /^https?:/i.test(t) || /"url"/.test(t) ? tx('Der Dienst bekommt alles, was das Modell ihm schickt. Verlangt er eine Anmeldung, öffnet sich dein Browser.') : tx('Das startet ein fremdes Programm auf deinem PC. Beim ersten Mal wird es heruntergeladen.'); }; satz(); z.oninput = satz;
  const dazu = (x = {}) => { const r = el('div', 'reihe'), a = feld(tx('Name des Schlüssels'), tx('Name, z. B. API_KEY'), 'text', x.name || ''), b = feld(tx('Wert'), x.info || tx('Wert'), 'password'); b.dataset.muss = x.muss ? '1' : ''; r.append(a, b); sl.append(r); if (x.info) { const p = el('small'); p.textContent = x.info; sl.append(p); } return a; };
  felder.forEach(dazu); d.querySelector('.link').onclick = () => dazu().focus(); (v.name ? felder.length ? sl.querySelector('[type=password]') : los : n).focus();
  d.querySelector('form').onsubmit = async e => {
    e.preventDefault(); f.hidden = true; los.disabled = true; los.textContent = tx('Verbindet …');
    try {
      const w = verstehen(z.value), geheim = { ...(w.werte || {}) }; for (const r of sl.querySelectorAll('.reihe')) { const [a, b] = r.querySelectorAll('input'); if (b.dataset.muss && !b.value.trim()) { b.focus(); throw new Error(tx`Es fehlt: ${a.value}`); } if (a.value.trim() && b.value) geheim[a.value.trim()] = b.value.trim(); }
      await ruf('mcpNeu', { name: n.value.trim() || w.name || (w.url ? new URL(w.url).hostname.replace(/^(mcp|www)\./, '').split('.')[0] : w.befehl), url: w.url, befehl: w.befehl, args: w.args, [w.url ? 'headers' : 'env']: geheim }); d.close(); melden(tx('Verbunden. Das Modell kann das Plugin ab jetzt benutzen.'), true);
    } catch (x) { f.textContent = klar(x); f.hidden = false; } los.disabled = false; los.textContent = tx('Verbinden'); neuLaden();
  };
}

// ---------- Auf und zu ----------
function zeig() { const z = $('#einstInhalt'); z.textContent = ''; BAU[seite](z); $('#einstNav').querySelectorAll('[data-s]').forEach(b => { b.classList.toggle('an', b.dataset.s === seite); b.ariaCurrent = b.dataset.s === seite ? 'page' : null; }); }
async function neuLaden() { s = await ruf('einstellungen', k.chat()?.id); const r = $('#einstRoll'), o = r.scrollTop; zeig(); r.scrollTop = o; }
export const offen = () => !$('#einst').hidden;
export async function auf(welche) {
  s = await ruf('einstellungen', k.chat()?.id); if (BAU[welche]) seite = welche; $('#einst').hidden = false; $('#einstRoll').scrollTop = 0; zeig(); $('#einstNav .an')?.focus();
}
export function zu() { $('#einst').hidden = true; $('#text').focus(); }
export function bereit(kontext) {
  k = kontext; const n = $('#einstNav');
  for (const [id, t] of SEITEN) { const b = el('button'); b.dataset.s = id; b.textContent = id === 'verbindungen' && !k.eigen ? 'Browser' : t; b.onclick = () => { seite = id; $('#einstRoll').scrollTop = 0; zeig(); }; n.append(b); }
  $('#einstZu').onclick = zu;
  // Der Stand von Plugins und Modell aendert sich von selbst. Nicht neu malen, solange jemand tippt.
  const frisch = () => { if (offen() && !$('#einstInhalt').contains(document.activeElement?.closest('input:not([type=radio]), textarea, select'))) neuLaden(); };
  window.qwen.bei('reparatur', r => { if (r.oeffnen) auf('reparatur'); else if (offen() && seite === 'reparatur') { const z = $('#einstInhalt'); if (z) reparaturZeigen(z, r); } if (r.zeigen && !r.laeuft) { if (offen() && seite === 'reparatur') ruf('reparaturGesehen'); else k.reparaturMelden?.(r); } });
  ruf('reparaturStand').then(r => { if (r.zeigen && !r.laeuft) k.reparaturMelden?.(r); });      // gefunden, bevor das Fenster da war
  window.qwen.bei('erweitert', () => { if (['plugins', 'skills'].includes(seite)) frisch(); }); window.qwen.bei('verbindungen', () => { if (['modell', 'verbindungen'].includes(seite)) setTimeout(frisch, 50); }); window.qwen.bei('update', u => { if (offen() && seite === 'info') { Object.assign(s.update, u); zeig(); } });
}
