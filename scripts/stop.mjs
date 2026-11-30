import { spawnSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

if (process.platform !== 'win32') {
  console.error('Cette commande concerne les services locaux TALA sous Windows.');
  process.exit(1);
}
const unknown = process.argv.slice(2).filter(arg => arg !== '--dry-run');
if (unknown.length) throw new Error('Option inconnue. Utiliser éventuellement --dry-run.');
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const script = String.raw`
$ErrorActionPreference = 'Stop'
$workspaceRoot = $env:TALA_STOP_ROOT
$previewOnly = $env:TALA_STOP_PREVIEW -eq 'true'
$talaPorts = @(3000, 4000, 4001, 1025, 8025, 8081)
$inventory = @(Get-CimInstance Win32_Process)
$targets = [System.Collections.Generic.HashSet[int]]::new()
$launchers = [System.Collections.Generic.HashSet[int]]::new()

# Portable runtimes, Mailpit and Metro workers carry an absolute workspace path.
foreach ($entry in $inventory) {
  if ($entry.ProcessId -eq [int]$env:TALA_STOP_NODE_PID) { continue }
  if ($entry.Name -notin @('node.exe', 'mailpit.exe')) { continue }
  if (($entry.ExecutablePath -and $entry.ExecutablePath.StartsWith($workspaceRoot + '\', [StringComparison]::OrdinalIgnoreCase)) -or
      ($entry.CommandLine -and $entry.CommandLine.IndexOf($workspaceRoot + '\', [StringComparison]::OrdinalIgnoreCase) -ge 0)) {
    [void]$targets.Add([int]$entry.ProcessId)
    $parent = $inventory | Where-Object ProcessId -eq $entry.ParentProcessId | Select-Object -First 1
    if ($parent.Name -eq 'node.exe' -and $parent.CommandLine -match 'scripts[/\\]dev\.mjs(?:\s|$)') {
      [void]$targets.Add([int]$parent.ProcessId)
      [void]$launchers.Add([int]$parent.ProcessId)
    }
    # Metro is commonly started with a relative cli.js path.
    if ($parent.Name -eq 'node.exe' -and $parent.CommandLine -match 'react-native[/\\]cli\.js.*\bstart\b') {
      [void]$targets.Add([int]$parent.ProcessId)
    }
    if ($parent.Name -eq 'node.exe' -and $parent.CommandLine -match 'next[/\\]dist[/\\]bin[/\\]next') {
      [void]$targets.Add([int]$parent.ProcessId)
      [void]$launchers.Add([int]$parent.ProcessId)
    }
  }
}

# Also recognize the documented standalone commands on TALA's local ports.
$listeners = @(Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue | Where-Object LocalPort -in $talaPorts)
foreach ($listener in $listeners) {
  $entry = $inventory | Where-Object ProcessId -eq $listener.OwningProcess | Select-Object -First 1
  if ($entry.Name -eq 'node.exe' -and
      (($listener.LocalPort -eq 8081 -and $entry.CommandLine -match 'react-native[/\\]cli\.js.*\bstart\b') -or
       ($listener.LocalPort -eq 3000 -and $entry.CommandLine -match 'next[/\\]dist[/\\]bin[/\\]next.*\b(start|dev)\b'))) {
    [void]$targets.Add([int]$entry.ProcessId)
  }
}

# Collect child workers before stopping their parents.
do {
  $previousCount = $targets.Count
  foreach ($entry in $inventory) {
    if ($entry.Name -in @('node.exe', 'mailpit.exe') -and $targets.Contains([int]$entry.ParentProcessId)) {
      [void]$targets.Add([int]$entry.ProcessId)
    }
  }
} while ($targets.Count -gt $previousCount)

$ordered = @($inventory | Where-Object { $targets.Contains([int]$_.ProcessId) } | Sort-Object @{ Expression = { if ($launchers.Contains([int]$_.ProcessId)) { 0 } else { 1 } } })
foreach ($entry in $ordered) {
  if ($previewOnly) { Write-Output ('Arret prevu : {0} ({1})' -f $entry.Name, $entry.ProcessId); continue }
  $current = Get-CimInstance Win32_Process -Filter ('ProcessId=' + $entry.ProcessId)
  if ($current -and $current.CreationDate -eq $entry.CreationDate -and $current.CommandLine -eq $entry.CommandLine) {
    try { Stop-Process -Id $entry.ProcessId -ErrorAction Stop }
    catch { if (Get-Process -Id $entry.ProcessId -ErrorAction SilentlyContinue) { throw } }
    Write-Output ('Arrete : {0} ({1})' -f $entry.Name, $entry.ProcessId)
  }
}

# Only the AVD used for TALA; never issue a command to the physical phone.
$sdkRoot = if ($env:ANDROID_HOME) { $env:ANDROID_HOME } else { Join-Path $env:LOCALAPPDATA 'Android\Sdk' }
$adbPath = Join-Path $sdkRoot 'platform-tools\adb.exe'
if (Test-Path -LiteralPath $adbPath) {
  $devices = & $adbPath devices
  foreach ($line in $devices) {
    if ($line -notmatch '^(emulator-\d+)\s+device\b') { continue }
    $serial = $Matches[1]
    $avd = & $adbPath -s $serial emu avd name
    if ('Medium_Phone_API_35' -notin $avd) { continue }
    if ($previewOnly) { Write-Output ('Arret prevu : emulateur TALA (' + $serial + ')') }
    else { & $adbPath -s $serial emu kill }
  }
}
if ($previewOnly) { Write-Output 'Apercu termine : aucun service arrete.' }
else {
  $remaining = @(Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue | Where-Object LocalPort -in $talaPorts)
  if ($remaining.Count) {
    Write-Output ('Ports encore occupes, a verifier : ' + (($remaining.LocalPort | Sort-Object -Unique) -join ', '))
    exit 1
  }
  Write-Output 'Services TALA arretes. Ports liberes.'
}
`;
const result = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], {
  windowsHide: true,
  stdio: 'inherit',
  env: { ...process.env, TALA_STOP_ROOT: root, TALA_STOP_NODE_PID: String(process.pid), TALA_STOP_PREVIEW: String(process.argv.includes('--dry-run')) },
});
if (result.error) console.error(result.error.message);
process.exitCode = result.status ?? 1;
