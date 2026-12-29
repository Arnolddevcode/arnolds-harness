# Arnolds Harness: macht den Start von Strata schneller. Die App legt diese Datei als sitecustomize.py in ihren Datenordner und nennt ihn Stratas Python (PYTHONPATH).
# Strata fragt beim Start rund 15-mal nach der Grafikkarte, in drei Programmen nacheinander. Jeder Aufruf von nvidia-smi dauert 0,2 bis 0,8 s (gemessen am 29.12.2026).
# Name, Groesse, Bauart und Treiber aendern sich dazwischen nicht: einmal fragen, dann aus einer Datei antworten. Alles andere (freier Speicher, Anzeige) fragt Strata weiter selbst.
import os
import sys


def _anmelden():
    datei = os.environ.get("ARNOLD_KARTEN")
    if not datei or sys.platform != "win32":
        return
    import json
    import subprocess
    import time
    felder = ("index", "name", "memory.total", "compute_cap", "driver_version")
    echt = subprocess.run
    merk = []

    def karten(tool):
        if merk:
            return merk[0]
        try:
            with open(datei, encoding="utf-8") as f:
                d = json.load(f)
            if 0 <= time.time() - d["zeit"] < 300 and d["karten"]:
                merk.append(d["karten"])
                return d["karten"]
        except Exception:
            pass
        r = echt([tool, "--query-gpu=" + ",".join(felder), "--format=csv,noheader,nounits"], capture_output=True, text=True, errors="replace",
                 stdin=subprocess.DEVNULL, timeout=15, creationflags=0x08000000)
        z = [[x.strip() for x in l.split(",")] for l in (r.stdout or "").splitlines() if l.strip()] if r.returncode == 0 else []
        if not z or any(len(l) != len(felder) or not l[2].isdigit() for l in z):
            return None                                # unbekannte Antwort: nichts merken, Strata fragt wie immer
        merk.append(z)
        try:
            neu = f"{datei}.{os.getpid()}"
            with open(neu, "w", encoding="utf-8") as f:
                json.dump({"zeit": time.time(), "karten": z}, f)
            os.replace(neu, datei)
        except Exception:
            pass
        return z

    def run(*a, **k):
        try:
            c = a[0] if a else k.get("args")
            if isinstance(c, (list, tuple)) and len(c) == 3 and os.path.basename(str(c[0])).lower() in ("nvidia-smi", "nvidia-smi.exe") \
                    and str(c[1]).startswith("--query-gpu=") and c[2] in ("--format=csv,noheader", "--format=csv,noheader,nounits") \
                    and (k.get("capture_output") or k.get("stdout") == subprocess.PIPE):
                will = str(c[1])[12:].split(",")
                if all(w in felder for w in will):
                    z = karten(c[0])
                    if z:
                        einheit = "" if c[2].endswith("nounits") else " MiB"
                        t = "".join(", ".join(l[felder.index(w)] + (einheit if w == "memory.total" else "") for w in will) + "\n" for l in z)
                        text = k.get("text") or k.get("universal_newlines") or k.get("encoding") or k.get("errors")
                        return subprocess.CompletedProcess(c, 0, t if text else t.replace("\n", "\r\n").encode(), "" if text else b"")
        except Exception:
            pass
        return echt(*a, **k)

    subprocess.run = run


try:
    _anmelden()
except Exception:                                      # nie ein Grund, dass Strata nicht startet
    pass
