"""PreToolUse-Hook fuer claude-lokal (Modi Onlydel und LAuto).

Onlydel: alles erlaubt, ausser Loeschen von MEHREREN Dingen (dann fragt Claude Code nach).
LAuto:   einfache Faelle per Regel; sonst bewertet das lokale Modell selbst, ob nachgefragt werden soll.
         Mehrfach-Loeschen fragt immer.
Der Modus kommt aus der Umgebungsvariable CLAUDE_LOKAL_MODUS (setzt claude_lokal.ps1).
Ausgabe: JSON fuer Claude Code (permissionDecision allow/ask). Bei jedem Fehler: ask (sicher).
"""
import json, os, re, sys, urllib.request

MODUS = os.environ.get("CLAUDE_LOKAL_MODUS", "onlydel").lower()
PORT = os.environ.get("QWEN_PORT", "8080")
LOG = os.path.join(os.path.dirname(os.path.abspath(__file__)), "logs", "hook.log")

DEL_VERBS = r"(?:rm|rmdir|del|erase|rd|unlink|shred|Remove-Item|ri|Clear-Content|git\s+rm|git\s+clean)"
SHELL_TOOLS = {"Bash", "PowerShell"}


AKTUELL = {"tool": "", "eingabe": {}}


def fern_aktiv():
    """True, wenn die WhatsApp-Bruecke laeuft und der Unterwegs-Modus (/weg) an ist (nicht fuer Laeufe der Bruecke selbst)."""
    if os.environ.get("CLAUDE_LOKAL_PROMPT_DATEI"):
        return False
    try:
        with urllib.request.urlopen("http://127.0.0.1:8097/status", timeout=2) as r:
            s = json.load(r)
        return bool(s.get("verbunden") and s.get("fern"))
    except Exception:
        return False


def whatsapp_freigabe(grund):
    """Fragt per WhatsApp 'ja/nein'. Gibt ('allow'|'deny', text) zurueck, oder None wenn nicht moeglich."""
    was = AKTUELL["eingabe"].get("command") or AKTUELL["eingabe"].get("file_path") or json.dumps(AKTUELL["eingabe"], ensure_ascii=False)[:300]
    frage = f"❓ Freigabe noetig ({grund})\n{AKTUELL['tool']}: {was}\n\nAntworte mit ja oder nein (oder schreib, was er stattdessen tun soll)."
    try:
        req = urllib.request.Request("http://127.0.0.1:8097/warten", data=json.dumps({"text": frage, "timeout_s": 4 * 3600}).encode(),
                                     headers={"Content-Type": "application/json"}, method="POST")
        with urllib.request.urlopen(req, timeout=4 * 3600 + 30) as r:
            a = json.load(r).get("antwort")
    except Exception:
        return None
    if not a:
        return ("deny", "Keine Antwort per WhatsApp innerhalb von 4 Stunden.")
    if re.match(r"^\s*(ja|j|yes|y|ok|okay|klar|mach|erlaubt)\b", a, re.I):
        return ("allow", "Per WhatsApp freigegeben.")
    return ("deny", "Per WhatsApp abgelehnt. Nachricht des Nutzers: " + a)


def antwort(decision, grund):
    if decision == "ask" and fern_aktiv():
        r = whatsapp_freigabe(grund)
        if r:
            decision, grund = r
    try:
        os.makedirs(os.path.dirname(LOG), exist_ok=True)
        with open(LOG, "a", encoding="utf-8") as f:
            f.write(f"{MODUS}\t{decision}\t{grund}\n")
    except OSError:
        pass
    print(json.dumps({"hookSpecificOutput": {"hookEventName": "PreToolUse",
                                             "permissionDecision": decision,
                                             "permissionDecisionReason": grund}}))
    sys.exit(0)


def teile(cmd):
    """Befehl an ; && || und Zeilenumbruechen in Einzelbefehle teilen (Pipes bleiben zusammen)."""
    return [t.strip() for t in re.split(r"(?:&&|\|\||;|\r?\n)", cmd) if t.strip()]


# Werte dieser PowerShell-Parameter sind keine Loeschziele
WERT_PARAM = re.compile(r"^-(ErrorAction|ea|WarningAction|wa|ErrorVariable|ev|Confirm)$", re.I)
# Programmtext in python -c "..." / node -e "...": darin ist "del a, b" kein Loeschbefehl
CODE = re.compile(r"""\b(?:python[\d.]*|py|node)(?:\.exe)?\s+(?:-\S+\s+)*?-(?:c|e)\s+("(?:[^"\\`]|[\\`].)*"|'[^']*')""", re.I | re.S)


