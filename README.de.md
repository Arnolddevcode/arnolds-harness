<p align="center"><img src="images/banner-1.6.6-de.png" alt="Arnolds Harness 1.6.6. Filme mit echtem Licht. Läuft komplett auf deinem PC."></p>

<p align="center">
<a href="https://github.com/Arnolddevcode/arnolds-harness/releases/latest"><img src="https://img.shields.io/github/v/release/Arnolddevcode/arnolds-harness?label=Version&color=f2b84b&labelColor=14232a" alt="Version"></a>
<img src="https://img.shields.io/badge/Windows-11-f2b84b?labelColor=14232a" alt="Windows 11">
<a href="LICENSE"><img src="https://img.shields.io/badge/Lizenz-MIT-f2b84b?labelColor=14232a" alt="Lizenz MIT"></a>
</p>

<p align="center"><b><a href="https://github.com/Arnolddevcode/arnolds-harness/releases/latest/download/Arnolds-Harness-Setup.exe">Setup herunterladen</a></b> &nbsp;|&nbsp; <a href="README.md">English</a></p>

<h1 align="center">Arnolds Harness: kostenloser lokaler KI-Agent für Windows</h1>

<h3 align="center">Dein eigener KI-Agent. Auf deiner eigenen Grafikkarte.<br>Kein Abo, kein Konto, kein Nachrichtenlimit.</h3>

<p align="center">Ein quelloffener Agent-Harness für Qwen4 und andere lokale Sprachmodelle. Er läuft ab 8 GB Grafikspeicher. Mehr siehst du auf der <a href="https://arnolddevcode.github.io/arnolds-harness/de/">Webseite</a>, und hier steht, <a href="https://arnolddevcode.github.io/arnolds-harness/de/qwen4-8gb-vram/">wie Qwen4 35B mit 8 GB läuft</a>.</p>

<p align="center"><img src="images/scenes.gif" alt="Vier animierte 3D-Szenen: Leuchtturm bei Sonnenuntergang, Café im Regen, Straße mit Häusern und Bergbahnhof im Schnee"></p>

<p align="center"><b>Je ein Auftrag. Gebaut von einem lokalen Modell auf einem Laptop mit 8 GB Grafikspeicher.</b><br>Das Café dauerte 33 Minuten, der Bahnhof 46. Beide nutzen den 3D-Baukasten aus 1.6.0: Er vermisst die Szene und sagt dem Modell, was schwebt, verdeckt oder abgeschnitten ist.</p>

## Neu in 1.6.6: Filme mit echtem Licht

