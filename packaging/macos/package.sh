#!/usr/bin/env bash
# Builds streamd.app with everything it needs inside, then a .dmg for people and a .zip for the updater.
set -euo pipefail
cd "$(dirname "$0")/../.."
app=dist/streamd.app
version="$(sed -n 's/^version = "\(.*\)"/\1/p' Cargo.toml | head -1)"
rm -rf dist && mkdir -p "$app/Contents/MacOS" "$app/Contents/Frameworks" "$app/Contents/Resources/bin" dist/icon.iconset
cp "${CARGO_TARGET_DIR:-target}/release/streamd" "$app/Contents/MacOS/"
cp LICENSE "$app/Contents/Resources/"
sed "s/@VERSION@/$version/" packaging/macos/Info.plist > "$app/Contents/Info.plist"

for s in 16 32 128 256 512; do
    sips -z $s $s packaging/macos/icon.png --out "dist/icon.iconset/icon_${s}x${s}.png" >/dev/null
    sips -z $((s * 2)) $((s * 2)) packaging/macos/icon.png --out "dist/icon.iconset/icon_${s}x${s}@2x.png" >/dev/null
done
iconutil -c icns dist/icon.iconset -o "$app/Contents/Resources/icon.icns"

bin="$app/Contents/Resources/bin"
cp -L "$(brew --prefix ffmpeg)/bin/ffmpeg" "$(brew --prefix ffmpeg)/bin/ffprobe" "$bin/"
cp -L "$(brew --prefix mpv)/lib/libmpv.2.dylib" "$app/Contents/Frameworks/"
gh release download --repo yt-dlp/yt-dlp --pattern yt-dlp_macos --output "$bin/yt-dlp" --clobber
gh release download --repo quickjs-ng/quickjs --pattern qjs-darwin-arm64 --output "$bin/qjs" --clobber
chmod +wx "$bin"/* "$app"/Contents/Frameworks/*

# Brings along every library that isn't part of macOS and points everything at the copies.
frameworks="$app/Contents/Frameworks"
adopt() {
    local file="$1" dep name from
    while read -r dep; do
        name="$(basename "$dep")"
        if [ ! -f "$frameworks/$name" ]; then
            case "$dep" in
                @*) from="$(find -L "$(brew --prefix)/lib" "$(brew --prefix)"/opt/*/lib -maxdepth 1 -name "$name" 2>/dev/null | head -1)" ;;
                *) from="$dep" ;;
            esac
            [ -f "$from" ] || { echo "can't find $dep, needed by $file"; exit 1; }
            cp -L "$from" "$frameworks/$name"
            chmod +w "$frameworks/$name"
            adopt "$frameworks/$name"
        fi
        install_name_tool -change "$dep" "@rpath/$name" "$file" 2>/dev/null
    done < <(otool -L "$file" | tail -n +2 | awk '{ print $1 }' | grep -vE '^(/usr/lib|/System)/' | grep -v "/$(basename "$file")$" || true)
}
rpath() { # replaces every search path the file came with
    otool -l "$1" | awk '/LC_RPATH/ { on = 1 } on && /path / { print $2; on = 0 }' | sort -u | while read -r old; do
        install_name_tool -delete_rpath "$old" "$1" 2>/dev/null || true
    done
    install_name_tool -add_rpath "$2" "$1" 2>/dev/null
}
for f in "$frameworks/libmpv.2.dylib" "$bin/ffmpeg" "$bin/ffprobe"; do adopt "$f"; done
for f in "$frameworks"/*.dylib; do
    install_name_tool -id "@rpath/$(basename "$f")" "$f" 2>/dev/null
    rpath "$f" "@loader_path"
done
rpath "$bin/ffmpeg" "@loader_path/../../Frameworks"
rpath "$bin/ffprobe" "@loader_path/../../Frameworks"

for f in "$app"/Contents/Frameworks/*.dylib "$bin"/*; do codesign --force --sign - "$f"; done
codesign --force --sign - "$app"
ditto -c -k --keepParent "$app" streamd-macos-arm64.zip

python3 -m venv dist/venv
dist/venv/bin/pip install --quiet dmgbuild==1.6.5
rm -f streamd-macos-arm64.dmg
dist/venv/bin/dmgbuild -s packaging/macos/dmg.py streamd streamd-macos-arm64.dmg
# The image itself stays unsigned. With an ad hoc signature on it, macOS refuses to open a downloaded one at all.