def mehrfach_loeschen(cmd):
    """True, wenn der Befehl mehr als ein Ding loescht (oder das nicht sicher ausgeschlossen werden kann)."""
    c = cmd
    for m in CODE.finditer(c):
        if re.search(r"rmtree|rmdirSync|rmSync|\brimraf\b|os\.system|subprocess|child_process", m.group(1)) \
                and re.search(r"rmtree|recursive|\brm\b|\bdel\b|\brd\b|Remove-Item|rimraf", m.group(1)):
            return True
        if re.search(r"\b(for|while)\b", m.group(1)) and re.search(r"os\.(remove|unlink|rmdir)|\.unlink\(|unlinkSync", m.group(1)):
            return True
    c = CODE.sub(" CODE ", c)
    # Text, der nur in eine Datei geschrieben wird (@' ... '@), ist kein Befehl; ausser er wird ausgefuehrt
    if not re.search(r"\b(iex|Invoke-Expression|Invoke-Command|ScriptBlock|powershell|pwsh|cmd|bash)\b", c, re.I):
        c = re.sub(r"@'\r?\n.*?\r?\n'@", " TEXT ", c, flags=re.S)
    if re.search(r"\bgit\s+clean\b", c) or re.search(r"\bgit\s+reset\b[^|;&]*--hard", c):
        return True
    if re.search(r"\bfind\b[^|;&]*-delete\b", c) or re.search(r"\|\s*xargs\b[^|;&]*\b(rm|del)\b", c, re.I):
        return True
    if re.search(r"\|\s*(Remove-Item|ri|rm|del)\b", c, re.I):          # Get-ChildItem ... | Remove-Item
        return True
    # Laufwerk formatieren: "format D:" oder Format-Volume, aber nicht Format-Table, --format oder .format()
    if re.search(r"(^|[\s;&|({\"'])format(\.com)?\s+[a-z]:", c, re.I) \
            or re.search(r"\b(Format-Volume|Clear-Disk|Remove-Partition|Initialize-Disk|diskpart|cipher\s+/w|vssadmin\s+delete)\b", c, re.I):
        return True
    if re.search(r"\[(System\.)?IO\.Directory\]::Delete", c, re.I):
        return True
    schleife = re.search(r"\b(ForEach-Object|foreach|for|while)\b|\|\s*%\s*\{", c, re.I)
    for teil in teile(c):
        for stueck in re.split(r"[|{}(&]", teil):
            m = re.match(r"^\s*(?:do\s+|then\s+|sudo\s+)*" + DEL_VERBS + r"(?![\w.:=-])(.*)$", stueck.strip(), re.I | re.S)
            if not m:
                continue
            if schleife:                                                     # loescht in einer Schleife
                return True
            rest = m.group(1)
            if re.search(r"(^|\s)(-[fvidFVID]*[rR][fvidrFVIDR]*|--recursive|-Rec[a-z]*|/s)(?![\w-])", rest, re.I):
                return True
            if re.search(r"[*?]", rest):                                     # Platzhalter
                return True
            roh, ziele, weg = re.findall(r'"[^"]*"|\'[^\']*\'|[^\s,]+', rest), [], False
            for z in roh:
                if weg:
                    weg = False
                elif WERT_PARAM.match(z):
                    weg = True
                elif re.match(r"^\d?>", z):                                  # Umleitung wie 2>$null
                    weg = z.endswith(">")
                elif not z.startswith("-") and not re.match(r"^/[a-zA-Z]$", z):
                    ziele.append(z)
            if len(ziele) > 1:
                return True
    return False


SICHER = re.compile(r"^\s*(ls|dir|pwd|cd|echo|cat|type|head|tail|wc|which|where|Get-ChildItem|Get-Content|Get-Item|Test-Path|"
                    r"git\s+(status|diff|log|show|branch|rev-parse)|python\s+-V|node\s+-v|npm\s+(ls|run\s+test)|pytest)\b", re.I)


