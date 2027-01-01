#!/usr/bin/env bash
# Turns dist/streamd-linux-x64 into a .deb and an .rpm. Both put streamd in /opt/streamd.
set -euo pipefail
cd "$(dirname "$0")/../.."
version="$(sed -n 's/^version = "\(.*\)"/\1/p' Cargo.toml | head -1)"
from=dist/streamd-linux-x64
about="Video player that can dub films on your own computer"

tree() { # lays out the files as they will be on the computer
    rm -rf "$1"
    mkdir -p "$1"/{opt/streamd,usr/bin,usr/share/{applications,mime/packages,icons/hicolor/256x256/apps,doc/streamd}}
    cp -R "$from"/{streamd,bin,lib,LICENSE} "$1/opt/streamd/"
    echo "$2" > "$1/opt/streamd/package" # tells the updater which file to fetch
    ln -s /opt/streamd/streamd "$1/usr/bin/streamd"
    cp "$from/streamd.desktop" "$1/usr/share/applications/"
    cp "$from/streamd.xml" "$1/usr/share/mime/packages/"
    cp "$from/icon.png" "$1/usr/share/icons/hicolor/256x256/apps/streamd.png"
    cp LICENSE "$1/usr/share/doc/streamd/copyright"
    chmod -R u=rwX,go=rX "$1"
}

tree dist/deb deb
mkdir -p dist/deb/DEBIAN
cat > dist/deb/DEBIAN/control <<END
Package: streamd
Version: $version
Architecture: amd64
Maintainer: Humaira Ambreen <181621420+humairaambreen@users.noreply.github.com>
Installed-Size: $(du -sk dist/deb/opt | cut -f1)
Depends: libc6 (>= 2.39), libstdc++6, libgl1, libegl1
Recommends: pkexec
Section: video
Priority: optional
Homepage: https://streamd.pages.dev
Description: $about
 Plays files, links, playlists and torrents, and dubs films into other
 languages without sending them anywhere.
END
dpkg-deb --root-owner-group -Zxz -z6 --build dist/deb streamd-linux-x64.deb

tree "$PWD/dist/rpm" rpm
cat > dist/streamd.spec <<END
%global debug_package %{nil}
%global __os_install_post %{nil}
%global _build_id_links none
%define _binary_payload w15T0.zstdio
Name: streamd
Version: $version
Release: 1
Summary: $about
License: GPL-3.0-only
URL: https://streamd.pages.dev
AutoReqProv: no
Requires: glibc >= 2.39, libstdc++, libGL.so.1()(64bit), libEGL.so.1()(64bit)
Recommends: polkit
%description
Plays files, links, playlists and torrents, and dubs films into other
languages without sending them anywhere.
%install
cp -a $PWD/dist/rpm/. %{buildroot}/
%files
%defattr(-,root,root,-)
/opt/streamd
/usr/bin/streamd
/usr/share/applications/streamd.desktop
/usr/share/mime/packages/streamd.xml
/usr/share/icons/hicolor/256x256/apps/streamd.png
/usr/share/doc/streamd
END
rpmbuild -bb --target x86_64 --define "_topdir $PWD/dist/rpmbuild" dist/streamd.spec
cp dist/rpmbuild/RPMS/x86_64/*.rpm streamd-linux-x64.rpm
