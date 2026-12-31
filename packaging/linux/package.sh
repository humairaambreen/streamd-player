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

# The C library and the graphics driver's libraries always come from the computer itself.
never='^(ld-linux.*|libc|libm|libdl|librt|libpthread|libresolv|libgcc_s|libstdc\+\+|libGL.*|libEGL.*|libOpenGL.*|libdrm.*|libgbm.*)\.so'
# Windowing, sound, fonts and video decoding should too, because they have to match its drivers
# and settings. Copies go in lib/fallback, for systems that don't have them.
prefer_system='^(libX.*|libxcb.*|libxkbcommon.*|libwayland.*|libasound|libjack.*|libpipewire.*|libpulse.*|libvulkan|libfontconfig|libfreetype|libexpat|libz|libdbus.*|libsystemd|libudev.*|libOpenCL|libva.*|libvdpau)\.so'
mkdir -p "$out/lib/fallback"
ldd "$out/streamd" "$out/lib/libmpv.so.2" "$out/bin/ffmpeg" "$out/bin/ffprobe" |
    awk '$2 == "=>" && $3 ~ /^\// { print $3 }' | sort -u | while read -r lib; do
    name="$(basename "$lib")"
    if [[ "$name" =~ $never ]]; then
        continue
    elif [[ "$name" =~ $prefer_system ]]; then
        cp -L "$lib" "$out/lib/fallback/"
    else
        cp -L "$lib" "$out/lib/"
    fi
done
places='/usr/lib/x86_64-linux-gnu:/usr/lib64:/usr/lib'
for f in "$out"/lib/*.so*; do patchelf --set-rpath "\$ORIGIN:$places:\$ORIGIN/fallback" "$f"; done
for f in "$out"/lib/fallback/*; do patchelf --set-rpath "\$ORIGIN/..:$places:\$ORIGIN" "$f"; done
for f in ffmpeg ffprobe; do patchelf --set-rpath "\$ORIGIN/../lib:$places:\$ORIGIN/../lib/fallback" "$out/bin/$f"; done
patchelf --set-rpath "\$ORIGIN/lib:$places:\$ORIGIN/lib/fallback" "$out/streamd"

tar -czf streamd-linux-x64.tar.gz -C dist streamd-linux-x64