def modell_fragt(tool, eingabe, cwd):
    """Lokales Modell bewerten lassen. Gibt 'allow' oder 'ask' zurueck."""
    text = json.dumps(eingabe, ensure_ascii=False)[:1500]
    prompt = ("Du pruefst eine Aktion eines Programmier-Agenten auf dem PC des Nutzers. Projektordner: " + cwd + "\n"
              "Werkzeug: " + tool + "\nEingabe: " + text + "\n\n"
              "Antworte NUR mit ALLOW oder ASK.\n"
              "ASK, wenn die Aktion: etwas loescht oder ueberschreibt ausserhalb des Projektordners; Programme installiert oder "
              "deinstalliert; System-, Registry-, Dienst- oder Sicherheitseinstellungen aendert; Prozesse beendet; Daten ins "
              "Internet hochlaedt oder Nachrichten sendet; Passwoerter/Schluessel liest oder weitergibt; git push/force macht; "
              "oder wenn du unsicher bist.\nALLOW fuer normales Lesen, Bauen, Testen, Ausfuehren von Projektcode und Aendern von "
              "Dateien im Projektordner.")
    body = json.dumps({"messages": [{"role": "user", "content": prompt}], "max_tokens": 4, "temperature": 0,
                       "chat_template_kwargs": {"enable_thinking": False}}).encode()
    req = urllib.request.Request(f"http://127.0.0.1:{PORT}/v1/chat/completions", data=body,
                                 headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=60) as r:
        out = json.load(r)["choices"][0]["message"]["content"].strip().upper()
    return "allow" if out.startswith("ALLOW") else "ask"


def main():
    global MODUS
    try:
        d = json.load(sys.stdin)
    except Exception:
        antwort("ask", "Hook konnte die Eingabe nicht lesen")
    AKTUELL["tool"], AKTUELL["eingabe"] = d.get("tool_name", ""), (d.get("tool_input") or {})
    # Shift+Tab in Claude Code: "Bypass" = Onlydel, "Auto" = LAuto; alle anderen Modi regelt Claude Code selbst (Stufe Mittel).
    pm = (d.get("permission_mode") or "").lower()
    if pm in ("bypasspermissions", "bypass"):
        MODUS = "onlydel"
    elif pm == "auto":
        MODUS = "lauto"
    elif pm:
        # Stufe Mittel (Accept edits / Default): jedes Loeschen und riskante git-Befehle fragen nach, sonst regelt Claude Code
        if d.get("tool_name") in SHELL_TOOLS:
            cmd = (d.get("tool_input") or {}).get("command", "")
            if any(re.match(r"^\s*(?:sudo\s+)?(?:&\s*)?" + DEL_VERBS + r"\b", s, re.I) for t in teile(cmd) for s in t.split("|")) \
                    or mehrfach_loeschen(cmd) or re.search(r"\bgit\s+(push|reset|clean|checkout)\b", cmd):
                MODUS = pm
                antwort("ask", "Stufe Mittel: Loeschen und git push/reset/clean/checkout bitte bestaetigen")
            if fern_aktiv() and not all(SICHER.match(t) for t in teile(cmd)):
                antwort("ask", "Stufe Mittel: Befehl ausserhalb der Freigabeliste")
        sys.exit(0)        # keine Entscheidung: normale Freigaben gelten
    tool = d.get("tool_name", "")
    eingabe = d.get("tool_input", {}) or {}
    AKTUELL["tool"], AKTUELL["eingabe"] = tool, eingabe
    cwd = d.get("cwd", "")

    if tool in SHELL_TOOLS:
        cmd = eingabe.get("command", "")
        if mehrfach_loeschen(cmd):
            antwort("ask", "Mehrere Dinge loeschen: der Nutzer muss das bestaetigen. Nicht auf anderem Weg loeschen.")
        if MODUS == "onlydel":
            antwort("allow", "Onlydel: erlaubt")
        if all(SICHER.match(t) for t in teile(cmd)):
            antwort("allow", "LAuto: harmloser Befehl")
    elif MODUS == "onlydel":
        antwort("allow", "Onlydel: erlaubt")
    else:
        if tool in ("Read", "Glob", "Grep", "TodoWrite", "Agent", "Task", "LS", "NotebookRead"):
            antwort("allow", "LAuto: nur lesen")
        if tool in ("Edit", "Write", "NotebookEdit", "MultiEdit"):
            pfad = os.path.abspath(eingabe.get("file_path") or eingabe.get("notebook_path") or "")
            if cwd and os.path.normcase(pfad).startswith(os.path.normcase(os.path.abspath(cwd)) + os.sep):
                antwort("allow", "LAuto: Datei im Projektordner")

    try:
        entscheidung = modell_fragt(tool, eingabe, cwd)
    except Exception as e:
        antwort("ask", f"LAuto: Modell nicht erreichbar ({type(e).__name__}), bitte selbst entscheiden")
    antwort(entscheidung, "LAuto: vom lokalen Modell bewertet" + ("" if entscheidung == "allow" else " - Nutzer muss bestaetigen. Nicht auf anderem Weg versuchen."))


if __name__ == "__main__":
    main()
