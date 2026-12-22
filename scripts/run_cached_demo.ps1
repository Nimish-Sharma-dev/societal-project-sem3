param(
    [Parameter(Mandatory=$true)][string]$PythonExe,
    [Parameter(Mandatory=$true)][string]$CacheRoot,
    [Parameter(Mandatory=$true)][string]$OllamaModels,
    [switch]$LaptopOnly,
    [int]$Port = 8443
)
# Reuse an approved Python environment and existing local model stores.
& (Join-Path $PSScriptRoot "run_demo.ps1") -Offline -NoBuild -PythonExe $PythonExe -CacheRoot $CacheRoot -OllamaModels $OllamaModels -LaptopOnly:$LaptopOnly -Port $Port
