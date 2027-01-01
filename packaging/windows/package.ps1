# Collects everything the Windows build ships into dist/streamd-windows-x64 and zips it.
$ErrorActionPreference = "Stop"
$ProgressPreference = "SilentlyContinue"
$out = "dist/streamd-windows-x64"
$tmp = "dist/tmp"
New-Item -ItemType Directory -Force $out, "$out/bin", $tmp | Out-Null

function Get-Asset($repo, $pattern, $file) {
    gh release download --repo $repo --pattern $pattern --output "$tmp/$file" --clobber
    if ($LASTEXITCODE) { throw "download failed: $repo $pattern" }
}

Copy-Item target/release/streamd.exe, LICENSE, README.md $out
& "$PSScriptRoot/sign.ps1" "$out/streamd.exe"

# The player itself
$mpv = gh release view --repo shinchiro/mpv-winbuild-cmake --json assets --jq '.assets[].name' |
    Where-Object { $_ -match '^mpv-dev-x86_64-\d.*\.7z$' } | Select-Object -First 1
Get-Asset shinchiro/mpv-winbuild-cmake $mpv mpv.7z
7z x "$tmp/mpv.7z" "-o$tmp/mpv" -y | Out-Null
Copy-Item (Get-ChildItem "$tmp/mpv" -Recurse -Filter libmpv-2.dll)[0].FullName $out

# ffmpeg, yt-dlp and the JavaScript engine yt-dlp needs
$ff = gh release view latest --repo BtbN/FFmpeg-Builds --json assets --jq '.assets[].name' |
    Where-Object { $_ -match '^ffmpeg-n\d.*-win64-gpl-shared-.*\.zip$' } | Sort-Object | Select-Object -Last 1
gh release download latest --repo BtbN/FFmpeg-Builds --pattern $ff --output "$tmp/ffmpeg.zip" --clobber
Expand-Archive "$tmp/ffmpeg.zip" "$tmp/ffmpeg" -Force
Get-ChildItem "$tmp/ffmpeg" -Recurse -Include ffmpeg.exe, ffprobe.exe, *.dll | Copy-Item -Destination "$out/bin"
Get-Asset yt-dlp/yt-dlp yt-dlp.exe yt-dlp.exe
Get-Asset quickjs-ng/quickjs qjs-windows-x86_64.exe qjs.exe
Copy-Item "$tmp/yt-dlp.exe", "$tmp/qjs.exe" "$out/bin"

# ONNX Runtime with DirectML, so vocal removal runs on any graphics card
$nuget = "https://api.nuget.org/v3-flatcontainer"
foreach ($p in @("microsoft.ml.onnxruntime.directml/1.23.0", "microsoft.ai.directml/1.15.4")) {
    $id, $v = $p -split "/"
    Invoke-WebRequest "$nuget/$id/$v/$id.$v.nupkg" -OutFile "$tmp/$id.zip"
    Expand-Archive "$tmp/$id.zip" "$tmp/$id" -Force
}
Copy-Item "$tmp/microsoft.ml.onnxruntime.directml/runtimes/win-x64/native/onnxruntime.dll" $out
Copy-Item "$tmp/microsoft.ai.directml/bin/x64-win/DirectML.dll" $out

# Microsoft's C++ runtime, for computers that don't have it yet
$vs = & "${env:ProgramFiles(x86)}/Microsoft Visual Studio/Installer/vswhere.exe" -latest -property installationPath
$crt = Get-ChildItem "$vs/VC/Redist/MSVC/*/x64/Microsoft.VC*.CRT" -Directory | Select-Object -Last 1
Copy-Item "$($crt.FullName)/*.dll" $out
Copy-Item "$($crt.FullName)/*.dll" "$out/bin"

Compress-Archive "$out/*" streamd-windows-x64.zip -Force
