param(
    [Parameter(Mandatory)][string]$Suche,   # Suchbegriff, am besten Englisch (z.B. "pixel art knight sprite")
    [int]$Anzahl = 4,
    [string]$Ziel = (Join-Path (Get-Location) 'referenzen')
)
# Laedt Referenzbilder ueber die Bing-Bildersuche (ohne Schluessel) und gibt die Dateipfade aus.
# Der Agent sieht sie danach mit dem Read-Werkzeug an. Bilder nur als Vorlage nutzen, nicht 1:1 ins Projekt kopieren.
New-Item -ItemType Directory -Force $Ziel | Out-Null
$h = @{ 'User-Agent' = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36' }
$html = (Invoke-WebRequest ("https://www.bing.com/images/search?q=" + [uri]::EscapeDataString($Suche) + "&form=HDRSC2") -Headers $h -UseBasicParsing -TimeoutSec 30).Content
$urls = [regex]::Matches($html, 'murl&quot;:&quot;(.*?)&quot;') | ForEach-Object { [Net.WebUtility]::HtmlDecode($_.Groups[1].Value) } | Select-Object -Unique
$n = 0
foreach ($u in $urls) {
    if ($n -ge $Anzahl) { break }
    $endung = if ($u -match '\.(png|jpe?g|gif|webp)(\?|$)') { $Matches[1] } else { 'jpg' }
    $datei = Join-Path $Ziel ("{0}_{1:00}.{2}" -f (($Suche -replace '[^\w]+', '_').Trim('_')), ($n + 1), $endung)
    try {
        Invoke-WebRequest $u -OutFile $datei -Headers $h -UseBasicParsing -TimeoutSec 20
        if ((Get-Item $datei).Length -lt 2000) { Remove-Item $datei; continue }
        $n++; $datei
    } catch { Remove-Item $datei -ErrorAction SilentlyContinue }
}
if ($n -eq 0) { "Keine Bilder zu '$Suche' geladen." }