Gib dem Modell ein Video als Vorlage und deine eigenen 3D-Modelle und sag, dass es realistisch aussehen soll. Die App misst die Vorlage aus, das Modell schreibt ein kurzes Drehbuch mit Orten, Tageszeit, Wetter und Kamera, und [Blender](https://www.blender.org) rechnet den Film auf deiner Grafikkarte.

<p align="center"><img src="images/film-real.gif" width="62%" alt="Zwei Autos in einem brennenden Feld, einem leeren Raum, auf einer Wiese im Abendrot, auf einem Steg, in einem gelben Flur und in einer Höhle mit Lava, die Scheinwerfer blinken im Takt"></p>

<p align="center"><b>Vom lokalen Modell allein geschrieben, in 75 Minuten auf demselben Laptop mit 8 GB.</b><br>33 davon brauchte das Ausmessen der Vorlage. Das dauert jetzt rund 15 Minuten.<br><sub>Zu sehen sind Ausschnitte ohne die Einblendungen. Die 3D-Modelle der Autos waren gegeben, die Choreografie folgt einem vorhandenen TikTok-Edit. Nur den letzten Schritt, das Zusammensetzen der fertigen Bilder, haben wir gestartet.</sub></p>

| | Was die App tut, damit ein kleines Modell das schafft |
|---|---|
| **13 Orte** | Straße, Stadt, Dorf, Wald, Feld, Berge, Wüste, Raum, Flur, Halle, Höhle, Meer und Bühne, mit Tageszeit und Wetter |
| **Bereitet deine Modelle vor** | Findet bei einem Auto Vorderseite, Räder und Lampen, baut fehlende Räder ein und stellt Belichtung und Kamera selbst ein |
| **Prüft vor dem Rechnen** | Schiefe Räder, verstellte Sicht, vertauschte Namen, Schriften übereinander. Ein schnelles Probebild jeder Szene bekommt eine Note |

Du brauchst Blender ab Version 4.2. Das Rechnen dauert: 24 Sekunden Film brauchten rund 23 Minuten.

**Auch der 3D-Baukasten prüft ehrlicher.** Er trennt jetzt, was sicher falsch ist, von dem, was man sich nur ansehen sollte, sagt, was die Sicht versperrt, und macht nach zwei erfolglosen Versuchen weiter, statt sich festzubeißen. Dieses Straßencafé hat das Modell in 23 Minuten aus einem Auftrag gebaut:

<p align="center"><img src="images/cafe-street.jpg" width="640" alt="Ein Straßencafé am Abend mit leuchtender Laterne, Tafel, Tischen, einem Fahrrad an der Wand und einer Katze auf einer Steinmauer"></p>

Vieles davon kam von Leuten, die genau hingesehen haben: Danke an [Harness Lens](https://huggingface.co/spaces/harness-hub/harness-lens) und an nootxlm und capitaharlock im [Hugging-Face-Forum](https://discuss.huggingface.co/t/194893).

## Seit 1.6.5: Er baut Video-Edits nach

Gib dem Modell ein Video als Vorlage und sag, was anders sein soll, zum Beispiel ein anderes Auto. Die App misst die Vorlage aus und gibt dem Modell fertige Bausteine. Das Modell setzt sie zusammen, vergleicht sein Ergebnis in Zahlen mit der Vorlage und nimmt das fertige MP4 auf.

<p align="center"><img src="images/edit.gif" width="43%" alt="Weiße Strichzeichnung eines VW Passat: Ein Messring zeichnet sich um das Logo, die Karosserie schwebt über dem Fahrwerk, ein Motor läuft, und am Ende taucht das Bild ins Logo ein"> <img src="images/comic.gif" width="54%" alt="VW Passat im Comic-Stil, der im Takt vor drehenden Strahlen wippt, umkreist von Lenkrad, Warndreieck und Blitz"></p>

<p align="center"><b>Beide Edits hat das lokale Modell auf demselben Laptop mit 8 GB gebaut.</b><br>Links: Die erste ganze Fassung dauerte rund 30 Minuten. Motor und Schluss kamen nach kurzen Nachfragen dazu, etwa 10 und 6 Minuten. Rechts: 7 Minuten.<br><sub>Das Ausmessen einer neuen Vorlage kommt dazu, rund 10 Minuten, einmal je Video. Das 3D-Modell des Autos war gegeben. Die Choreografie folgt vorhandenen TikTok-Edits, der linke stammt von @gerxmmvp.</sub></p>

**Der Motor läuft wirklich.** Kolben, Kurbelwelle, Ventile und Drosselklappen bewegen sich zusammen, aus einer einzigen Codezeile. Das Modell wählt nur Bauart, Zylinderzahl und Zeiten.

<p align="center"><img src="images/engine.gif" width="640" alt="Schnittzeichnung eines laufenden Vierzylinders, daneben vier Drosselklappen, eine Kurve mit wanderndem Punkt und ein Balken, der sich füllt"></p>

| | Was die App tut, damit ein kleines Modell das schafft |
|---|---|
| **Misst die Vorlage aus** | Schnitte, Kamerafahrten, Takt, Farben und zu den Dingen im Bild Ort, Größe, Anfang und Ende. Auch schnelle Zooms, Messringe und Endlosschleifen erkennt sie |
| **Gibt fertige Bausteine** | Räume mit fahrender Kamera, laufende Motoren, Ringe, Kurven, kreisende Symbole, Maßlinien, Zooms. Zwei Baukästen: weiße Strichzeichnung und bunter Comic-Stil |
| **Baut in Etappen** | Szene für Szene, und jede bekommt eine Note, bevor die nächste beginnt |
| **Verbessert auf einen Satz hin** | „Im Intro fehlt der Ring“ genügt. Die App vergleicht den Edit selbst mit der Vorlage und nennt die genaue Zeile |

Die Note sagt, wie gut die gemessenen Werte passen, nicht wie schön das Ergebnis ist. Erprobt ist das bisher an zwei Vorlagen, und kleine Beschriftungen und Verbindungslinien fehlen noch manchmal.

## Das baut er

**Spiele, die er selbst schreibt und testet.** Breakout mit fünf verschiedenen Figuren und Minigolf mit fünf Bahnen, jeweils eine einzige HTML-Datei. In der Aufnahme spielt ein Skript.

![Zwei Level eines Breakout-Spiels und eine Minigolfbahn mit drehendem Balken, auf der der Ball mit einem Schlag ins Loch rollt](images/games.gif)

**Filme und Werbung als fertige Videos.** Ein animierter Blender-Clip und ein Werbespot für eine App, gebaut mit dem Video- und dem Blender-Baukasten der App.

![Zwei Zeichentrickfiguren begrüßen sich im Park, daneben Werbung für eine Vokabel-App](images/videos.gif)

**Derselbe Auftrag, eine Version Unterschied.** Links 1.5.6, rechts 1.6.0 mit Prüfrunden, wie sie jetzt Ultracode macht.

![Links eine Straße mit einfachen, klotzigen Häusern und flachem Gras, rechts eine Straße mit genaueren Häusern, Autos, Menschen und dichtem Gras](images/before-after.png)

## Schnell auf Hardware, die du schon hast

Beide Seiten laufen im echten Tempo, gemessen auf einem Laptop mit RTX 5060:

![1.5.6 schreibt Code mit 38 Tokens pro Sekunde, 1.6.0 mit 102](images/speed.gif)

| | Gemessen auf dem Laptop mit RTX 5060 (8 GB Grafikspeicher, 24 GB RAM) |
|---|---|
| **2,7-mal** | so schnell beim Schreiben wie Version 1.5.6 (38 auf 102 Tokens pro Sekunde). Ein Teil davon kommt daher, dass eine CPU-Bremse in Windows gelöst wurde |
| **314.857 Tokens** | am Stück gelesen, mit 512K Kontext. Alle drei versteckten Angaben gefunden |
| **95 von 100 Punkten** | in unserem eigenen Test mit Prüflisten: zwei Spiele, zwei 3D-Szenen und ein Dienstplaner. Claude Sonnet kam auf 100, und seine Szenen sehen noch besser aus. Ein Lauf je Aufgabe |
| **Modellstart** | Rund 25 statt 35 Sekunden auf dem Laptop mit RTX 5060 und 128K Kontext, gemessen ab dem zweiten Start. Nach einem Update oder einer geänderten Einstellung nimmt die App einmal den gründlichen Weg, etwa 30 Sekunden |
| **0** | Gespräche gehen an einen KI-Anbieter, außer du wählst selbst ein Cloud-Modell |

## Was es ist

Arnolds Harness liest und ändert Dateien, führt Befehle aus, sucht im Web, surft im eingebauten Browser, bedient Maus und Tastatur und sieht sich Bilder und Videos an. Das Sprachmodell rechnet dabei auf deiner eigenen Grafikkarte. Du brauchst kein Konto und keinen KI-Anbieter. Wenn du willst, nimmst du auch andere Modelle, lokal oder aus der Cloud. Die App spricht Deutsch und Englisch und fragt beim ersten Start danach.

<p align="center"><img src="images/approval.png" width="640" alt="Das Modell hat einem kleinen Spiel eine Pause-Taste gegeben und fragt vor einem Befehl"></p>

## Was er kann

| Bereich | Das geht |
|---|---|
| **Dateien und Befehle** | Projekte lesen, ändern und testen. Von geänderten Dateien legt er vorher eine Sicherung an |
| **Ultracode** | Ein Schalter für große, schwere Aufgaben: Er denkt in mehreren Runden nach, geht dann deinen Auftrag Punkt für Punkt am fertigen Ergebnis durch und bessert nach, in bis zu drei Runden. Dauert deutlich länger |
| **Fachwissen dabei** | Mitgelieferte Anleitungen für 3D-Szenen, Webseiten, Videos, Video-Edits, Blender-Clips und nachgebaute Bilder. Die App wählt die passende selbst |
| **Baut Bilder nach** | Gib ihm ein Foto oder einen Screenshot, und er baut es in HTML, Three.js oder Blender nach. Er misst Lage, Größe und Farbe jedes Gegenstands, berechnet daraus die Kamera und vergleicht sein Ergebnis in Zahlen mit dem Original. Heraus kommt eine selbst gebaute Szene, kein Foto |
| **Baut Video-Edits nach** | Misst ein Video aus und baut es mit deinem eigenen Auto, Logo, Text oder Produkt nach, auf Wunsch mit der Musik der Vorlage. Siehe [Seit 1.6.5](#seit-165-er-baut-video-edits-nach) |
| **Realistische Filme** | Baut eine Vorlage mit deinen eigenen 3D-Modellen an realistischen Orten nach, gerechnet mit Blender. Siehe [Neu in 1.6.6](#neu-in-166-filme-mit-echtem-licht) |
| **Sieht sich Videos an** | Zieh ein Video hinein oder nenn eine Datei: Das Modell bekommt die Bilder mit genauen Zeiten und kann es beschreiben, prüfen oder vergleichen |
| **Misst Bilder aus** | Zerlegt ein Bild in Flächen, Linien und Texte, schätzt die Tiefe und zeichnet Umrisse nach. Alles auf deinem PC |
| **Macht Videos** | Werbung, Erklärvideos, Trailer und Hochkant-Clips als fertiges MP4 mit Musik. Er baut die Szenen selbst, nimmt sie Bild für Bild auf, sieht sich das Ergebnis an und bessert nach. Ein Video von 20 bis 30 Sekunden dauerte auf einem Laptop mit RTX 5060 etwa 15 bis 25 Minuten |
| **Animierte Blender-Clips** | Kurzfilme mit Figuren, die laufen, schauen, greifen und springen, mit Kamerafahrt, Licht und fertigem MP4. Dafür muss [Blender](https://www.blender.org) installiert sein. Während Blender rendert, entlädt sich das Modell |
| **Eingebauter Browser** | Ein Browser rechts neben dem Chat (Strg+B). Dort öffnet, liest, klickt und füllt das Modell Seiten. Anmeldungen bleiben, in einem eigenen Profil |
| **Dein eigener Browser** | Edge, Chrome, Brave, Opera, Vivaldi und Firefox über die mitgelieferte [Erweiterung](#die-browser-erweiterung), für Seiten mit deinen eigenen Anmeldungen |
| **PC-Steuerung** | Bildschirmfotos, Maus und Tastatur für jedes Programm, etwa Paint, WhatsApp oder die Windows-Einstellungen. [Esc beendet es](#pc-steuerung) |
| **Modell entladen** | Für Blender, Spiele oder andere schwere Programme entlädt sich das Modell aus Grafikkarte und RAM, lässt die Aufgabe laufen und lädt sich danach wieder |
| **Für diesen PC optimieren** | Ein Knopf probiert verschiedene Engine-Einstellungen aus, misst das Tempo und behält die schnellste. Dauert 5 bis 12 Minuten |
| **Prüfen und reparieren** | Prüft App-Dateien, Einstellungen, Gespräche, Updates, Dienste, Engine und Modell-Server. Läuft nach jedem Start von selbst und behebt Harmloses gleich, oder von Hand mit `/reparieren` |
| **Modelle** | Ab Werk Arnold Fast, Standard oder Quality auf deiner Grafikkarte, alle auf Basis von Qwen4-35B-A3B. Dazu Ollama, LM Studio, llama.cpp, ein eigener Server, oder OpenAI, Anthropic und OpenRouter mit eigenem Schlüssel |
| **Findet, was du schon hast** | Beim ersten Start sucht er auf deinem PC nach Modellen in Ollama, LM Studio, llama.cpp, Jan, KoboldCpp und vLLM und bietet sie an. Er fragt nur Adressen auf diesem PC und ändert nichts |
| **Kontextfenster** | Regler von 8K bis 1 Million Tokens, soweit das Modell es kann. Klick auf die Zahl, um sie selbst einzutippen. Mit weniger als 40 GB RAM startet das lokale Modell für mehr Tempo mit 128K und wächst in Stufen, sobald ein Gespräch mehr braucht. Nach einigen ruhigen Minuten geht es von selbst auf die schnelle kleine Größe zurück. Ein langes Gespräch belegt RAM: rund 2,6 GB bei 256K, 5,2 GB bei 512K und 10,3 GB bei 1 Million. Getestet mit 24 GB RAM und 8 GB Grafikspeicher: 512K läuft, 1 Million passt nicht, dann lädt die App von selbst mit 512K |
| **Anhänge** | Bilder, PDF, Word, Excel, PowerPoint, Text und E-Mails aus deinem Postfach (nur lesend) |
| **Skills** | Fertige Anleitungen von skills.sh und GitHub. Er sucht und installiert sie auf Wunsch selbst |
| **Plugins** | Dienste und Programme über den offenen Standard MCP |
| **Anweisungen** | Eigene Regeln in `Acode.md`, für alles oder je Projekt. `AGENTS.md` liest er mit |
| **Websuche** | Exa ohne Anmeldung, oder Brave, Tavily, Google und SearXNG mit eigenem Zugang |
| **Denkstufen** | Low bis Max. Bei **Auto**, dem Standard, wählt Qwen die Stufe für jede Nachricht selbst (etwa 1 s) und geht nach drei fehlgeschlagenen Schritten hintereinander eine Stufe höher, bis Max |
| **Erweiterte Einstellungen** | Engine, Modellfassung, VRAM-Reserve, KV-Cache, Bildleser und mehr, für alle, die gern schrauben |

![Die Denkstufen von Aus bis Max, darunter der Schalter für Ultracode](images/ultracode.png)

![Die Einstellungen mit zwei verbundenen Plugins](images/plugins.png)

## Wie viel er allein darf

| Stufe | Ohne Nachfrage | Fragt dich |
|---|---|---|
| **Alles fragen** | lesen und suchen | vor jeder Änderung, jedem Befehl und jeder Webseite |
| **Mittel** | Dateien im Projekt ändern | bei Befehlen, neuen Webseiten und beim Löschen |
| **LAuto** | was das Modell selbst als harmlos einstuft | beim Rest, und immer beim Löschen mehrerer Dinge |
| **Onlydel** | fast alles | wenn ein Befehl mehrere Dinge löscht |

> [!WARNING]
> **In Onlydel kann der Agent fast alles auf deinem PC tun, ohne zu fragen:** Dateien überschreiben, einzeln löschen, Programme ausführen und Daten ins Internet schicken. Als letzte Sicherung hält ihn das Löschen mehrerer Dinge an. Diese Prüfung erkennt nicht jeden Weg. Sichere wichtige Dateien, bevor du die Stufe einschaltest.

Nachfragen kommen in jeder Stufe auch beim Kaufen, Senden und Löschen auf Webseiten (Ausnahme: in Onlydel nicht auf Seiten, die auf deinem eigenen PC laufen, damit er selbst gebaute Formulare testen kann), bei Dateien mit Zugangsdaten und vor dem Installieren von Skills und Plugins. Bevor er Maus und Tastatur übernimmt, fragt er einmal pro Gespräch (nicht in Onlydel).

## Was du brauchst

| | Mindestens | Getestet mit |
|---|---|---|
| **System** | Windows 11 | Windows 11 |
| **Grafikkarte** | NVIDIA RTX oder AMD Radeon RX 6000, 7000, 9000 mit 8 GB | RTX 5060 Laptop, 8 GB |
| **RAM** | 24 GB | 24 GB |
| **Platz** | 52 bis 64 GB frei, je nach Modell | |
| **Download** | 36 bis 44 GB, einmalig | |

Die App erkennt deine Hardware und schlägt eins von drei Modellen vor. Alle drei sind Qwen4-35B-A3B, nur verschieden stark verkleinert:

| Modell | Fassung | Größe | Grafikkarte | Zum Beispiel |
|---|---|---|---|---|
| **Arnold Fast** | IQ2_S | 13,4 GB | 8 bis 12 GB | RTX 5060, RTX 4070 |
| **Arnold Standard** | Q3_K_XXS | 14,5 GB | ab 16 GB | RTX 5080, RX 9070 (XT) |
| **Arnold Quality** | Q4_K_S | 20,9 GB | ab 24 GB | RTX 4090, RX 7900 XTX |

Zwei weitere Fassungen stehen unter „Erweitert“. Vom Entwickler getestet ist bisher nur Arnold Fast.

**Tempo auf der RTX 5060 Laptop (8 GB, 24 GB RAM, 128K Kontext, optimiert):** Code etwa 105 bis 135 Tokens pro Sekunde, deutscher Text 90 bis 105. Ist der RAM mit anderen Programmen voll, wird es deutlich langsamer. Bremst Windows deine CPU, zeigt die App das an und bietet an, die Bremse zu lösen.

**AMD:** Download und Installation der Engine sind geprüft, der Betrieb auf einer Radeon noch nicht. Rückmeldungen sind willkommen.

## Installieren

1. [Setup herunterladen](https://github.com/Arnolddevcode/arnolds-harness/releases/latest/download/Arnolds-Harness-Setup.exe) und öffnen. Windows warnt, weil das Programm nicht mit einem gekauften Zertifikat signiert ist: „Weitere Informationen“, dann „Trotzdem ausführen“.
2. Wähle deine Sprache. Danach schlägt die App ein Modell vor, ein Klick lädt alles.
3. Während des Downloads bietet sie an, deinen eigenen Browser zu verbinden. Das kannst du überspringen: Der eingebaute Browser geht sofort.
4. Ist das Modell geladen, starte einmal **Einstellungen > Modell > Für diesen PC optimieren**. Die beste Zahl an CPU-Kernen ist auf jedem PC anders.

Updates kommen von allein. Sie sind unterschrieben und werden vor dem Einspielen geprüft. Die App fragt zuerst dieses Projekt. Die zwei Ersatzadressen in `aktualisierung.json` gehören zu `LoewolfERSTELLER`, dem früheren Namen dieses GitHub-Kontos. Ein Update von dort muss dieselbe Unterschrift bestehen.

### Wenn etwas nicht geht

**Einstellungen > Reparatur** zeigt, was nicht stimmt, und behebt es auf Wunsch. **Bericht kopieren** gibt dir einen Text ohne deinen Namen, den du in ein Issue einfügen kannst.

Virenscanner wie Bitdefender entfernen manchmal Teile der App, weil das Setup kein gekauftes Zertifikat hat. Die App sagt dir dann, um welche Ordner es geht. An deinem Virenscanner ändert sie nie etwas: Stell die Dateien dort selbst aus der Quarantäne wieder her und lege für diese Ordner eine Ausnahme an. Findet Version 1.5.6 oder älter keine Updates mehr? Dann lade einmal das [neueste Setup](https://github.com/Arnolddevcode/arnolds-harness/releases/latest) und installiere es über die alte Version. Gespräche, Einstellungen und das Modell bleiben erhalten.

## PC-Steuerung

Ein- und ausschalten mit **PC-Steuerung** links unten in der App. Während das Modell arbeitet, geht das App-Fenster aus dem Weg, und eine Leiste oben am Bildschirm zeigt, was es gerade tut.

| Frage | Antwort |
|---|---|
| Wie halte ich es an? | **Esc** drücken, oder **Strg+Alt+Ende**. Maus und Tastatur gehören sofort wieder dir |
| Was sieht es? | Bildschirmfotos, während eine Aufgabe läuft, dazwischen nichts |
| Tippt es Passwörter? | Nein. Passwörter und PINs tippst nur du |
| Wie geht das? | Ein kleines Hilfsprogramm (`hand\hand.exe`) bewegt die Maus und drückt Tasten. Die Bildschirmfotos macht die App selbst |
| Warum ist es jetzt schneller? | Das Modell plant zuerst und schickt dann eine ganze Liste von Schritten auf einmal (klicken, ziehen, tippen), statt vor jedem Klick zu denken. Längere Aufgaben übernimmt ein schneller Ausführer, der weniger denkt. Knöpfe in normalen Windows-Programmen (Paint, Explorer, Einstellungen) klickt es über ihren Namen, darum sitzt der Klick genau, auch wenn vorher ein Menü aufging |
| Kann ich den Planer abschalten? | Ja: **Planer und Ausführer** in den Einstellungen unter PC-Steuerung |

## Die Browser-Erweiterung

Nötig ist sie nur, wenn das Modell Seiten mit deinen eigenen Anmeldungen bedienen soll. Für alles andere gibt es den eingebauten Browser. Sie läuft in Edge, Chrome, Brave, Opera, Vivaldi und Firefox. Sie steckt im Setup. Einschalten musst du sie einmal selbst, weil Browser das keinem Programm erlauben:

1. In der App links unten auf **Erweiterung** klicken und deinen Browser wählen. **Öffnen** kopiert die Adresse seiner Erweiterungsseite: einfügen, Enter.
2. Den **Entwicklermodus** einschalten und eingeschaltet lassen.
3. Auf **Entpackte Erweiterung laden** klicken und den Ordner wählen, dessen Pfad die App dir kopiert.

**Firefox:** die Datei als temporäres Add-on laden, dann in den Einstellungen der Erweiterung den Kopplungscode aus der App eintragen. Temporäre Add-ons vergisst Firefox beim Beenden, bis die Erweiterung von Mozilla signiert ist.

| Frage | Antwort |
|---|---|
| Welche Tabs sieht das Modell? | Nur die, die es selbst geöffnet hat, und die, die du mit dem Symbol der Erweiterung freigibst |
| Wohin gehen die Daten? | An die App auf demselben PC (`127.0.0.1`) |
| Tippt es Passwörter? | Nein. Passwortfelder füllst nur du aus |

## Was deinen PC verlässt

Das Modell rechnet lokal. Wählst du ein Cloud-Modell (OpenAI, Anthropic, OpenRouter), gehen deine Gespräche an diesen Anbieter, und die App weist darauf hin. Sonst gehen ins Internet nur Websuchen (ab Werk an Exa), aufgerufene Webseiten, Daten an Plugins, die du verbindest, Befehle mit Internetzugriff und die Suche nach Updates. Passwörter und Schlüssel speichert die App verschlüsselt über Windows.

## Aus dem Quellcode starten

Du brauchst [Node.js](https://nodejs.org) ab Version 22.

```powershell
git clone https://github.com/Arnolddevcode/arnolds-harness
cd arnolds-harness\app
npm install
npm start
```

`npm test` prüft Modellauswahl, Updates, Freigaben, Skills, Plugins, erweiterte Einstellungen, das Ausmessen von Videos und Übersetzungen. `npm run setup` baut das Setup. Das Tiefenmodell für Bilder (42 MB) kommt nur mit dem Setup. Ohne es geht alles andere.

| Ordner | Inhalt |
|---|---|
| `app\main.mjs`, `app\kern` | Agent, Werkzeuge, Freigaben, Plugins, Updates |
| `app\kern\anleitungen` | Mitgelieferte Anleitungen und Baukästen. `edit\raumfilm.js` zeichnet Edits mit fahrender Kamera, `edit\flachfilm.js` Comic-Edits |
| `app\ui` | Oberfläche, ohne Framework |
| `app\ui\en.js`, `app\kern\en.mjs` | Englische Texte. Der deutsche Text im Code ist der Schlüssel |
| `app\kern\anbieter.mjs`, `app\kern\fremd.mjs` | Andere Modelle (OpenAI-kompatibel und Anthropic) |
| `app\kern\innenbrowser.mjs` | Eingebauter Browser |
| `app\kern\computer.mjs`, `hand` | PC-Steuerung. `hand\hand.cs` baut der C#-Compiler, der bei Windows dabei ist |
| `browser-erweiterung` | Erweiterung für Chromium-Browser. `firefox.mjs` baut die Firefox-Fassung |
| `claude_lokal_hook.py` | Regeln fürs Löschen in LAuto und Onlydel |
| `werkzeuge` | Bildschirmfotos und Bildvergleich |
| `update` | Setup bauen, unterschreiben, veröffentlichen |

Im Code heißt die App an manchen Stellen noch „Qwen Lokal“, ihr Name bis Version 1.1.0. Das bleibt so, damit alte Installationen weiter Updates bekommen.

## Mitmachen

Fehler und Ideen gern als [Issue](https://github.com/Arnolddevcode/arnolds-harness/issues). Bei Fehlern helfen Grafikkarte, RAM und die Version aus „Info und Updates“.

## Lizenz und Bausteine

Arnolds Harness steht unter der [MIT-Lizenz](LICENSE). Gebaut von [Arnolddev](https://github.com/Arnolddevcode) zusammen mit [Claude](https://claude.com/claude-code).

| Baustein | Lizenz | |
|---|---|---|
| [Strata](https://github.com/Niko1221/Strata) | MIT | Engine, wird beim Einrichten geladen |
| [Qwen4-35B-A3B von ISTA-DASLab](https://huggingface.co/ISTA-DASLab/Qwen4-35B-A3B-GSQ-RCO-GGUF) | Apache 2.0 | Modell, wird beim Einrichten geladen |
| [Electron](https://www.electronjs.org) | MIT | App-Gerüst |
| [MCP SDK](https://github.com/modelcontextprotocol/typescript-sdk), [ImapFlow](https://imapflow.com), [mailparser](https://nodemailer.com/extras/mailparser), [ws](https://github.com/websockets/ws) | MIT | Plugins, E-Mail, Verbindung zum Browser |
| [PDF.js](https://mozilla.github.io/pdf.js/) | Apache 2.0 | PDF lesen |
| [three.js](https://threejs.org) | MIT | 3D-Zeichnung in den Baukästen |
| [Depth Anything V2 Small](https://github.com/DepthAnything/Depth-Anything-V2) | Apache 2.0 | Tiefe in Bildern, liegt im Setup |
| [ONNX Runtime Web](https://github.com/microsoft/onnxruntime) | MIT | Rechnet das Tiefenmodell |

Volkswagen, VW und Passat sind Marken ihres Inhabers. Die Edits auf dieser Seite sind Fan-Beispiele und haben nichts mit Volkswagen zu tun.
