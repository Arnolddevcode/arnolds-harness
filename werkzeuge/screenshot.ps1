param(
    [string]$Url,                 # Webseite oder HTML-Datei: wird in einem eigenen Edge-Fenster geoeffnet
    [string]$Fenster,             # Teil des Fenstertitels eines laufenden Programms/Spiels
    [switch]$Bildschirm,          # ganzer Bildschirm
    [string]$Zeiten = "1",        # Sekunden nach dem Start, zu denen fotografiert wird (z.B. 0.5,1,2 fuer Animationen)
    [int]$Breite = 1280, [int]$Hoehe = 800,
    [string]$Ziel = (Join-Path (Get-Location) 'screenshots')
)
# Macht Screenshots, die der Agent danach mit dem Read-Werkzeug ansieht. Gibt die Dateipfade aus.
Add-Type -AssemblyName System.Drawing, System.Windows.Forms
Add-Type -TypeDefinition @'
using System; using System.Runtime.InteropServices; using System.Text;
public static class Shot {
  [DllImport("user32.dll")] public static extern bool PrintWindow(IntPtr h, IntPtr dc, uint f);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr h, IntPtr after, int x, int y, int cx, int cy, uint f);
  [DllImport("user32.dll")] public static extern bool EnumWindows(EnumProc p, IntPtr l);
  [DllImport("user32.dll")] public static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  public delegate bool EnumProc(IntPtr h, IntPtr l);
  public struct RECT { public int L, T, R, B; }
}
'@
[void][Shot]::SetProcessDPIAware()
$ZeitListe = @("$Zeiten" -split "[,; ]+" | Where-Object { $_ } | ForEach-Object { [double]::Parse(($_ -replace ",", "."), [Globalization.CultureInfo]::InvariantCulture) })
New-Item -ItemType Directory -Force $Ziel | Out-Null
$stamp = Get-Date -Format 'HHmmss'

function Find-Window([scriptblock]$ok) {
    # alle passenden sichtbaren Fenster sammeln und das groesste nehmen (Popups wie "Uebersetzen?" sind klein)
    $script:kandidaten = New-Object System.Collections.Generic.List[IntPtr]
    $cb = [Shot+EnumProc]{ param($h, $l)
        if ([Shot]::IsWindowVisible($h)) { $sb = New-Object Text.StringBuilder 512; [void][Shot]::GetWindowText($h, $sb, 512); $pid0 = 0; [void][Shot]::GetWindowThreadProcessId($h, [ref]$pid0)
            if ($sb.Length -gt 0 -and (& $ok $sb.ToString() $pid0)) { $script:kandidaten.Add($h) } }
        return $true }
    [void][Shot]::EnumWindows($cb, [IntPtr]::Zero)
    $best = [IntPtr]::Zero; $flaeche = 0
    foreach ($k in $script:kandidaten) { $r = New-Object Shot+RECT; [void][Shot]::GetWindowRect($k, [ref]$r); $a = ($r.R - $r.L) * ($r.B - $r.T); if ($a -gt $flaeche) { $flaeche = $a; $best = $k } }
    return $best
}
function Save-Window($h, $datei) {
    $r = New-Object Shot+RECT; [void][Shot]::GetWindowRect($h, [ref]$r)
    $w = $r.R - $r.L; $hh = $r.B - $r.T
    $bmp = New-Object Drawing.Bitmap $w, $hh; $g = [Drawing.Graphics]::FromImage($bmp); $dc = $g.GetHdc()
    [void][Shot]::PrintWindow($h, $dc, 2); $g.ReleaseHdc($dc); $g.Dispose()
    $bmp.Save($datei, [Drawing.Imaging.ImageFormat]::Png); $bmp.Dispose(); $datei
}
function Save-Screen($datei) {
    $b = [Windows.Forms.SystemInformation]::VirtualScreen
    $bmp = New-Object Drawing.Bitmap $b.Width, $b.Height; $g = [Drawing.Graphics]::FromImage($bmp)
    $g.CopyFromScreen($b.Left, $b.Top, 0, 0, $bmp.Size); $g.Dispose(); $bmp.Save($datei, [Drawing.Imaging.ImageFormat]::Png); $bmp.Dispose(); $datei
}

$edge = $null; $profil = $null
try {
    if ($Url) {
        if (Test-Path -LiteralPath $Url) { $Url = 'file:///' + ((Resolve-Path -LiteralPath $Url).Path -replace '\\', '/') }
        $exe = "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe"
        $profil = Join-Path $env:TEMP ("shot_" + [guid]::NewGuid().ToString('N'))
        $edge = Start-Process $exe -PassThru -ArgumentList "--app=$Url", "--user-data-dir=$profil", "--window-size=$Breite,$Hoehe", '--window-position=40,40', '--no-first-run', '--disable-extensions', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-features=Translate,TranslateUI', '--inprivate', '--disable-sync', '--lang=en-US', '--no-default-browser-check'
        $h = [IntPtr]::Zero; $t0 = Get-Date
        while ($h -eq [IntPtr]::Zero -and ((Get-Date) - $t0).TotalSeconds -lt 20) {
            Start-Sleep -Milliseconds 200
            $pids = @(Get-CimInstance Win32_Process -Filter "Name='msedge.exe'" | Where-Object { $_.CommandLine -like "*$profil*" } | ForEach-Object { [uint32]$_.ProcessId })
            $h = Find-Window { param($t, $p) $pids -contains $p }
        }
        if ($h -eq [IntPtr]::Zero) { throw 'Edge-Fenster nicht gefunden' }
        [void][Shot]::SetWindowPos($h, [IntPtr](-1), 0, 0, 0, 0, 3)   # immer im Vordergrund, sonst dimmt Edge das Bild
        [void][Shot]::SetForegroundWindow($h)
        $start = Get-Date
    } elseif ($Fenster) {
        $h = Find-Window { param($t, $p) $t -like "*$Fenster*" }
        if ($h -eq [IntPtr]::Zero) { throw "Kein sichtbares Fenster mit '$Fenster' im Titel" }
        $start = Get-Date
    } elseif (-not $Bildschirm) { throw 'Bitte -Url, -Fenster oder -Bildschirm angeben' }
    else { $start = Get-Date }
    $i = 0
    foreach ($z in ($ZeitListe | Sort-Object)) {
        $warte = $z - ((Get-Date) - $start).TotalSeconds; if ($warte -gt 0) { Start-Sleep -Milliseconds ([int]($warte * 1000)) }
        $i++; $datei = Join-Path $Ziel ("{0}_{1:00}_{2}s.png" -f $stamp, $i, $z.ToString([Globalization.CultureInfo]::InvariantCulture))
        if ($Bildschirm) { Save-Screen $datei } else { Save-Window $h $datei }
    }
}
finally {
    if ($edge) { Get-CimInstance Win32_Process -Filter "Name='msedge.exe'" | Where-Object { $_.CommandLine -like "*$profil*" } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
        Start-Sleep -Milliseconds 500; Remove-Item $profil -Recurse -Force -ErrorAction SilentlyContinue }
}
