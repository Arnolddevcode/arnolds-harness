# Arnolds Harness

Ein KI-Agent, der komplett auf deinem eigenen Windows-PC läuft: Dateien, Befehle, Web, Bilder. Ohne Konto, ohne KI-Anbieter.

Hieß bis Version 1.1.0 „Qwen Lokal“. Wer das schon hat, bekommt das Update von allein.

**[Setup herunterladen](https://github.com/LoewolfERSTELLER/arnolds-harness/releases/latest/download/Arnolds-Harness-Setup.exe)**

## Was er kann
- Dateien lesen und ändern, Befehle ausführen, im Web suchen, Edge bedienen, Bilder ansehen. Vier Stufen legen fest, wann er dich fragt
- **Skills:** fertige Anleitungen von skills.sh und GitHub, er sucht und installiert sie auf Wunsch selbst
- **Plugins:** Dienste und Programme über MCP
- **Anhängen:** Bilder, PDF, Word, Excel, PowerPoint, Text und E-Mails aus deinem Postfach (nur lesend)
- **Anweisungen:** `Acode.md` für alles oder je Projekt, `AGENTS.md` wird mitgelesen
- **Websuche:** Exa ohne Anmeldung, oder Brave, Tavily, Google und SearXNG mit eigenem Zugang

Das Modell rechnet auf deinem PC. Ins Internet gehen nur Websuchen, Seitenaufrufe und das, was er an Plugins schickt, die du verbindest.

## Was du brauchst
- Windows 11
- NVIDIA-Karte oder AMD Radeon RX 6000, 7000 oder 9000. Getestet ist 8 GB Grafikspeicher mit 24 GB RAM; für 16-GB-Karten schlägt die App ein besseres Modell vor
- rund 55 GB freien Platz und eine gute Internetverbindung (einmalig rund 37 GB Download)
- einen aktuellen Grafiktreiber

## So geht es
1. Setup öffnen. Windows warnt, weil das Programm nicht mit einem gekauften Zertifikat signiert ist: „Weitere Informationen“, dann „Trotzdem ausführen“.
2. Die App erkennt deine Karte und schlägt ein passendes Modell vor. Ein Klick lädt alles.
3. Updates kommen von allein. Sie sind unterschrieben und werden vor dem Einspielen geprüft.

**AMD:** Download und Installation der AMD-Engine sind geprüft, der Betrieb auf einer Radeon noch nicht.

## Woher die Teile kommen
- Engine: [Strata](https://github.com/Niko1221/Strata) (MIT), wird beim Einrichten von dort geladen
- Modell: Qwen4-35B-A3B in der Fassung von [ISTA-DASLab](https://huggingface.co/ISTA-DASLab/Qwen4-35B-A3B-GSQ-RCO-GGUF) (Apache 2.0), wird von Hugging Face geladen
