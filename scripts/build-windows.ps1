$ErrorActionPreference = 'Stop'
Set-Location (Split-Path -Parent $PSScriptRoot)
$locator = Join-Path ${env:ProgramFiles(x86)} 'Microsoft Visual Studio\Installer\vswhere.exe'
$vs = & $locator -latest -products '*' -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 -property installationPath
if (-not $vs) { throw 'Install the Visual Studio desktop C++ tools first.' }
$toolset = if (Test-Path "$vs\MSBuild\Microsoft\VC\v180") { 'v145' } else { 'v143' }
$env:NUGET_PACKAGES = "$PWD\.local\packages"
$pwsh = "$PWD\.local\PowerShell\7.6.1\tools\net10.0\any\win"
if (-not (Get-Command pwsh.exe -ErrorAction SilentlyContinue)) {
    if (!(Test-Path "$pwsh\pwsh.exe")) { throw 'PowerShell 7 is required for the RNW CLI.' }
    $env:PATH = "$pwsh;$env:PATH"
    $runtime = "$env:ProgramFiles\Microsoft Visual Studio\18\Community\dotnet\net10.0\runtime"
    if (Test-Path $runtime) { $env:DOTNET_ROOT = $runtime }
}
$sdk = Get-ChildItem "${env:ProgramFiles(x86)}\Windows Kits\10\Include" -Directory |
    Where-Object { $_.Name -match '^10\.0\.\d+\.0$' -and [version]$_.Name -ge [version]'10.0.22621.0' } |
    Sort-Object { [version]$_.Name } -Descending | Select-Object -First 1 -ExpandProperty Name
if (!$sdk) { throw 'Install Windows SDK 10.0.22621 or newer.' }
node node_modules/react-native/cli.js autolink-windows --no-telemetry
if ($LASTEXITCODE) { exit $LASTEXITCODE }
& "$vs\MSBuild\Current\Bin\amd64\MSBuild.exe" windows\ChessCoach\ChessCoach.vcxproj /restore "/p:SolutionDir=$PWD\windows\" "/p:SolutionPath=$PWD\windows\ChessCoach.sln" /p:SolutionName=ChessCoach /p:SolutionFileName=ChessCoach.sln /p:Configuration=Release /p:Platform=x64 "/p:PlatformToolset=$toolset" "/p:WindowsTargetPlatformVersion=$sdk" /p:Bundle=true /v:minimal /nologo
exit $LASTEXITCODE
