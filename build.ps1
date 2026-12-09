# Builds hex/MICROBIT_DOOM.hex with the official micro:bit V2 C++ runtime (CODAL).
#
# Needs: Arm GNU Toolchain (arm-none-eabi-gcc) on PATH or in -ArmGcc, CMake, Ninja, Python 3, Git.
# The first run clones lancaster-university/microbit-v2-samples next to this repo, and its
# build.py downloads the CODAL libraries.
#
#   .\build.ps1
#   .\build.ps1 -Flash D:\          # also copy the hex onto the MICROBIT drive
param(
    [string]$Samples = (Join-Path $PSScriptRoot "..\microbit-v2-samples"),
    [string]$ArmGcc = "",
    [string]$Flash = ""
)
$ErrorActionPreference = "Stop"

if ($ArmGcc) { $env:PATH = "$ArmGcc;$env:PATH" }
if (-not (Get-Command arm-none-eabi-gcc -ErrorAction SilentlyContinue)) {
    throw "arm-none-eabi-gcc not found. Install the Arm GNU Toolchain or pass -ArmGcc <its bin folder>."
}

if (-not (Test-Path $Samples)) {
    git clone --depth 1 https://github.com/lancaster-university/microbit-v2-samples.git $Samples
}

$src = Join-Path $Samples "source"
if (Test-Path $src) { Remove-Item $src -Recurse -Force }
New-Item -ItemType Directory $src | Out-Null
Copy-Item (Join-Path $PSScriptRoot "doom.h"), (Join-Path $PSScriptRoot "doom.cpp"), (Join-Path $PSScriptRoot "levels.h"),
          (Join-Path $PSScriptRoot "game.h"), (Join-Path $PSScriptRoot "game.cpp"),
          (Join-Path $PSScriptRoot "codal\main.cpp") $src

Push-Location $Samples
# CMake prints warnings on stderr; don't let Windows PowerShell treat them as fatal
$ErrorActionPreference = "Continue"
try { python build.py 2>&1 | ForEach-Object { "$_" } } finally { Pop-Location }
$ErrorActionPreference = "Stop"
if ($LASTEXITCODE) { throw "build failed" }

$out = Join-Path $PSScriptRoot "hex\MICROBIT_DOOM.hex"
New-Item -ItemType Directory (Split-Path $out) -Force | Out-Null
Copy-Item (Join-Path $Samples "MICROBIT.hex") $out -Force
Write-Host "Built $out"

if ($Flash) {
    Copy-Item $out (Join-Path $Flash "MICROBIT.hex")
    Write-Host "Flashed to $Flash"
}
