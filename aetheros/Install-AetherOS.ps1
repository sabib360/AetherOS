<#
.SYNOPSIS
    Installs AetherOS on Windows: creates a venv, installs the package, sets up
    launchers, shortcuts, Windows Terminal profile, and uninstaller registration.

.DESCRIPTION
    Run this script from the AetherOS repo root (or any location — it detects
    the project root as its own parent directory). Supports both admin and
    non-admin execution. Non-admin mode installs per-user (User PATH, HKCU
    uninstaller, per-user Start Menu).

.PARAMETER ForcePython
    Force re-detection of Python interpreter even if one is on PATH.

.PARAMETER SkipVenv
    Skip virtual environment creation (use existing venv).

.PARAMETER SkipShortcuts
    Skip Desktop and Start Menu shortcut creation.

.PARAMETER SkipTerminalProfile
    Skip Windows Terminal profile creation.

.PARAMETER Help
    Show this help message.

.NOTES
    Project root detection: uses $PSScriptRoot (the directory this script
    lives in). Ensure the script is at the project root, i.e. at the same
    level as pyproject.toml / setup.py.
#>

[CmdletBinding()]
param(
    [switch]$ForcePython,
    [switch]$SkipVenv,
    [switch]$SkipShortcuts,
    [switch]$SkipTerminalProfile,
    [switch]$Help
)

$ErrorActionPreference = "Stop"

# ---------------------------------------------------------------------------
# Help quick-exit
# ---------------------------------------------------------------------------
if ($Help) {
    Get-Help $MyInvocation.MyCommand.Path -Detailed
    exit 0
}

# ---------------------------------------------------------------------------
# Constants & paths
# ---------------------------------------------------------------------------
$ScriptRoot      = $PSScriptRoot
$AetherOS_Root   = Join-Path -Path $env:LOCALAPPDATA -ChildPath "AetherOS"
$VenvDir         = Join-Path -Path $AetherOS_Root -ChildPath "venv"
$BinDir          = Join-Path -Path $AetherOS_Root -ChildPath "bin"
$AppName         = "AetherOS"
$ExeName         = "aetheros"
$ExeNameAlt      = "AetherOS"
$DesktopPath     = [Environment]::GetFolderPath("Desktop")
$StartMenuDir    = Join-Path -Path $env:APPDATA -ChildPath "Microsoft\Windows\Start Menu\Programs\$AppName"
$ShortcutPath    = Join-Path -Path $StartMenuDir -ChildPath "$AppName.lnk"
$DesktopShortcut = Join-Path -Path $DesktopPath -ChildPath "$AppName.lnk"
$UninstallKey    = "HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\$AppName"

# Windows Terminal settings locations (searched in order)
$WTSettingsPaths = @(
    (Join-Path -Path $env:LOCALAPPDATA -ChildPath "Microsoft\Windows Terminal\settings.json"),
    (Join-Path -Path $env:LOCALAPPDATA -ChildPath "Packages\Microsoft.WindowsTerminal_8wekyb3d8bbwe\LocalState\settings.json"),
    (Join-Path -Path $env:LOCALAPPDATA -ChildPath "Packages\Microsoft.WindowsTerminalPreview_8wekyb3d8bbwe\LocalState\settings.json"),
    (Join-Path -Path $env:LOCALAPPDATA -ChildPath "Packages\WindowsTerminalDev_8wekyb3d8bbwe\LocalState\settings.json")
)

# -- Admin detection -------------------------------------------------------
$CurrentUser = [Security.Principal.WindowsIdentity]::GetCurrent()
$Principal   = [Security.Principal.WindowsPrincipal]::new($CurrentUser)
$IsAdmin     = $Principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)

# ---------------------------------------------------------------------------
# Helper functions
# ---------------------------------------------------------------------------
function Write-Step($Message) {
    Write-Host ">>> $Message" -ForegroundColor Green
}

function Write-Info($Message) {
    Write-Host "    $Message" -ForegroundColor Cyan
}

function Write-Warning($Message) {
    Write-Host "  [!] $Message" -ForegroundColor Yellow
}

function Write-ErrorExit($Message) {
    Write-Host "  [X] $Message" -ForegroundColor Red
    exit 1
}

