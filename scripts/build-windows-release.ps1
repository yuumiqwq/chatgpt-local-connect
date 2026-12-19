param(
    [string]$Ref = 'HEAD',
    [string]$ArtifactDirectory,
    [string]$CacheDirectory
)

$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$repo = Split-Path -Parent $PSScriptRoot
if (!$ArtifactDirectory) { $ArtifactDirectory = Join-Path $repo 'codex-generated/windows-release' }
if (!$CacheDirectory) { $CacheDirectory = Join-Path $ArtifactDirectory 'cache' }
$ArtifactDirectory = [IO.Path]::GetFullPath($ArtifactDirectory)
$CacheDirectory = [IO.Path]::GetFullPath($CacheDirectory)
New-Item -ItemType Directory -Path $ArtifactDirectory,$CacheDirectory -Force | Out-Null

function Invoke-Checked([string]$Executable, [string[]]$Arguments) {
    & $Executable @Arguments
    if ($LASTEXITCODE -ne 0) { throw "$Executable exited with status $LASTEXITCODE." }
}

function Get-Archive([string]$Url, [string]$Sha256) {
    $path = Join-Path $CacheDirectory ([IO.Path]::GetFileName($Url))
    if (!(Test-Path -LiteralPath $path -PathType Leaf)) {
        $download = $path + '.' + [guid]::NewGuid().ToString('N') + '.download'
        try {
            Invoke-WebRequest -Uri $Url -OutFile $download -TimeoutSec 180
            if ((Get-FileHash -LiteralPath $download -Algorithm SHA256).Hash -ine $Sha256) {
                throw "SHA-256 mismatch for $Url."
            }
            Move-Item -LiteralPath $download -Destination $path
        }
        finally {
            if (Test-Path -LiteralPath $download) { Remove-Item -LiteralPath $download -Force }
        }
    }
    if ((Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash -ine $Sha256) {
        throw "SHA-256 mismatch for $path."
    }
    return $path
}

$nodeVersion = '24.19.0'
$tunnelVersion = '0.0.23'
$nodeUrl = "https://nodejs.org/dist/v$nodeVersion/node-v$nodeVersion-win-x64.zip"
$tunnelUrl = "https://github.com/openai/tunnel-client/releases/download/v$tunnelVersion/tunnel-client-v$tunnelVersion-windows-amd64.zip"
$nodeSha = '57f71ab3652e797d84acddc79c81cc9ff1c6ddb2a1974cdb83f00fee9bff4c73'
$tunnelSha = '9a6916c05318ec1eca4caeb2b1706e6f888560476633784aa93b887519bc5e36'

$git = (Get-Command git.exe -CommandType Application | Select-Object -First 1).Source
$sourceTree = [string](Invoke-Checked $git @('-C', $repo, 'rev-parse', "$Ref^{tree}"))
$staging = Join-Path $ArtifactDirectory ('release-build-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $staging | Out-Null
try {
    $source = Join-Path $staging 'source'
    $sourceZip = Join-Path $staging 'source.zip'
    Invoke-Checked $git @('-C', $repo, 'archive', '--format=zip', "--output=$sourceZip", $sourceTree)
    Expand-Archive -LiteralPath $sourceZip -DestinationPath $source
    $version = (Get-Content -Raw -LiteralPath (Join-Path $source 'package.json') | ConvertFrom-Json).version
    $name = "Local-Connect-$version-windows-x64"
    $publishedZip = Join-Path $ArtifactDirectory "$name.zip"
    if (Test-Path -LiteralPath $publishedZip) { throw "An artifact already exists at $publishedZip." }

    $bundle = Join-Path $staging $name
    $runtime = Join-Path $bundle 'runtime'
    $nodeFolder = Join-Path $runtime 'node'
    $tunnelFolder = Join-Path $runtime 'tunnel-client'
    New-Item -ItemType Directory -Path $bundle,$runtime,$tunnelFolder -Force | Out-Null

    $unpack = Join-Path $staging 'upstream-node'
    Expand-Archive -LiteralPath (Get-Archive $nodeUrl $nodeSha) -DestinationPath $unpack
    Copy-Item -LiteralPath (Join-Path $unpack "node-v$nodeVersion-win-x64") -Destination $nodeFolder -Recurse
    Expand-Archive -LiteralPath (Get-Archive $tunnelUrl $tunnelSha) -DestinationPath $tunnelFolder
    $node = Join-Path $nodeFolder 'node.exe'
    $npm = Join-Path $nodeFolder 'node_modules/npm/bin/npm-cli.js'
    $tunnel = Join-Path $tunnelFolder 'tunnel-client.exe'
    foreach ($required in @($node, $npm, $tunnel, (Join-Path $nodeFolder 'LICENSE'))) {
        if (!(Test-Path -LiteralPath $required -PathType Leaf)) { throw "Upstream archive is missing $required." }
    }
    Invoke-Checked $node @('--version')
    Invoke-Checked $tunnel @('--version')

    $cache = Join-Path $CacheDirectory 'npm'
    $previousPath = $env:Path
    try {
        $env:Path = $nodeFolder + ';' + $previousPath
        Push-Location -LiteralPath $source
        try {
            Invoke-Checked $node @($npm, 'ci', '--include=dev', '--cache', $cache, '--no-audit', '--no-fund')
            Invoke-Checked $node @($npm, 'run', 'build')
        }
        finally { Pop-Location }

        $dist = Join-Path $bundle 'dist'
        $scripts = Join-Path $bundle 'scripts'
        New-Item -ItemType Directory -Path $dist,$scripts | Out-Null
        Copy-Item -LiteralPath (Join-Path $source 'dist/src') -Destination $dist -Recurse
        foreach ($file in @('package.json','package-lock.json','LICENSE','README.md','README.en.md',
            'README.zh-CN.md','SECURITY.md','RELEASE_NOTES.md','Start-Local-Connect.cmd','docs','config')) {
            Copy-Item -LiteralPath (Join-Path $source $file) -Destination $bundle -Recurse
        }
        foreach ($file in @('connect-windows.ps1','first-run-local-connect.mjs','prepare-local-environment.mjs',
            'ensure-agent-desktop.mjs')) {
            Copy-Item -LiteralPath (Join-Path $source "scripts/$file") -Destination $scripts
        }
        Push-Location -LiteralPath $bundle
        try {
            Invoke-Checked $node @($npm, 'ci', '--omit=dev', '--cache', $cache, '--no-audit', '--no-fund')
        }
        finally { Pop-Location }
    }
    finally { $env:Path = $previousPath }

    $manifest = [ordered]@{
        version = $version
        source_tree = $sourceTree
        target = 'windows-x64'
        bundled_runtime = @(
            @{ name = 'Node.js'; version = $nodeVersion; archive = $nodeUrl; sha256 = $nodeSha },
            @{ name = 'OpenAI Secure MCP Tunnel client'; version = $tunnelVersion; archive = $tunnelUrl; sha256 = $tunnelSha }
        )
    }
    [IO.File]::WriteAllText((Join-Path $bundle 'release-manifest.json'), ($manifest | ConvertTo-Json -Depth 5) + [Environment]::NewLine)
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    $temporaryZip = Join-Path $staging "$name.zip"
    [IO.Compression.ZipFile]::CreateFromDirectory($bundle, $temporaryZip, [IO.Compression.CompressionLevel]::Optimal, $true)
    $digest = (Get-FileHash -LiteralPath $temporaryZip -Algorithm SHA256).Hash.ToLowerInvariant()
    Move-Item -LiteralPath $temporaryZip -Destination $publishedZip
    Set-Content -LiteralPath ($publishedZip + '.sha256') -Value "$digest  $name.zip" -Encoding ASCII
    Write-Host "ZIP: $publishedZip"
    Write-Host "SHA-256: $digest"
}
finally {
    $candidate = (Resolve-Path -LiteralPath $staging).ProviderPath
    $parent = (Resolve-Path -LiteralPath $ArtifactDirectory).ProviderPath
    if ((Split-Path -Parent $candidate) -ieq $parent -and (Split-Path -Leaf $candidate).StartsWith('release-build-')) {
        Remove-Item -LiteralPath $candidate -Recurse -Force
    }
}
