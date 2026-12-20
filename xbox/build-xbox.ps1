param(
    [ValidateSet("Debug", "Release")]
    [string]$Configuration = "Release"
)

$ErrorActionPreference = "Stop"
$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$project = Join-Path $PSScriptRoot "RogersvilleXbox\RogersvilleXbox.csproj"
$certificateDir = Join-Path $PSScriptRoot "Certificates"
$outputDir = Join-Path $PSScriptRoot "artifacts"
$pfxPath = Join-Path $certificateDir "RogersvilleSkateGame-Dev.pfx"
$cerPath = Join-Path $certificateDir "RogersvilleSkateGame-Dev.cer"
$passwordText = "local-dev-only-change-this"
$password = ConvertTo-SecureString -String $passwordText -Force -AsPlainText

if (-not (Get-Command msbuild -ErrorAction SilentlyContinue)) {
    throw "MSBuild was not found. Run this from Developer PowerShell for Visual Studio 2022 with the UWP workload installed."
}
if (-not (Get-Command python -ErrorAction SilentlyContinue)) {
    throw "Python 3 is required to generate town.json before packaging."
}

Write-Host "Exporting the Rogersville game map..."
Push-Location $repoRoot
try {
    python scripts/export_web_town.py
    if ($LASTEXITCODE -ne 0) { throw "town.json export failed." }
    & (Join-Path $PSScriptRoot "..\scripts\generate_xbox_assets.ps1")
    if ($LASTEXITCODE -ne 0) { throw "Xbox package artwork generation failed." }
}
finally {
    Pop-Location
}

New-Item -ItemType Directory -Force -Path $certificateDir, $outputDir | Out-Null
$cert = Get-ChildItem Cert:\CurrentUser\My |
    Where-Object { $_.Subject -eq "CN=RogersvilleSkateGame" -and $_.HasPrivateKey } |
    Sort-Object NotAfter -Descending |
    Select-Object -First 1

if (-not $cert) {
    $cert = New-SelfSignedCertificate -Type Custom -Subject "CN=RogersvilleSkateGame" -KeyUsage DigitalSignature -TextExtension @("2.5.29.37={text}1.3.6.1.5.5.7.3.3") -FriendlyName "Rogersville Skate Game local developer certificate" -CertStoreLocation "Cert:\CurrentUser\My" -HashAlgorithm SHA256 -NotAfter (Get-Date).AddYears(3)
}

Export-PfxCertificate -Cert $cert -FilePath $pfxPath -Password $password -Force | Out-Null
Export-Certificate -Cert $cert -FilePath $cerPath -Force | Out-Null

Write-Host "Building and signing the Xbox One UWP package..."
$buildArgs = @(
    $project,
    "/restore",
    "/t:Build",
    "/p:GenerateAppxPackageOnBuild=true",
    "/p:Configuration=$Configuration",
    "/p:Platform=x64",
    "/p:AppxPackageSigningEnabled=true",
    "/p:PackageCertificateKeyFile=$pfxPath",
    "/p:PackageCertificatePassword=$passwordText",
    "/p:PackageCertificateThumbprint=$($cert.Thumbprint)",
    "/p:UapAppxPackageBuildMode=SideLoad",
    "/p:AppxBundle=Never",
    "/p:AppxPackageDir=$outputDir\"
)
& msbuild @buildArgs
if ($LASTEXITCODE -ne 0) {
    throw "Xbox package build failed. Review the MSBuild errors above."
}

Write-Host ""
Write-Host "Package output: $outputDir"
Write-Host "Developer certificate: $cerPath"
Write-Host "Install the .cer on the Xbox from Device Portal before installing the signed .appx."