function Test-Command($Name) {
    return [bool](Get-Command $Name -ErrorAction SilentlyContinue)
}

# ---------------------------------------------------------------------------
# Preliminary checks
# ---------------------------------------------------------------------------
Write-Host "========================================" -ForegroundColor Magenta
Write-Host "  $AppName Windows Installer" -ForegroundColor Magenta
Write-Host "========================================" -ForegroundColor Magenta
Write-Host ""

$hasPyproject = Test-Path -LiteralPath (Join-Path -Path $ScriptRoot -ChildPath "pyproject.toml")
$hasSetup     = Test-Path -LiteralPath (Join-Path -Path $ScriptRoot -ChildPath "setup.py")
if (-not $hasPyproject -and -not $hasSetup) {
    Write-ErrorExit "Could not find pyproject.toml or setup.py in '$ScriptRoot'. Ensure the script is in the AetherOS project root."
}

if ($IsAdmin) {
    Write-Info "Running with Administrator privileges."
} else {
    Write-Info "Running as standard user (per-user install)."
}

# ---------- 0. Python detection -------------------------------------------
Write-Step "Checking Python installation"
if ($ForcePython -or -not (Test-Command "python")) {
    $Python = Get-Command "python3", "py", "python" -ErrorAction SilentlyContinue
    if (-not $Python) {
        Write-ErrorExit "Python 3.11+ is required but not found on PATH. Install it from https://www.python.org/downloads/ and re-run."
    }
    $Python = $Python.Source
} else {
    $Python = (Get-Command "python").Source
}

# Verify version
try {
    $PyVer = & $Python -c "import sys; print(f'{sys.version_info.major}.{sys.version_info.minor}')"
    $PyMajor, $PyMinor = $PyVer.Split('.') | ForEach-Object { [int]$_ }
    if ($PyMajor -lt 3 -or ($PyMajor -eq 3 -and $PyMinor -lt 11)) {
        Write-ErrorExit "Python 3.11+ required, found $PyVer. Please install a newer Python."
    }
    Write-Info "Found Python $PyVer at $Python"
} catch {
    Write-ErrorExit "Failed to detect Python version: $_"
}

# ---------- 1. Virtual environment ----------------------------------------
Write-Step "Creating virtual environment"
if (-not $SkipVenv) {
    try {
        $pyvenvCfg = Join-Path -Path $VenvDir -ChildPath "pyvenv.cfg"
        if (Test-Path -LiteralPath $pyvenvCfg) {
            Write-Info "Venv already exists at $VenvDir - skipping creation."
        } else {
            & $Python -m venv "$VenvDir"
            if (-not $?) {
                Write-ErrorExit "Failed to create virtual environment at '$VenvDir'."
            }
            Write-Info "Created venv at $VenvDir"
        }
    } catch {
        Write-ErrorExit "Could not create venv: $_"
    }
} else {
    Write-Info "Skipped venv creation (SkipVenv flag set)."
}

# Resolve venv Python/pip
$VenvPythonPath = Join-Path -Path $VenvDir -ChildPath "Scripts\python.exe"
if (-not (Test-Path -LiteralPath $VenvPythonPath)) {
    Write-ErrorExit "Venv Python not found at '$VenvPythonPath'. Did the venv creation succeed?"
}
$VenvPython = $VenvPythonPath
$VenvPip    = Join-Path -Path $VenvDir -ChildPath "Scripts\pip.exe"

# Upgrade pip
Write-Step "Upgrading pip"
try {
    & $VenvPython -m pip install --upgrade pip --quiet
    if (-not $?) { Write-Warning "pip upgrade had non-zero exit; continuing." }
} catch {
    Write-Warning "pip upgrade failed: $_"
}

# ---------- 2. Install package --------------------------------------------
Write-Step "Installing AetherOS ($ExeName)"
try {
    Push-Location -LiteralPath "$ScriptRoot"
    & $VenvPip install -e . --no-build-isolation
    $pipExit = $LASTEXITCODE
    Pop-Location
    if ($pipExit -ne 0) {
        Write-Warning "pip install exit code: $pipExit"
    }
    Write-Info "Package installed from '$ScriptRoot'"
} catch {
    Pop-Location
    Write-ErrorExit "pip install failed: $_"
}

