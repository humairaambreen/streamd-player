#!/usr/bin/env bash
# Unpacks the release on a bare system, checks it, opens it on a virtual screen and takes a picture.
set -euo pipefail
tar -xzf streamd-linux-x64.tar.gz
export HOME="${RUNNER_TEMP:-/tmp}/home"
mkdir -p "$HOME"
./streamd-linux-x64/install.sh
app="$HOME/.local/bin/streamd"
for f in streamd bin/ffmpeg lib/libmpv.so.2; do
    ldd "streamd-linux-x64/$f" | grep "not found" | sed "s|^|$f needs|" || true
done
"$app" --check
Xvfb :9 -screen 0 1280x760x24 &
sleep 2
export DISPLAY=:9 LIBGL_ALWAYS_SOFTWARE=1
"$app" > app.log 2>&1 &
pid=$!
shoot() { import -window root "$1" 2>/dev/null || magick import -window root "$1"; }
sleep 2 && shoot look-start.png
sleep 6 && shoot look-home.png
kill -0 $pid || { cat app.log; echo "streamd closed by itself"; exit 1; }
./streamd-linux-x64/bin/ffmpeg -v error -f lavfi -i testsrc2=s=1280x720:d=30 -f lavfi -i sine=d=30 -c:v libx264 -pix_fmt yuv420p clip.mp4
kill $pid; sleep 1
# Many times over, because a picture that fails to appear may only do so now and then.
for try in $(seq 12); do
    "$app" "$PWD/clip.mp4" > app.log 2>&1 &
    pid=$!
    sleep 5 && shoot look-playing.png
    kill -0 $pid || { cat app.log; echo "streamd closed while playing"; exit 1; }
    kill $pid
    colours="$( (identify -format %k look-playing.png || magick identify -format %k look-playing.png) 2>/dev/null)"
    echo "opened the video, time $try: $colours colours"
    [ "$colours" -gt 200 ] || { cat app.log; echo "nothing was drawn"; exit 1; }
    sleep 1
done
