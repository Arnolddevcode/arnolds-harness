// Arnolds Harness – Hand: Bildschirm, Maus und Tastatur fuer das Werkzeug "Computer".
// Laeuft als Kindprozess der App. Jede Zeile auf stdin ist ein JSON-Auftrag, jede Zeile auf stdout die Antwort.
// Kein Netz, keine Dateien ausser den Bildschirmfotos, die die App anfordert.
// Bauen: node bauen.mjs (nutzt den C#-Compiler, der in Windows steckt)
using System;
using System.Collections;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using System.Web.Script.Serialization;
using System.Windows.Automation;

static class Hand {
  // ---------- Windows ----------
  [DllImport("user32.dll")] static extern bool SetProcessDpiAwarenessContext(IntPtr v);
  [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
  [DllImport("user32.dll")] static extern bool SetCursorPos(int x, int y);
  [DllImport("user32.dll")] static extern bool GetCursorPos(out POINT p);
  [DllImport("user32.dll", SetLastError = true)] static extern uint SendInput(uint n, INPUT[] i, int size);
  [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc f, IntPtr l);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr h, int c);
  [DllImport("user32.dll")] static extern bool BringWindowToTop(IntPtr h);
  [DllImport("user32.dll")] static extern IntPtr GetWindow(IntPtr h, uint c);
  [DllImport("user32.dll")] static extern int GetWindowLong(IntPtr h, int i);
  [DllImport("user32.dll")] static extern bool EnumDisplayMonitors(IntPtr dc, IntPtr clip, MonProc f, IntPtr d);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern bool GetMonitorInfo(IntPtr m, ref MONINFO i);
  [DllImport("user32.dll")] static extern short VkKeyScan(char c);
  [DllImport("user32.dll")] static extern short GetAsyncKeyState(int vk);
  [DllImport("user32.dll")] static extern bool EnumChildWindows(IntPtr h, EnumProc f, IntPtr l);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr h, StringBuilder s, int n);
  [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr h, int a, out int v, int s);

  delegate bool EnumProc(IntPtr h, IntPtr l);
  delegate bool MonProc(IntPtr m, IntPtr dc, ref RECT r, IntPtr d);
  [StructLayout(LayoutKind.Sequential)] struct POINT { public int X, Y; }
  [StructLayout(LayoutKind.Sequential)] struct RECT { public int L, T, R, B; }
  [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)] struct MONINFO { public int cb; public RECT mon, work; public uint flags; [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 32)] public string name; }
  [StructLayout(LayoutKind.Sequential)] struct MOUSEINPUT { public int dx, dy; public int data; public uint flags, time; public IntPtr extra; }
  [StructLayout(LayoutKind.Sequential)] struct KEYBDINPUT { public ushort vk, scan; public uint flags, time; public IntPtr extra; }
  [StructLayout(LayoutKind.Explicit)] struct UNION { [FieldOffset(0)] public MOUSEINPUT mi; [FieldOffset(0)] public KEYBDINPUT ki; }
  [StructLayout(LayoutKind.Sequential)] struct INPUT { public uint type; public UNION u; }

  const uint M_LDOWN = 0x2, M_LUP = 0x4, M_RDOWN = 0x8, M_RUP = 0x10, M_MDOWN = 0x20, M_MUP = 0x40, M_WHEEL = 0x800, M_HWHEEL = 0x1000;
  const uint K_UP = 0x2, K_UNICODE = 0x4, K_EXT = 0x1;

  static JavaScriptSerializer J = new JavaScriptSerializer { MaxJsonLength = int.MaxValue };
  static POINT gesetzt; static bool hatGesetzt;
  static volatile bool wach, gesperrt; static long eigenesEscBis;   // gesperrt: nach Esc keine Eingaben bis zur naechsten Steuerung; eigenes Esc zaehlt nicht
  static readonly object schreiben = new object();
  static void Waechter() {
    bool vorher = false;
    while (true) {
      Thread.Sleep(40);
      if (!wach) { vorher = false; continue; }
      bool unten = (GetAsyncKeyState(0x1B) & 0x8000) != 0;
      if (unten && !vorher && DateTime.UtcNow.Ticks > Interlocked.Read(ref eigenesEscBis)) { wach = false; gesperrt = true; Antwort(new Dictionary<string, object> { { "ereignis", "esc" } }); }
      vorher = unten;
    }
  }          // wo die Hand die Maus zuletzt hingestellt hat

  static void Main() {
    try { SetProcessDpiAwarenessContext(new IntPtr(-4)); } catch { try { SetProcessDPIAware(); } catch { } }   // echte Pixel, auch bei 125 % / 150 %
    Console.OutputEncoding = new UTF8Encoding(false);
    var ein = new StreamReader(Console.OpenStandardInput(), new UTF8Encoding(false));
    new Thread(Waechter) { IsBackground = true }.Start();
    Antwort(new Dictionary<string, object> { { "bereit", true }, { "bildschirme", Bildschirme() } });
    string zeile;
    while ((zeile = ein.ReadLine()) != null) {
      if (zeile.Trim().Length == 0) continue;
      object id = null;
      try {
        var a = J.Deserialize<Dictionary<string, object>>(zeile);
        id = a.ContainsKey("id") ? a["id"] : null;
        var r = Tun(a) ?? new Dictionary<string, object>();
        r["id"] = id; r["ok"] = true; Antwort(r);
      } catch (Exception e) { Antwort(new Dictionary<string, object> { { "id", id }, { "ok", false }, { "fehler", e.Message } }); }
    }
  }
  static void Antwort(object o) { lock (schreiben) { Console.Out.WriteLine(J.Serialize(o)); Console.Out.Flush(); } }

  static string S(Dictionary<string, object> a, string k, string std = null) { return a.ContainsKey(k) && a[k] != null ? Convert.ToString(a[k]) : std; }
  static int I(Dictionary<string, object> a, string k, int std = 0) { return a.ContainsKey(k) && a[k] != null ? Convert.ToInt32(a[k]) : std; }
  static bool B(Dictionary<string, object> a, string k) { return a.ContainsKey(k) && a[k] is bool && (bool)a[k]; }

  static Dictionary<string, object> Tun(Dictionary<string, object> a) {
    string art = S(a, "art", "");
    if (gesperrt && art != "bild" && art != "fenster" && art != "bildschirme" && art != "maus" && art != "elemente" && art != "vorne") throw new Exception("ESC: Der Nutzer hat mit Esc abgebrochen.");
    switch (art) {
      case "wache": wach = B(a, "an"); if (wach) gesperrt = false; return null;
      case "bildschirme": return new Dictionary<string, object> { { "bildschirme", Bildschirme() } };
      case "bild": return Bild(a);
      case "maus": { POINT p; GetCursorPos(out p); return new Dictionary<string, object> { { "x", p.X }, { "y", p.Y } }; }
      case "bewegen": Hin(I(a, "x"), I(a, "y")); return null;
      case "klick": {
        string knopf = S(a, "knopf", "links"); int n = I(a, "anzahl", 1);
        Hin(I(a, "x"), I(a, "y")); Thread.Sleep(40);
        using (Halten(S(a, "tasten", ""))) for (int i = 0; i < n; i++) { Druck(knopf, true); Druck(knopf, false); Thread.Sleep(60); }
        return null;
      }
      case "runter": Hin(I(a, "x"), I(a, "y")); Druck(S(a, "knopf", "links"), true); return null;
      case "hoch": Druck(S(a, "knopf", "links"), false); return null;
      case "ziehen": {
        int x1 = I(a, "x1"), y1 = I(a, "y1"), x2 = I(a, "x2"), y2 = I(a, "y2");
        Hin(x1, y1); Thread.Sleep(80); Druck(S(a, "knopf", "links"), true); Thread.Sleep(120);
        int schritte = Math.Max(12, Math.Min(60, (int)(Math.Sqrt((double)(x2 - x1) * (x2 - x1) + (double)(y2 - y1) * (y2 - y1)) / 12)));
        for (int i = 1; i <= schritte && !gesperrt; i++) { Hin(x1 + (x2 - x1) * i / schritte, y1 + (y2 - y1) * i / schritte); Thread.Sleep(12); }
        Thread.Sleep(120); Druck(S(a, "knopf", "links"), false); return null;
      }
      case "scrollen": {
        Hin(I(a, "x"), I(a, "y")); Thread.Sleep(30);
        string r = S(a, "richtung", "unten"); int n = Math.Max(1, Math.Min(50, I(a, "menge", 3)));
        bool quer = r == "links" || r == "rechts"; int d = (r == "unten" || r == "links") ? -120 : 120;
        using (Halten(S(a, "tasten", ""))) for (int i = 0; i < n; i++) { Maus(quer ? M_HWHEEL : M_WHEEL, quer ? -d : d); Thread.Sleep(25); }
        return null;
      }
      case "tippen": Tippen(S(a, "text", "")); return null;
      case "taste": { int n = Math.Max(1, Math.Min(100, I(a, "wiederholen", 1))); for (int i = 0; i < n; i++) { Kombi(S(a, "taste", "")); Thread.Sleep(30); } return null; }
      case "fenster": return new Dictionary<string, object> { { "fenster", Fenster() } };
      case "vorne": { IntPtr v = GetForegroundWindow(); var sb = new StringBuilder(300); GetWindowText(v, sb, 300); uint vp; GetWindowThreadProcessId(v, out vp); return new Dictionary<string, object> { { "titel", sb.ToString() }, { "pid", (int)vp } }; }
      case "elemente": return Elemente(S(a, "titel", ""), I(a, "max", 250));
      case "fokus": return Fokus(S(a, "titel", ""), I(a, "pid", 0));
      case "warten": Thread.Sleep(Math.Max(0, Math.Min(30000, I(a, "ms", 1000)))); return null;
      default: throw new Exception("Unbekannte Aktion: " + art);
    }
  }

  // ---------- Bildschirm ----------
  static List<object> Bildschirme() {
    var l = new List<object>();
    EnumDisplayMonitors(IntPtr.Zero, IntPtr.Zero, (IntPtr m, IntPtr dc, ref RECT r, IntPtr d) => {
      var i = new MONINFO(); i.cb = Marshal.SizeOf(typeof(MONINFO)); GetMonitorInfo(m, ref i);
      l.Add(new Dictionary<string, object> { { "nr", l.Count + 1 }, { "x", i.mon.L }, { "y", i.mon.T }, { "w", i.mon.R - i.mon.L }, { "h", i.mon.B - i.mon.T }, { "haupt", (i.flags & 1) == 1 }, { "name", i.name } });
      return true;
    }, IntPtr.Zero);
    return l;
  }

  // Foto eines Bereichs (echte Pixel), verkleinert auf hoechstens "breite" x "hoehe", als PNG in "datei"
  static Dictionary<string, object> Bild(Dictionary<string, object> a) {
    int x = I(a, "x"), y = I(a, "y"), w = I(a, "w"), h = I(a, "h");
    if (w <= 0 || h <= 0) throw new Exception("Bereich fehlt");
    int maxW = I(a, "breite", w), maxH = I(a, "hoehe", h);
    double gross = a.ContainsKey("vergroessern") ? Convert.ToDouble(a["vergroessern"]) : 1.0;   // kleine Ausschnitte groesser zeigen (Zoom)
    double f = Math.Min(Math.Max(1.0, Math.Min(4.0, gross)), Math.Min((double)maxW / w, (double)maxH / h));
    int zw = Math.Max(1, (int)Math.Round(w * f)), zh = Math.Max(1, (int)Math.Round(h * f));
    using (var voll = new Bitmap(w, h, PixelFormat.Format24bppRgb)) {
      using (var g = Graphics.FromImage(voll)) g.CopyFromScreen(x, y, 0, 0, new Size(w, h), CopyPixelOperation.SourceCopy);
      POINT c; GetCursorPos(out c);
      using (var ziel = new Bitmap(zw, zh, PixelFormat.Format24bppRgb)) {
        using (var g = Graphics.FromImage(ziel)) {
          g.InterpolationMode = InterpolationMode.HighQualityBicubic; g.PixelOffsetMode = PixelOffsetMode.HighQuality;
          g.DrawImage(voll, 0, 0, zw, zh);
          // Mauszeiger einzeichnen, damit das Modell sieht, wo er steht
          if (c.X >= x && c.Y >= y && c.X < x + w && c.Y < y + h && !B(a, "ohneZeiger")) {
            float px = (float)((c.X - x) * f), py = (float)((c.Y - y) * f);
            var pfeil = new PointF[] { new PointF(px, py), new PointF(px, py + 16), new PointF(px + 4.5f, py + 12), new PointF(px + 8, py + 19), new PointF(px + 10.5f, py + 18), new PointF(px + 7, py + 11), new PointF(px + 12, py + 11) };
            g.SmoothingMode = SmoothingMode.AntiAlias; g.FillPolygon(Brushes.White, pfeil); g.DrawPolygon(new Pen(Color.Black, 1.4f), pfeil);
          }
        }
        string datei = S(a, "datei"); if (datei == null) throw new Exception("datei fehlt");
        ziel.Save(datei, ImageFormat.Png);
      }
    }
    return new Dictionary<string, object> { { "w", zw }, { "h", zh }, { "faktor", f } };
  }

  // ---------- Maus ----------
  // Echte Mausbewegung (wie eine Maus sie meldet), nicht nur den Zeiger versetzen: Programme wie Paint zeichnen sonst nichts
  [DllImport("user32.dll")] static extern int GetSystemMetrics(int i);
  const uint M_MOVE = 0x1, M_ABS = 0x8000, M_VIRT = 0x4000;
  static void Hin(int x, int y) {
    int vx = GetSystemMetrics(76), vy = GetSystemMetrics(77), vw = Math.Max(2, GetSystemMetrics(78)), vh = Math.Max(2, GetSystemMetrics(79));
    var i = new INPUT[1]; i[0].type = 0; i[0].u.mi.flags = M_MOVE | M_ABS | M_VIRT;
    i[0].u.mi.dx = (int)Math.Round((x - vx) * 65535.0 / (vw - 1)); i[0].u.mi.dy = (int)Math.Round((y - vy) * 65535.0 / (vh - 1));
    SendInput(1, i, Marshal.SizeOf(typeof(INPUT)));
    POINT p; GetCursorPos(out p); if (Math.Abs(p.X - x) > 1 || Math.Abs(p.Y - y) > 1) SetCursorPos(x, y);   // Rundung ausgleichen
    gesetzt.X = x; gesetzt.Y = y; hatGesetzt = true;
  }
  static void Maus(uint flags, int data) {
    var i = new INPUT[1]; i[0].type = 0; i[0].u.mi.flags = flags; i[0].u.mi.data = data;
    SendInput(1, i, Marshal.SizeOf(typeof(INPUT)));
  }
  static void Druck(string knopf, bool runter) {
    if (knopf == "rechts") Maus(runter ? M_RDOWN : M_RUP, 0);
    else if (knopf == "mitte") Maus(runter ? M_MDOWN : M_MUP, 0);
    else Maus(runter ? M_LDOWN : M_LUP, 0);
  }

  // ---------- Tastatur ----------
  static void Taste(ushort vk, bool hoch) {
    if (vk == 0x1B) Interlocked.Exchange(ref eigenesEscBis, DateTime.UtcNow.AddMilliseconds(400).Ticks);
    var i = new INPUT[1]; i[0].type = 1; i[0].u.ki.vk = vk; i[0].u.ki.flags = (hoch ? K_UP : 0) | (Erweitert(vk) ? K_EXT : 0);
    SendInput(1, i, Marshal.SizeOf(typeof(INPUT)));
  }
  static bool Erweitert(ushort vk) { return (vk >= 0x21 && vk <= 0x2E) || vk == 0x5B || vk == 0x5C || vk == 0x6F || vk == 0x90; }
  static void Zeichen(char c, bool hoch) {
    var i = new INPUT[1]; i[0].type = 1; i[0].u.ki.scan = c; i[0].u.ki.flags = K_UNICODE | (hoch ? K_UP : 0);
    SendInput(1, i, Marshal.SizeOf(typeof(INPUT)));
  }
  static void Tippen(string t) {
    foreach (char c in t.Replace("\r\n", "\n")) {
      if (gesperrt) break;
      if (c == '\n') { Taste(0x0D, false); Taste(0x0D, true); }
      else if (c == '\t') { Taste(0x09, false); Taste(0x09, true); }
      else { Zeichen(c, false); Zeichen(c, true); }
      Thread.Sleep(8);
    }
  }
  static readonly Dictionary<string, ushort> NAMEN = new Dictionary<string, ushort>(StringComparer.OrdinalIgnoreCase) {
    {"ctrl",0x11},{"control",0x11},{"strg",0x11},{"shift",0x10},{"umschalt",0x10},{"alt",0x12},{"win",0x5B},{"windows",0x5B},{"super",0x5B},{"cmd",0x11},{"meta",0x5B},
    {"enter",0x0D},{"return",0x0D},{"tab",0x09},{"esc",0x1B},{"escape",0x1B},{"space",0x20},{"leer",0x20},{"backspace",0x08},{"delete",0x2E},{"del",0x2E},{"entf",0x2E},{"insert",0x2D},{"einfg",0x2D},
    {"home",0x24},{"pos1",0x24},{"end",0x23},{"ende",0x23},{"pageup",0x21},{"pagedown",0x22},{"bildauf",0x21},{"bildab",0x22},{"up",0x26},{"down",0x28},{"left",0x25},{"right",0x27},
    {"oben",0x26},{"unten",0x28},{"links",0x25},{"rechts",0x27},{"capslock",0x14},{"printscreen",0x2C},{"druck",0x2C},{"menu",0x5D},{"apps",0x5D}
  };
  static List<ushort> Zerlegen(string kombi) {
    var l = new List<ushort>();
    foreach (var teil in kombi.Split('+')) {
      string t = teil.Trim(); if (t.Length == 0) { if (kombi.Contains("++") || kombi == "+") l.Add((ushort)(VkKeyScan('+') & 0xFF)); continue; }
      ushort vk; int fn;
      if (NAMEN.TryGetValue(t, out vk)) l.Add(vk);
      else if (t.Length > 1 && (t[0] == 'f' || t[0] == 'F') && int.TryParse(t.Substring(1), out fn) && fn >= 1 && fn <= 24) l.Add((ushort)(0x6F + fn));
      else if (t.Length == 1) { short s = VkKeyScan(t[0]); if (s == -1) throw new Exception("Taste unbekannt: " + t); l.Add((ushort)(s & 0xFF)); }
      else throw new Exception("Taste unbekannt: " + t);
    }
    return l;
  }
  static void Kombi(string kombi) {
    var l = Zerlegen(kombi); if (l.Count == 0) throw new Exception("Keine Taste angegeben");
    foreach (var k in l) { Taste(k, false); Thread.Sleep(15); }
    for (int i = l.Count - 1; i >= 0; i--) { Taste(l[i], true); Thread.Sleep(10); }
  }
  sealed class Gehalten : IDisposable { public List<ushort> l; public void Dispose() { for (int i = l.Count - 1; i >= 0; i--) Taste(l[i], true); } }
  static IDisposable Halten(string kombi) { var g = new Gehalten { l = string.IsNullOrEmpty(kombi) ? new List<ushort>() : Zerlegen(kombi) }; foreach (var k in g.l) Taste(k, false); return g; }

  // ---------- Fenster ----------
  // ---------- Bedienelemente (UI Automation): Namen und Lage als Text, damit das Modell nichts ablesen muss ----------
  static Dictionary<string, object> Elemente(string titel, int max) {
    IntPtr h = GetForegroundWindow();
    if (titel.Length > 0) {
      IntPtr treffer = IntPtr.Zero;
      EnumWindows((x, _) => { if (!IsWindowVisible(x)) return true; var sb = new StringBuilder(300); GetWindowText(x, sb, 300); if (sb.ToString().IndexOf(titel, StringComparison.OrdinalIgnoreCase) >= 0) { treffer = x; return false; } return true; }, IntPtr.Zero);
      if (treffer == IntPtr.Zero) throw new Exception("Kein Fenster gefunden: " + titel);
      h = treffer;
    }
    var liste = new List<object>(); string fensterName = ""; Exception fehler = null;
    var th = new Thread(() => {
      try {
        var wurzel = AutomationElement.FromHandle(h); fensterName = wurzel.Current.Name;
        var walker = TreeWalker.ControlViewWalker; var schlange = new Queue<KeyValuePair<AutomationElement, int>>();
        schlange.Enqueue(new KeyValuePair<AutomationElement, int>(wurzel, 0)); int besucht = 0;
        // Eingebettete Chromium-/WebView2- und WinUI-Inhalte (WhatsApp, Teams, Electron-Apps) haengen oft nicht im Baum des Hauptfensters: einzeln dazunehmen
        EnumChildWindows(h, (k, _) => { var sb = new StringBuilder(200); GetClassName(k, sb, 200); string kl = sb.ToString();
          if (kl.StartsWith("Chrome_WidgetWin") || kl.StartsWith("Chrome_RenderWidgetHostHWND") || kl.Contains("DesktopChildSiteBridge")) { try { schlange.Enqueue(new KeyValuePair<AutomationElement, int>(AutomationElement.FromHandle(k), 1)); } catch { } }
          return true; }, IntPtr.Zero);
        var gesehen = new HashSet<string>();
        while (schlange.Count > 0 && liste.Count < max && besucht < 4000) {
          var kv = schlange.Dequeue(); var e = kv.Key; besucht++;
          try {
            var c = e.Current;
            if (kv.Value > 0 && !c.IsOffscreen && !c.BoundingRectangle.IsEmpty && c.BoundingRectangle.Width > 1) {
              string name = (c.Name ?? "").Trim(), wert = null; object vp;
              if (!c.IsPassword && e.TryGetCurrentPattern(ValuePattern.Pattern, out vp)) { try { wert = ((ValuePattern)vp).Current.Value; } catch { } }
              if (c.IsPassword) wert = "(Passwortfeld)";
              var b = c.BoundingRectangle;
              if ((name.Length > 0 || !string.IsNullOrEmpty(wert)) && gesehen.Add(name + "|" + (int)b.X + "|" + (int)b.Y)) { string typ = c.ControlType.ProgrammaticName.Replace("ControlType.", "");
                var d = new Dictionary<string, object> { { "typ", typ }, { "name", name.Length > 120 ? name.Substring(0, 120) : name }, { "x", (int)b.X }, { "y", (int)b.Y }, { "w", (int)b.Width }, { "h", (int)b.Height } };
                if (!string.IsNullOrEmpty(wert) && wert != name) d["wert"] = wert.Length > 120 ? wert.Substring(0, 120) : wert;
                if (!c.IsEnabled) d["aus"] = true;
                lock (liste) liste.Add(d);
              }
            }
            if (kv.Value < 30) { var k = walker.GetFirstChild(e); while (k != null) { schlange.Enqueue(new KeyValuePair<AutomationElement, int>(k, kv.Value + 1)); k = walker.GetNextSibling(k); } }
          } catch (ElementNotAvailableException) { }
        }
      } catch (Exception x) { fehler = x; }
    });
    th.SetApartmentState(ApartmentState.STA); th.IsBackground = true; th.Start();
    bool fertig = th.Join(8000);
    if (fehler != null) throw new Exception("Bedienelemente nicht lesbar: " + fehler.Message);
    object[] kopie; lock (liste) kopie = liste.ToArray();
    return new Dictionary<string, object> { { "fenster", fensterName }, { "elemente", kopie }, { "vollstaendig", fertig } };
  }

  static List<object> Fenster() {
    var l = new List<object>(); IntPtr vorne = GetForegroundWindow();
    EnumWindows((h, _) => {
      if (!IsWindowVisible(h)) return true;
      if ((GetWindowLong(h, -20) & 0x80) != 0) return true;                 // Werkzeugfenster
      int versteckt; if (DwmGetWindowAttribute(h, 14, out versteckt, 4) == 0 && versteckt != 0) return true;  // "cloaked" (andere Desktops, UWP im Hintergrund)
      var sb = new StringBuilder(300); GetWindowText(h, sb, 300); if (sb.Length == 0) return true;
      RECT r; GetWindowRect(h, out r); uint pid; GetWindowThreadProcessId(h, out pid);
      string prog = ""; try { prog = Process.GetProcessById((int)pid).ProcessName; } catch { }
      l.Add(new Dictionary<string, object> { { "titel", sb.ToString() }, { "programm", prog }, { "pid", (int)pid }, { "x", r.L }, { "y", r.T }, { "w", r.R - r.L }, { "h", r.B - r.T }, { "klein", IsIconic(h) }, { "vorne", h == vorne } });
      return true;
    }, IntPtr.Zero);
    return l;
  }
  static Dictionary<string, object> Fokus(string titel, int pid) {
    IntPtr treffer = IntPtr.Zero; string name = null;
    EnumWindows((h, _) => {
      if (!IsWindowVisible(h)) return true;
      var sb = new StringBuilder(300); GetWindowText(h, sb, 300); if (sb.Length == 0) return true;
      uint p; GetWindowThreadProcessId(h, out p);
      if ((pid != 0 && p == pid) || (titel.Length > 0 && sb.ToString().IndexOf(titel, StringComparison.OrdinalIgnoreCase) >= 0)) { treffer = h; name = sb.ToString(); return false; }
      return true;
    }, IntPtr.Zero);
    if (treffer == IntPtr.Zero) throw new Exception("Kein Fenster gefunden: " + titel);
    if (IsIconic(treffer)) ShowWindow(treffer, 9);
    Taste(0x12, false); Taste(0x12, true);                                   // Alt antippen: Windows erlaubt dann das Nach-vorne-Holen
    BringWindowToTop(treffer); SetForegroundWindow(treffer); Thread.Sleep(150);
    uint tp; GetWindowThreadProcessId(treffer, out tp);
    return new Dictionary<string, object> { { "titel", name }, { "vorne", GetForegroundWindow() == treffer }, { "pid", (int)tp } };
  }
}
