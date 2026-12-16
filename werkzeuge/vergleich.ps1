param(
    [Parameter(Mandatory)][string]$Referenz,   # Vorlage/Ziel (Bild vom Nutzer oder aus referenzen.ps1)
    [Parameter(Mandatory)][string]$Render,     # eigenes Ergebnis (Screenshot/Render)
    [string]$Ausgabe = (Join-Path (Get-Location) ("vergleich_{0}.png" -f (Get-Date -Format 'HHmmss')))
)
# Legt eigene Version (links) und Vorlage (rechts) nebeneinander in EIN Bild, gleich hoch, mit Beschriftung.
# Danach das Bild mit Read ansehen und die Unterschiede auflisten. Gibt den Pfad aus.
Add-Type -AssemblyName System.Drawing
$a = [Drawing.Image]::FromFile((Resolve-Path $Render).Path)
$b = [Drawing.Image]::FromFile((Resolve-Path $Referenz).Path)
$h = 800
$wa = [int]($a.Width * $h / $a.Height); $wb = [int]($b.Width * $h / $b.Height)
$kopf = 36; $luecke = 16
$bmp = New-Object Drawing.Bitmap ($wa + $wb + $luecke), ($h + $kopf)
$g = [Drawing.Graphics]::FromImage($bmp); $g.Clear([Drawing.Color]::FromArgb(25, 25, 30))
$g.InterpolationMode = 'HighQualityBicubic'
$g.DrawImage($a, 0, $kopf, $wa, $h); $g.DrawImage($b, $wa + $luecke, $kopf, $wb, $h)
$f = New-Object Drawing.Font('Segoe UI', 14, [Drawing.FontStyle]::Bold)
$g.DrawString('MEINE VERSION', $f, [Drawing.Brushes]::LightSkyBlue, 8, 6)
$g.DrawString('ZIEL / VORLAGE', $f, [Drawing.Brushes]::Orange, $wa + $luecke + 8, 6)
$g.Dispose(); $a.Dispose(); $b.Dispose()
$bmp.Save($Ausgabe, [Drawing.Imaging.ImageFormat]::Png); $bmp.Dispose()
$Ausgabe