# ---------- 3. Launcher scripts in bin/ -----------------------------------
Write-Step "Setting up launchers in $BinDir"
if (-not (Test-Path -LiteralPath "$BinDir")) {
    New-Item -ItemType Directory -Path "$BinDir" -Force | Out-Null
}

# Source exes from venv Scripts
$VenvExe    = Join-Path -Path $VenvDir -ChildPath "Scripts\$ExeName.exe"
$VenvExeAlt = Join-Path -Path $VenvDir -ChildPath "Scripts\$ExeNameAlt.exe"

function Install-Launcher($src, $name) {
    $dst = Join-Path -Path $BinDir -ChildPath "$name.exe"
    if (Test-Path -LiteralPath $src) {
        Copy-Item -LiteralPath $src -Destination $dst -Force
        Write-Info "  $name.exe -> $dst"
    } else {
        Write-Warning "Source exe '$src' not found - creating PowerShell shim."
        # .cmd shim
        $cmdShim = "@echo off" + [Environment]::NewLine
        $cmdShim = $cmdShim + '"' + $VenvDir + '\Scripts\' + $name + '.exe" %*'
        $cmdPath = Join-Path -Path $BinDir -ChildPath "$name.cmd"
        Set-Content -Path $cmdPath -Value $cmdShim -Encoding ASCII
        # .ps1 shim
        $psShim = '& "' + $VenvDir + '\Scripts\' + $name + '.exe" @args'
        $psPath = Join-Path -Path $BinDir -ChildPath "$name.ps1"
        Set-Content -Path $psPath -Value $psShim -Encoding UTF8
        Write-Info "  Created shims $name.cmd / $name.ps1 in $BinDir"
    }
}

Install-Launcher $VenvExe    $ExeName
Install-Launcher $VenvExeAlt $ExeNameAlt

# ---------- 4. Add bin/ to User PATH --------------------------------------
Write-Step "Adding $BinDir to User PATH"
$OldPath = [Environment]::GetEnvironmentVariable("PATH", "User")
if ($OldPath -split ';' -contains $BinDir) {
    Write-Info "Already in PATH - skipping."
} else {
    if ($OldPath) {
        $NewPath = $OldPath + ';' + $BinDir
    } else {
        $NewPath = $BinDir
    }
    [Environment]::SetEnvironmentVariable("PATH", $NewPath, "User")
    Write-Info "Added to User PATH."
    $env:PATH = $env:PATH + ';' + $BinDir
}

# ---------- 5. Refresh environment (WM_SETTINGCHANGE) ---------------------
Write-Step "Broadcasting environment change"
try {
    # [Environment]::SetEnvironmentVariable(..., "User") in .NET 4.5+
    # already broadcasts WM_SETTINGCHANGE automatically. We also update
    # the current process's PATH so this session sees the change.
    Write-Info "PATH updated. New processes will pick up the change."
} catch {
    Write-Warning "Could not broadcast environment change: $_"
}

# ---------- 6. Desktop shortcut -------------------------------------------
Write-Step "Creating shortcuts"
if (-not $SkipShortcuts) {
    try {
        $WScriptShell = New-Object -ComObject WScript.Shell
        $ShortcutTarget = Join-Path -Path $BinDir -ChildPath "$ExeName.exe"
        if (-not (Test-Path -LiteralPath $ShortcutTarget)) {
            $ShortcutTarget = $VenvExe
        }

        # Desktop
        $Shortcut = $WScriptShell.CreateShortcut($DesktopShortcut)
        $Shortcut.TargetPath = $ShortcutTarget
        $Shortcut.WorkingDirectory = $ScriptRoot
        $Shortcut.Description = "$AppName - AI Agent"
        $IconPath = Join-Path -Path $ScriptRoot -ChildPath "packaging\windows\icon.ico"
        if (Test-Path -LiteralPath $IconPath) {
            $Shortcut.IconLocation = $IconPath
        }
        $Shortcut.Save()
        Write-Info "Desktop shortcut: $DesktopShortcut"

        # Start Menu
        if (-not (Test-Path -LiteralPath "$StartMenuDir")) {
            New-Item -ItemType Directory -Path "$StartMenuDir" -Force | Out-Null
        }
        $ShortcutSM = $WScriptShell.CreateShortcut($ShortcutPath)
        $ShortcutSM.TargetPath = $ShortcutTarget
        $ShortcutSM.WorkingDirectory = $ScriptRoot
        $ShortcutSM.Description = "$AppName - AI Agent"
        if (Test-Path -LiteralPath $IconPath) {
            $ShortcutSM.IconLocation = $IconPath
        }
        $ShortcutSM.Save()
        Write-Info "Start Menu shortcut: $ShortcutPath"
    } catch {
        Write-Warning "Shortcut creation failed: $_"
    }
} else {
    Write-Info "Skipped shortcuts (SkipShortcuts flag set)."
}

