#!/usr/bin/env bash
# Builds streamd.app with everything it needs inside and zips it.
set -euo pipefail
cd "$(dirname "$0")/../.."
app=dist/streamd.app
version="$(sed -n 's/^version = "\(.*\)"/\1/p' Cargo.toml | head -1)"
rm -rf dist && mkdir -p "$app/Contents/MacOS" "$app/Contents/Frameworks" "$app/Contents/Resources/bin" dist/icon.iconset
cp target/release/streamd "$app/Contents/MacOS/"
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
dylibbundler -of -b -x "$app/Contents/Frameworks/libmpv.2.dylib" -d "$app/Contents/Frameworks" -p "@loader_path/"
dylibbundler -of -b -x "$bin/ffmpeg" -x "$bin/ffprobe" -d "$app/Contents/Frameworks" -p "@loader_path/../../Frameworks/"
# The second pass writes the tools' path into the shared libraries; they sit next to each other.
for lib in "$app"/Contents/Frameworks/*.dylib; do
    otool -L "$lib" | awk '/@loader_path\/\.\.\/\.\.\/Frameworks\// { print $1 }' | while read -r dep; do
        install_name_tool -change "$dep" "@loader_path/$(basename "$dep")" "$lib" 2>/dev/null
    done
done

for f in "$app"/Contents/Frameworks/*.dylib "$bin"/*; do codesign --force --sign - "$f"; done
codesign --force --sign - "$app"
ditto -c -k --keepParent "$app" streamd-macos-arm64.zip
