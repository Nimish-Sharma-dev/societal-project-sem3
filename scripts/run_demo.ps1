param(
    [switch]$Offline,
    [switch]$NoBuild,
    [int]$Port = 8443,
    [string]$PythonExe,
    [string]$CacheRoot,
    [string]$OllamaModels,
    [int]$OllamaPort = 11435,
    [switch]$LaptopOnly
)

$ErrorActionPreference = "Stop"
$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
if (-not $PythonExe) {
    $PythonExe = Join-Path $RepoRoot "backend\.venv\Scripts\python.exe"
}
$PythonExe = (Resolve-Path -LiteralPath $PythonExe).Path
if ($CacheRoot) { $env:HF_HOME = (Resolve-Path -LiteralPath $CacheRoot).Path }
if ($Offline) {
    $env:LOCAL_FILES_ONLY = "1"
    $env:HF_HUB_OFFLINE = "1"
    $env:TRANSFORMERS_OFFLINE = "1"
    $env:HF_HUB_DISABLE_TELEMETRY = "1"
    $env:GRADIO_ANALYTICS_ENABLED = "False"
    if (-not $env:OMP_NUM_THREADS) { $env:OMP_NUM_THREADS = "4" }
    if (-not $env:MKL_NUM_THREADS) { $env:MKL_NUM_THREADS = "4" }
}

$ownedServer = $null
Push-Location $RepoRoot
try {
    if ($Offline) {
        Write-Host "Checking local speech dependencies..."
        # Only check package presence here. The backend loads native libraries
        # and verifies the actual voice once, in the serving process.
        & $PythonExe -c "from importlib.util import find_spec; import sys; sys.exit(0 if all(find_spec(p) for p in ('faster_whisper', 'kokoro', 'en_core_web_sm')) else 1)"
        if ($LASTEXITCODE) {
            throw "Missing speech packages in $PythonExe. Check Windows policy and select a working environment with -PythonExe."
        }
    }
    if (!(Test-Path certs\cert.pem) -or !(Test-Path certs\key.pem)) {
        & $PythonExe scripts\generate_cert.py
        if ($LASTEXITCODE) { throw "HTTPS certificate generation failed." }
    }
    if (-not $NoBuild) {
        npm.cmd --prefix frontend run build
        if ($LASTEXITCODE) { throw "Frontend build failed." }
    }
    if (!(Test-Path frontend\dist\index.html)) { throw "Build frontend before using -NoBuild." }

    # Only start a private Ollama instance when explicitly given a local model store.
    if ($OllamaModels) {
        $env:OLLAMA_MODELS = (Resolve-Path -LiteralPath $OllamaModels).Path
        $env:OLLAMA_HOST = "127.0.0.1:$OllamaPort"
        $env:OLLAMA_API_BASE = "http://$env:OLLAMA_HOST"
        $env:OLLAMA_NO_CLOUD = "1"
        $tags = "$env:OLLAMA_API_BASE/api/tags"
        try { $null = Invoke-RestMethod $tags -TimeoutSec 2 }
        catch {
            $ownedServer = Start-Process -FilePath ollama -ArgumentList serve -WindowStyle Hidden -PassThru
            $deadline = (Get-Date).AddSeconds(45)
            while ($true) {
                if ($ownedServer.HasExited -or (Get-Date) -gt $deadline) {
                    throw "Local Ollama did not start on $env:OLLAMA_HOST. Check the port and model store."
                }
                try { $null = Invoke-RestMethod $tags -TimeoutSec 2; break }
                catch { Start-Sleep -Milliseconds 500 }
            }
        }
    }
    $env:PORT = "$Port"
    $env:HOST = if ($LaptopOnly) { "127.0.0.1" } else { "0.0.0.0" }
    Write-Host "Laptop https://localhost:$Port"
    if (-not $LaptopOnly) {
        Get-NetIPAddress -AddressFamily IPv4 | Where-Object { $_.IPAddress -notmatch "^127\.|^169\.254\." } |
            ForEach-Object { Write-Host "Phone https://$($_.IPAddress):$Port" }
    }
    Write-Host "Wait for application startup to complete. Press Ctrl+C to stop."
    Set-Location backend
    & $PythonExe -m app.main
    if ($LASTEXITCODE) { throw "Backend exited with code $LASTEXITCODE." }
}
finally {
    if ($ownedServer -and !$ownedServer.HasExited) { $ownedServer.Kill() }
    Pop-Location
}