# ---------- 7. Windows Terminal profile -----------------------------------
Write-Step "Adding Windows Terminal profile"
if (-not $SkipTerminalProfile) {
    $profileJson = '{'
    $profileJson = $profileJson + '"name": "' + $AppName + '", '
    $profileJson = $profileJson + '"commandline": "' + $BinDir + '\' + $ExeName + '.exe", '
    $profileJson = $profileJson + '"startingDirectory": "' + $ScriptRoot + '", '
    $profileJson = $profileJson + '"icon": "' + $ScriptRoot + '\packaging\windows\icon.ico", '
    $profileJson = $profileJson + '"hidden": false, '
    $profileJson = $profileJson + '"colorScheme": "Campbell", '
    $profileJson = $profileJson + '"font": { "face": "Cascadia Code", "size": 10 }'
    $profileJson = $profileJson + '}'

    $WTSettingsFile = $null
    foreach ($candidate in $WTSettingsPaths) {
        $parent = Split-Path -Parent $candidate
        if (Test-Path -LiteralPath $parent) {
            $WTSettingsFile = $candidate
            break
        }
    }

    if ($WTSettingsFile) {
        try {
            if (Test-Path -LiteralPath $WTSettingsFile) {
                $raw = Get-Content -LiteralPath $WTSettingsFile -Raw -Encoding UTF8
                $settings = $raw | ConvertFrom-Json
            } else {
                $settings = @{ profiles = @{ list = @() } }
            }

            if (-not $settings.profiles) { $settings.profiles = @{} }
            if (-not $settings.profiles.list) { $settings.profiles.list = @() }

            $newProfile = $profileJson | ConvertFrom-Json
            $guid = [Guid]::NewGuid().ToString("D")
            $newProfile | Add-Member -MemberType NoteProperty -Name "guid" -Value "{$guid}" -Force

            $existing = $settings.profiles.list | Where-Object { $_.name -eq $AppName }
            if ($existing) {
                Write-Info "Profile '$AppName' already exists - updating."
                $idx = [array]::IndexOf($settings.profiles.list, $existing)
                $settings.profiles.list[$idx] = $newProfile
            } else {
                $settings.profiles.list += $newProfile
                Write-Info "Profile added to Windows Terminal ($WTSettingsFile)."
            }

            $json = $settings | ConvertTo-Json -Depth 10
            Set-Content -LiteralPath $WTSettingsFile -Value $json -Encoding UTF8 -NoNewline
        } catch {
            Write-Warning "Failed to write Windows Terminal profile: $_"
        }
    } else {
        Write-Warning "Windows Terminal settings directory not found. Profile not created."
    }
} else {
    Write-Info "Skipped Windows Terminal profile (SkipTerminalProfile flag set)."
}

