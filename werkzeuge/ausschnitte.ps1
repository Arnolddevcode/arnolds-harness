param(
    [Parameter(Mandatory)][string]$Bild,   # PNG/JPG, z.B. ein Screenshot
    [int]$Raster = 2                       # 2 = 4 Teile (2x2), 3 = 9 Teile
)
# Das Modell sieht Bilder nur in etwa 490x490 Punkten. Fuer Details das Bild in Teile schneiden (mit etwas Ueberlappung)
# und jeden Teil einzeln mit Read ansehen. Gibt die Pfade der Teile aus (Name sagt die Lage: oben-links usw.).
Add-Type -AssemblyName System.Drawing
$src = [Drawing.Image]::FromFile((Resolve-Path $Bild).Path)
$w = $src.Width; $h = $src.Height
$tw = [int]($w / $Raster); $th = [int]($h / $Raster); $ov = [int]([math]::Min($tw, $th) * 0.12)
$zeilen = if ($Raster -eq 2) { 'oben', 'unten' } else { 'oben', 'mitte', 'unten' }
$spalten = if ($Raster -eq 2) { 'links', 'rechts' } else { 'links', 'mitte', 'rechts' }
$basis = [IO.Path]::Combine([IO.Path]::GetDirectoryName((Resolve-Path $Bild).Path), [IO.Path]::GetFileNameWithoutExtension($Bild))
for ($r = 0; $r -lt $Raster; $r++) { for ($c = 0; $c -lt $Raster; $c++) {
    $x = [math]::Max(0, $c * $tw - $ov); $y = [math]::Max(0, $r * $th - $ov)
    $x2 = [math]::Min($w, ($c + 1) * $tw + $ov); $y2 = [math]::Min($h, ($r + 1) * $th + $ov)
    $bmp = New-Object Drawing.Bitmap ($x2 - $x), ($y2 - $y)
    $g = [Drawing.Graphics]::FromImage($bmp)
    $g.DrawImage($src, (New-Object Drawing.Rectangle 0, 0, ($x2 - $x), ($y2 - $y)), (New-Object Drawing.Rectangle $x, $y, ($x2 - $x), ($y2 - $y)), [Drawing.GraphicsUnit]::Pixel)
    $g.Dispose()
    $datei = "{0}_{1}-{2}.png" -f $basis, $zeilen[$r], $spalten[$c]
    $bmp.Save($datei, [Drawing.Imaging.ImageFormat]::Png); $bmp.Dispose(); $datei
} }
$src.Dispose()
