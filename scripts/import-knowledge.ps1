$api = $env:API_BASE -ne $null ? $env:API_BASE : 'http://localhost:3000'
$sourcesPath = Join-Path $PSScriptRoot '..\knowledge\sources.json'
if (-not (Test-Path $sourcesPath)) { Write-Error "Sources file not found: $sourcesPath"; exit 1 }
$sources = Get-Content -Raw -Path $sourcesPath | ConvertFrom-Json

if(-not $sources){ Write-Error 'No sources found'; exit 1 }

$body = @{ urls = $sources } | ConvertTo-Json

try{
  $res = Invoke-RestMethod -Uri ($api + '/knowledge/import') -Method Post -ContentType 'application/json' -Body $body -TimeoutSec 120
  Write-Host 'Import result:' (ConvertTo-Json $res -Depth 3)
}catch{
  Write-Error "Import failed: $_"
  exit 1
}
