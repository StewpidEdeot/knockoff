$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$port = 5173
$prefix = "http://127.0.0.1:$port/"

$types = @{
  ".css" = "text/css; charset=utf-8"
  ".html" = "text/html; charset=utf-8"
  ".js" = "text/javascript; charset=utf-8"
  ".json" = "application/json; charset=utf-8"
  ".png" = "image/png"
  ".svg" = "image/svg+xml"
}

function Send-Text($response, $status, $text) {
  $bytes = [System.Text.Encoding]::UTF8.GetBytes($text)
  $response.StatusCode = $status
  $response.ContentType = "text/plain; charset=utf-8"
  $response.ContentLength64 = $bytes.Length
  $response.OutputStream.Write($bytes, 0, $bytes.Length)
  $response.OutputStream.Close()
}

$listener = [System.Net.HttpListener]::new()
$listener.Prefixes.Add($prefix)
$listener.Start()

Write-Host "Blockfield running at $prefix"
Write-Host "Press Ctrl+C to stop."

while ($listener.IsListening) {
  $context = $listener.GetContext()
  $requestPath = [System.Uri]::UnescapeDataString($context.Request.Url.AbsolutePath.TrimStart("/"))
  if ([string]::IsNullOrWhiteSpace($requestPath)) {
    $requestPath = "index.html"
  }

  $target = [System.IO.Path]::GetFullPath([System.IO.Path]::Combine($root, $requestPath))
  if (-not $target.StartsWith($root, [System.StringComparison]::OrdinalIgnoreCase)) {
    Send-Text $context.Response 403 "Forbidden"
    continue
  }

  if (-not [System.IO.File]::Exists($target)) {
    Send-Text $context.Response 404 "Not found"
    continue
  }

  $bytes = [System.IO.File]::ReadAllBytes($target)
  $extension = [System.IO.Path]::GetExtension($target).ToLowerInvariant()
  $context.Response.StatusCode = 200
  $context.Response.ContentType = if ($types.ContainsKey($extension)) { $types[$extension] } else { "application/octet-stream" }
  $context.Response.ContentLength64 = $bytes.Length
  $context.Response.OutputStream.Write($bytes, 0, $bytes.Length)
  $context.Response.OutputStream.Close()
}
