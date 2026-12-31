#!/usr/bin/env bash
# Collects the Linux build and every library it needs into dist/streamd-linux-x64.
set -euo pipefail
cd "$(dirname "$0")/../.."
out=dist/streamd-linux-x64
rm -rf "$out"
mkdir -p "$out/bin" "$out/lib"

cp target/release/streamd LICENSE README.md "$out/"
cp packaging/linux/{install.sh,streamd.desktop,streamd.xml,icon.png} "$out/"
cp -L "$(command -v ffmpeg)" "$(command -v ffprobe)" "$out/bin/"
cp -L /usr/lib/x86_64-linux-gnu/libmpv.so.2 "$out/lib/"
gh release download --repo yt-dlp/yt-dlp --pattern yt-dlp_linux --output "$out/bin/yt-dlp" --clobber
gh release download --repo quickjs-ng/quickjs --pattern qjs-linux-x86_64 --output "$out/bin/qjs" --clobber
chmod +x "$out"/bin/* "$out/streamd" "$out/install.sh"

# These belong to the system: the C library, graphics, windowing, sound and fonts must match the
# computer they run on. Everything else comes along.
system='^(ld-linux.*|libc|libm|libdl|librt|libpthread|libresolv|libgcc_s|libstdc\+\+|libGL.*|libEGL.*|libOpenGL.*|libdrm.*|libgbm.*|libX.*|libxcb.*|libxkbcommon.*|libwayland.*|libasound|libjack.*|libpipewire.*|libpulse.*|libvulkan.*|libfontconfig|libfreetype|libexpat|libz|libdbus.*|libsystemd|libudev.*|libOpenCL.*|libva.*|libvdpau.*)\.so'
ldd "$out/streamd" "$out/lib/libmpv.so.2" "$out/bin/ffmpeg" "$out/bin/ffprobe" |
    awk '$2 == "=>" && $3 ~ /^\// { print $3 }' | sort -u | while read -r lib; do
    name="$(basename "$lib")"
    [[ "$name" =~ $system ]] || cp -nL "$lib" "$out/lib/"
done
# These two are used by the player but are not on every desktop.
cp -nL /usr/lib/x86_64-linux-gnu/libva{,-drm,-x11,-wayland}.so.2 /usr/lib/x86_64-linux-gnu/libvdpau.so.1 "$out/lib/" 2>/dev/null || true
for f in "$out"/lib/*; do patchelf --set-rpath '$ORIGIN' "$f"; done
patchelf --set-rpath '$ORIGIN/../lib' "$out/bin/ffmpeg" "$out/bin/ffprobe"
patchelf --set-rpath '$ORIGIN/lib' "$out/streamd"

tar -czf streamd-linux-x64.tar.gz -C dist streamd-linux-x64
