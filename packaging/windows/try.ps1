# Installs the release like a person would, checks it, opens it and takes pictures of the screen.
# Fails if streamd or anything it starts opens a console window.
$ErrorActionPreference = "Stop"
$ProgressPreference = "SilentlyContinue"
Start-Process ./streamd-windows-x64-setup.exe "/VERYSILENT /SUPPRESSMSGBOXES /NORESTART" -Wait
$app = "$env:LOCALAPPDATA/Programs/streamd"
$exe = "$app/streamd.exe"

$p = Start-Process $exe "--check" -Wait -PassThru -RedirectStandardOutput check.txt
Get-Content check.txt
if ($p.ExitCode) { throw "--check failed" }

# This machine has no graphics card, so draw with Mesa's software renderer.
$mesa = gh release view --repo pal1000/mesa-dist-win --json assets --jq '.assets[].name' |
    Where-Object { $_ -match 'release-msvc\.7z$' } | Select-Object -First 1
gh release download --repo pal1000/mesa-dist-win --pattern $mesa --output mesa.7z
7z x mesa.7z -omesa -y | Out-Null
Copy-Item mesa/x64/opengl32.dll, mesa/x64/libgallium_wgl.dll $app

Add-Type -AssemblyName System.Windows.Forms, System.Drawing
Add-Type @"
using System; using System.Text; using System.Collections.Generic; using System.Runtime.InteropServices;
public static class Consoles {
  delegate bool Each(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] static extern bool EnumWindows(Each e, IntPtr l);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] static extern int GetClassName(IntPtr h, StringBuilder s, int n);
  public static int Count() { int n = 0; EnumWindows((h, l) => { var s = new StringBuilder(99); GetClassName(h, s, 99);
    if (IsWindowVisible(h) && (s.ToString() == "ConsoleWindowClass" || s.ToString().StartsWith("CASCADIA"))) n++; return true; }, IntPtr.Zero); return n; }
}
"@
function Save-Screen($file) {
    $b = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds
    $bmp = New-Object System.Drawing.Bitmap $b.Width, $b.Height
    [System.Drawing.Graphics]::FromImage($bmp).CopyFromScreen(0, 0, 0, 0, $bmp.Size)
    $bmp.Save("$PWD/$file")
}
$before = [Consoles]::Count()
$worst = 0
function Watch-Consoles($seconds) {
    $end = (Get-Date).AddSeconds($seconds)
    while ((Get-Date) -lt $end) { $script:worst = [Math]::Max($script:worst, [Consoles]::Count()); Start-Sleep -Milliseconds 15 }
}

$p = Start-Process $exe -PassThru
Watch-Consoles 2; Save-Screen look-start.png
Watch-Consoles 6; Save-Screen look-home.png
if ($p.HasExited) { throw "streamd closed by itself" }
Stop-Process $p

& "$app/bin/ffmpeg.exe" -v error -f lavfi -i testsrc2=s=1280x720:d=30 -f lavfi -i sine=d=30 -c:v libx264 -pix_fmt yuv420p clip.mp4
$p = Start-Process $exe "`"$PWD\clip.mp4`"" -PassThru
Watch-Consoles 8; Save-Screen look-playing.png
if ($p.HasExited) { throw "streamd closed while playing" }
Stop-Process $p
Write-Output "console windows: $before before, $worst at most while streamd ran"
if ($worst -gt $before) { throw "a console window appeared" }
