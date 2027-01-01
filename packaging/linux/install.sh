#!/bin/sh
# Installs streamd for the current user only (no root): the program, its icon, and the
# registrations that make .streamd files, .torrent files and magnet links open in it.
set -eu
here="$(cd "$(dirname "$0")" && pwd)"
data="${XDG_DATA_HOME:-$HOME/.local/share}"
app="$HOME/.local/opt/streamd"

if [ "${1:-}" = "--remove" ]; then
    rm -rf "$app" "$HOME/.local/bin/streamd" "$data/applications/streamd.desktop" \
        "$data/mime/packages/streamd.xml" "$data/icons/hicolor/256x256/apps/streamd.png"
    update-mime-database "$data/mime" 2>/dev/null || true
    update-desktop-database "$data/applications" 2>/dev/null || true
    echo "Removed. Your library and settings are still in ~/.config/streamd."
    exit 0
fi

folders="$(xdg-mime query default inode/directory 2>/dev/null || true)"
mkdir -p "$app" "$data/applications" "$data/mime/packages" "$data/icons/hicolor/256x256/apps" "$HOME/.local/bin"
cp -R "$here/streamd" "$here/bin" "$here/lib" "$here/LICENSE" "$app/"
ln -sf "$app/streamd" "$HOME/.local/bin/streamd"
sed "s|^Exec=.*|Exec=\"$app/streamd\" %U|" "$here/streamd.desktop" > "$data/applications/streamd.desktop"
cp "$here/streamd.xml" "$data/mime/packages/streamd.xml"
cp "$here/icon.png" "$data/icons/hicolor/256x256/apps/streamd.png"
update-mime-database "$data/mime" 2>/dev/null || true
update-desktop-database "$data/applications" 2>/dev/null || true
xdg-mime default streamd.desktop application/x-streamd application/x-bittorrent x-scheme-handler/magnet x-scheme-handler/streamd 2>/dev/null || true
# Folders can be opened with streamd, but the file manager stays the default.
if [ -n "$folders" ] && [ "$(xdg-mime query default inode/directory 2>/dev/null || true)" != "$folders" ]; then
    xdg-mime default "$folders" inode/directory 2>/dev/null || true
fi
echo "Installed. Open streamd from your apps menu, or run: ~/.local/bin/streamd"
