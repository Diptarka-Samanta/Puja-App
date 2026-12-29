# Restores the UI files back to the state before applying the Pandal-Hopper Bengal festival theme.
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
Copy-Item (Join-Path $root '_ui_backup\index.html') (Join-Path $root 'index.html') -Force
Copy-Item (Join-Path $root '_ui_backup\accounts.css') (Join-Path $root 'accounts.css') -Force
$webp = Join-Path $root 'puja.webp'
if (Test-Path $webp) { Remove-Item $webp -Force }
Write-Host 'UI restored to previous version!' -ForegroundColor Green
