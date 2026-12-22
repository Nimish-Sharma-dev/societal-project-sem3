param(
    [switch]$Offline,
    [switch]$NoBuild,
    [int]$Port = 8443
)

$ErrorActionPreference = "Stop"
$RepoRoot = Resolve-Path (Join-Path $PSScriptRoot "..")
$VenvPy = Join-Path $RepoRoot "backend\.venv\Scripts\python.exe"
$PythonExe = if (Test-Path $VenvPy) { $VenvPy } else { "python" }

if ($Offline) {
    $env:LOCAL_FILES_ONLY = "1"
    $env:HF_HUB_OFFLINE = "1"
    $env:TRANSFORMERS_OFFLINE = "1"
}

if (-not (Test-Path (Join-Path $RepoRoot "certs\cert.pem"))) {
    Write-Host "Generating self-signed HTTPS certificate for laptop and phone access..."
    & $PythonExe (Join-Path $RepoRoot "scripts\generate_cert.py")
}

if (-not $NoBuild) {
    Write-Host "Building frontend..."
    Push-Location (Join-Path $RepoRoot "frontend")
    npm run build
    Pop-Location
}

$env:PORT = "$Port"
$env:HOST = "0.0.0.0"

$LanIps = Get-NetIPAddress -AddressFamily IPv4 |
    Where-Object { $_.IPAddress -notmatch "^127\.|^169\.254\." } |
    Select-Object -ExpandProperty IPAddress

Write-Host ""
Write-Host "Pepper's Ghost Physics Lab starting:"
Write-Host "  Laptop: https://localhost:$Port"
foreach ($ip in $LanIps) {
    Write-Host "  Phone:  https://$($ip):$Port"
}
Write-Host ""

Push-Location (Join-Path $RepoRoot "backend")
& $PythonExe -m app.main
Pop-Location
