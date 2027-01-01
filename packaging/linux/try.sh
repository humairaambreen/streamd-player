#!/usr/bin/env bash
# Installs the release on a bare system (say tar, deb or rpm), checks it, opens it on a virtual screen and takes a picture.
set -euo pipefail
export HOME="${RUNNER_TEMP:-/tmp}/home"
mkdir -p "$HOME"
case "${1:-tar}" in
    tar) tar -xzf streamd-linux-x64.tar.gz && ./streamd-linux-x64/install.sh
         app="$HOME/.local/bin/streamd" files="$PWD/streamd-linux-x64" ;;
    deb) apt-get install -y ./streamd-linux-x64.deb ;;
    rpm) dnf install -y ./streamd-linux-x64.rpm ;;
esac
app="${app:-/usr/bin/streamd}" files="${files:-/opt/streamd}"
for f in streamd bin/ffmpeg lib/libmpv.so.2; do
    ldd "$files/$f" | grep "not found" | sed "s|^|$f needs|" || true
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
if command -v xdg-mime > /dev/null && [ "$(xdg-mime query default inode/directory)" = streamd.desktop ]; then
    grep -rhs "^inode/directory=" /usr/share/applications/mimeinfo.cache "$HOME/.local/share/applications/mimeinfo.cache" | tr ';=' '\n\n' |
        grep -vE '^(inode/directory|streamd.desktop|)$' && { echo "took folders from the file manager"; exit 1; }
fi
"$files/bin/ffmpeg" -v error -f lavfi -i testsrc2=s=1280x720:d=30 -f lavfi -i sine=d=30 -c:v libx264 -pix_fmt yuv420p clip.mp4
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
case "${1:-tar}" in
    deb) apt-get remove -y streamd ;;
    rpm) dnf remove -y streamd ;;
    *) exit 0 ;;
esac
[ ! -e /opt/streamd ] && [ ! -e /usr/bin/streamd ] || { echo "removing it left files behind"; exit 1; }
