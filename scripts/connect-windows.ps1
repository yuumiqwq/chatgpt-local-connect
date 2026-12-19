param(
    [string]$TunnelClient,
    [string]$DataDirectory,
    [string]$TunnelId
)

$ErrorActionPreference = 'Stop'
$repository = Split-Path -Parent $PSScriptRoot
if (!$DataDirectory) { $DataDirectory = Join-Path (Split-Path -Parent $repository) 'LocalConnectData' }
$DataDirectory = [System.IO.Path]::GetFullPath($DataDirectory)
$runtimeFile = Join-Path $DataDirectory 'runtime-paths.json'
$saved = if (Test-Path -LiteralPath $runtimeFile -PathType Leaf) {
    Get-Content -Raw -Encoding UTF8 -LiteralPath $runtimeFile | ConvertFrom-Json
}

if (!$TunnelClient) {
    $bundledTunnel = Join-Path $repository 'runtime\tunnel-client\tunnel-client.exe'
    $installed = Get-Command tunnel-client.exe -CommandType Application -ErrorAction SilentlyContinue |
        Select-Object -First 1
    if (Test-Path -LiteralPath $bundledTunnel -PathType Leaf) {
        $TunnelClient = $bundledTunnel
    }
    elseif ($saved.tunnelClient -and (Test-Path -LiteralPath $saved.tunnelClient -PathType Leaf)) {
        $TunnelClient = $saved.tunnelClient
    }
    elseif ($installed) { $TunnelClient = $installed.Source }
    else { $TunnelClient = (Read-Host 'Path to tunnel-client.exe').Trim('"') }
}
$TunnelClient = (Get-Item -LiteralPath $TunnelClient).FullName
if (!$TunnelId) { $TunnelId = $saved.tunnelId }
if (!$TunnelId) { $TunnelId = (Read-Host 'Tunnel ID, starting with tunnel_').Trim() }

$node = Join-Path $repository 'runtime\node\node.exe'
if (!(Test-Path -LiteralPath $node -PathType Leaf)) {
    $node = (Get-Command node.exe -CommandType Application -ErrorAction Stop | Select-Object -First 1).Source
}

$previousPath = $env:Path
$previousKey = $env:CONTROL_PLANE_API_KEY
try {
    $env:Path = (Split-Path -Parent $node) + ';' + $previousPath
    & $node (Join-Path $PSScriptRoot 'first-run-local-connect.mjs') $TunnelClient $DataDirectory $TunnelId
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
    $runtime = Get-Content -Raw -Encoding UTF8 -LiteralPath $runtimeFile | ConvertFrom-Json
    if ($runtime.bins.Count -gt 0) { $env:Path = ($runtime.bins -join ';') + ';' + $env:Path }
    if (!$env:CONTROL_PLANE_API_KEY) {
        $secret = Read-Host 'Tunnel runtime API key' -AsSecureString
        $env:CONTROL_PLANE_API_KEY = [System.Net.NetworkCredential]::new('', $secret).Password
        $secret.Dispose()
    }
    & $TunnelClient doctor --profile-file $runtime.profile --explain
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
    Write-Host 'Keep this window open while using the ChatGPT plugin.'
    Write-Host 'ChatGPT plugins: https://chatgpt.com/plugins'
    & $TunnelClient run --profile-file $runtime.profile
    exit $LASTEXITCODE
}
finally {
    $env:Path = $previousPath
    $env:CONTROL_PLANE_API_KEY = $previousKey
}