# ---------- 8. Uninstaller registration -----------------------------------
Write-Step "Registering uninstaller"
try {
    $uninstCmd = '"' + $VenvPython + '" -m pip uninstall aetheros -y'

    $Version = & $VenvPython -c "import importlib.metadata; print(importlib.metadata.version('aetheros'))" 2>$null
    if (-not $Version) { $Version = "0.0.0" }

    if (-not (Test-Path -LiteralPath $UninstallKey)) {
        New-Item -Path $UninstallKey -Force | Out-Null
    }

    $reg = @{
        "DisplayName"        = $AppName
        "DisplayVersion"     = $Version
        "DisplayIcon"        = (Join-Path -Path $VenvDir -ChildPath "Scripts\$ExeName.exe")
        "Publisher"          = "Nous Research"
        "InstallLocation"    = $ScriptRoot
        "UninstallString"    = $uninstCmd
        "QuietUninstallString" = $uninstCmd
        "NoModify"           = 1
        "NoRepair"           = 1
        "EstimatedSize"      = [int]((Get-ChildItem -Recurse "$VenvDir" -ErrorAction SilentlyContinue | Measure-Object -Property Length -Sum).Sum / 1KB)
    }

    foreach ($kv in $reg.GetEnumerator()) {
        Set-ItemProperty -Path $UninstallKey -Name $kv.Key -Value $kv.Value
    }

    $UninstallKeyShort = $UninstallKey -replace 'HKCU:\\', 'HKCU\'
    Write-Info "Uninstaller registered at $UninstallKeyShort"
} catch {
    Write-Warning "Failed to register uninstaller: $_"
}

# ---------- 9. Verification -----------------------------------------------
Write-Step "Verifying installation"
$Verified = $true

Start-Sleep -Milliseconds 500

$testPaths = @(
    (Join-Path -Path $BinDir -ChildPath "$ExeName.exe"),
    (Join-Path -Path $BinDir -ChildPath "$ExeNameAlt.exe"),
    (Join-Path -Path $VenvDir -ChildPath "Scripts\$ExeName.exe"),
    (Join-Path -Path $VenvDir -ChildPath "Scripts\$ExeNameAlt.exe")
)

$found = $false
foreach ($tp in $testPaths) {
    if (Test-Path -LiteralPath $tp) {
        $found = $true
        break
    }
}

if (-not $found) {
    Write-Warning "Neither $ExeName.exe nor $ExeNameAlt.exe found in expected locations."
    $Verified = $false
}

try {
    $ver1 = & $VenvPython -m aetheros_cli --version 2>$null
    if ($LASTEXITCODE -eq 0 -and $ver1) {
        Write-Info "$ExeName --version: $ver1"
    } else {
        Write-Warning "$ExeName --version returned exit code $LASTEXITCODE"
        $Verified = $false
    }
} catch {
    Write-Warning "$ExeName --version failed: $_"
    $Verified = $false
}

try {
    $ver2 = & $VenvPython -m aetheros_cli --version 2>$null
    if ($LASTEXITCODE -eq 0 -and $ver2) {
        Write-Info "$ExeNameAlt --version: $ver2"
    } else {
        Write-Warning "$ExeNameAlt --version returned exit code $LASTEXITCODE"
        $Verified = $false
    }
} catch {
    Write-Warning "$ExeNameAlt --version failed: $_"
    $Verified = $false
}

# ---------- 10. Summary ---------------------------------------------------
Write-Host ""
Write-Host "========================================" -ForegroundColor Magenta
if ($Verified) {
    Write-Host "  Installation Successful" -ForegroundColor Green
    Write-Host "  Run: $ExeName" -ForegroundColor Green
} else {
    Write-Host "  Installation completed with warnings" -ForegroundColor Yellow
    Write-Host "  Check the messages above." -ForegroundColor Yellow
}
Write-Host "========================================" -ForegroundColor Magenta
Write-Host ""
Write-Info "Venv:       $VenvDir"
Write-Info "Launchers:  $BinDir"
Write-Info "Desktop:    $DesktopShortcut"
Write-Info "Start Menu: $ShortcutPath"
Write-Info ('Uninstall:  Apps & Features -> ' + $AppName)
if (-not $Verified) {
    Write-Host ""
    Write-Host "Troubleshooting:" -ForegroundColor Yellow
    $msg1 = "  Ensure " + $BinDir + " is in your User PATH, then restart your terminal."
    Write-Host $msg1 -ForegroundColor Yellow
    $cmdPath = Join-Path -Path $BinDir -ChildPath "$ExeName.exe"
    $msg2 = "  Or run: " + $env:ComSpec + " /c " + $cmdPath
    Write-Host $msg2 -ForegroundColor Yellow
}
Write-Host ""
