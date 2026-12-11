$ErrorActionPreference = 'Stop'

$mobileDir = Split-Path -Parent $PSScriptRoot
$androidDir = Join-Path $mobileDir 'android'
$keystoreProps = Join-Path $androidDir 'keystore.properties'

if (-not (Test-Path $keystoreProps)) {
  Write-Error "Missing $keystoreProps. Cannot produce a Play Store release bundle without upload keystore configuration."
}

if (-not $env:JAVA_HOME -and (Test-Path 'C:\Program Files\Java\jdk-17')) {
  $env:JAVA_HOME = 'C:\Program Files\Java\jdk-17'
}
if (-not $env:ANDROID_HOME -and (Test-Path "$env:LOCALAPPDATA\Android\Sdk")) {
  $env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
}

# Production Render environment values (overrides local .env tunnel URLs during bundleRelease)
$env:NODE_ENV = 'production'
$env:EXPO_PUBLIC_API_URL = 'https://ridemate-hqvi.onrender.com/api/v1'
$env:EXPO_PUBLIC_SOCKET_URL = 'https://ridemate-hqvi.onrender.com'
$env:EXPO_PUBLIC_OSM_TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
$env:EXPO_PUBLIC_REQUIRE_OTP = 'false'

Push-Location $androidDir
try {
  & .\gradlew.bat bundleRelease
  if ($LASTEXITCODE -ne 0) {
    exit $LASTEXITCODE
  }
} finally {
  Pop-Location
}

$bundleDir = Join-Path $androidDir 'app\build\outputs\bundle\release'
Write-Output "`nRelease AAB output directory: $bundleDir"
Get-ChildItem -Path $bundleDir -Filter *.aab | Select-Object Name, Length, FullName
