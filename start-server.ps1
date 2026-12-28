# Starts a tiny local web server for Personal Tracker (no Node/Python needed).
# Open http://localhost:8000 on this PC, or http://<LAN-IP>:8000 on your phone (same Wi-Fi).
param([int]$Port = 8123)

$root = $PSScriptRoot.TrimEnd('\')
$mime = @{
  '.html' = 'text/html; charset=utf-8'
  '.css'  = 'text/css; charset=utf-8'
  '.js'   = 'application/javascript; charset=utf-8'
  '.json' = 'application/json; charset=utf-8'
  '.png'  = 'image/png'
  '.svg'  = 'image/svg+xml'
  '.ico'  = 'image/x-icon'
}

$lanIp = (Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue |
  Where-Object { $_.IPAddress -notlike '127.*' -and $_.IPAddress -notlike '169.*' } |
  Select-Object -First 1 -ExpandProperty IPAddress)

$listener = $null
foreach ($p in @($Port) + @(8124, 8125, 8081, 8090, 8181)) {
  $candidate = New-Object System.Net.Sockets.TcpListener([System.Net.IPAddress]::Any, $p)
  try { $candidate.Start(); $listener = $candidate; $Port = $p; break }
  catch { $candidate.Stop() }
}
if (-not $listener) { throw "No free port available. Try: powershell -File start-server.ps1 -Port 9000" }
Write-Output "Personal Tracker is running:"
Write-Output "  PC:    http://localhost:$Port"
if ($lanIp) { Write-Output "  Phone: http://$lanIp`:$Port  (same Wi-Fi)" }
Write-Output "Press Ctrl+C to stop."

function Send-Response($stream, [int]$status, [string]$statusText, [string]$contentType, [byte[]]$body) {
  $header = "HTTP/1.1 $status $statusText`r`n" +
            "Content-Type: $contentType`r`n" +
            "Content-Length: $($body.Length)`r`n" +
            "Cache-Control: no-cache`r`n" +
            "Connection: close`r`n`r`n"
  $bytes = [System.Text.Encoding]::ASCII.GetBytes($header)
  $stream.Write($bytes, 0, $bytes.Length)
  if ($body.Length -gt 0) { $stream.Write($body, 0, $body.Length) }
}

try {
  while ($true) {
    $client = $listener.AcceptTcpClient()
    try {
      $stream = $client.GetStream()
      $reader = New-Object System.IO.StreamReader($stream, [System.Text.Encoding]::ASCII, $false, 1024, $true)
      $line = $reader.ReadLine()
      if (-not $line) { continue }
      $parts = $line.Split(' ')
      $method = $parts[0]
      $urlPath = if ($parts.Length -gt 1) { $parts[1] } else { '/' }
      while ($true) {
        $h = $reader.ReadLine()
        if ($null -eq $h -or $h -eq '') { break }
      }

      $rel = [Uri]::UnescapeDataString(($urlPath -split '\?')[0])
      if ($rel -eq '/' -or $rel -eq '') { $rel = '/index.html' }
      $full = [System.IO.Path]::GetFullPath((Join-Path $root ('.' + $rel)))

      if (-not $full.StartsWith($root + '\', [System.StringComparison]::OrdinalIgnoreCase)) {
        Send-Response $stream 403 'Forbidden' 'text/plain; charset=utf-8' ([System.Text.Encoding]::UTF8.GetBytes('Forbidden'))
      }
      elseif (-not (Test-Path -LiteralPath $full -PathType Leaf)) {
        Send-Response $stream 404 'Not Found' 'text/plain; charset=utf-8' ([System.Text.Encoding]::UTF8.GetBytes('Not Found'))
      }
      else {
        $ext = [System.IO.Path]::GetExtension($full).ToLowerInvariant()
        $type = if ($mime.ContainsKey($ext)) { $mime[$ext] } else { 'application/octet-stream' }
        $bytes = [System.IO.File]::ReadAllBytes($full)
        if ($method -eq 'HEAD') { $bytes = [byte[]]@() }
        Send-Response $stream 200 'OK' $type $bytes
      }
      $stream.Flush()
    }
    catch { }
    finally { $client.Close() }
  }
}
finally { $listener.Stop() }
