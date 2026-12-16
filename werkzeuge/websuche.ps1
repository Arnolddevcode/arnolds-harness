param([Parameter(Mandatory)][string]$Suche, [int]$Anzahl = 8)
# Einfache Websuche ueber Bing (ohne Schluessel). Gibt Titel, Adresse und Kurztext aus.
# Danach eine Seite mit WebFetch oder curl lesen.
$h = @{ 'User-Agent' = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36' }
$html = (Invoke-WebRequest ("https://www.bing.com/search?q=" + [uri]::EscapeDataString($Suche)) -Headers $h -UseBasicParsing -TimeoutSec 30).Content
$bloecke = [regex]::Matches($html, '<li class="b_algo"(.*?)</li>', 'Singleline')
$i = 0
foreach ($b in $bloecke) {
    if ($i -ge $Anzahl) { break }
    $x = $b.Groups[1].Value
    $a = [regex]::Match($x, '<h2[^>]*>\s*<a[^>]+href="([^"]+)"[^>]*>(.*?)</a>', 'Singleline')
    if (-not $a.Success) { continue }
    $u = [Net.WebUtility]::HtmlDecode($a.Groups[1].Value)
    if ($u -match '[?&]u=a1([^&]+)') { try { $s = $Matches[1].Replace('-', '+').Replace('_', '/'); while ($s.Length % 4) { $s += '=' }; $u = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($s)) } catch {} }
    $titel = [Net.WebUtility]::HtmlDecode(($a.Groups[2].Value -replace '<[^>]+>', '')).Trim()
    $p = [regex]::Match($x, '<p[^>]*>(.*?)</p>', 'Singleline')
    $text = if ($p.Success) { [Net.WebUtility]::HtmlDecode(($p.Groups[1].Value -replace '<[^>]+>', '')).Trim() } else { '' }
    $i++; "{0}. {1}`n   {2}`n   {3}" -f $i, $titel, $u, $text
}
if ($i -eq 0) { 'Keine Treffer.' }
