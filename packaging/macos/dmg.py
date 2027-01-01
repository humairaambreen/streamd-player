# How the window of streamd-macos-arm64.dmg looks. Read by dmgbuild.
files = ["dist/streamd.app"]
symlinks = {"Applications": "/Applications"}
icon = "dist/streamd.app/Contents/Resources/icon.icns"
background = "packaging/macos/dmg.png"  # dmg@2x.png is picked up by itself
format = "ULFO"
window_rect = ((200, 200), (640, 400))
icon_size = 128
text_size = 13
icon_locations = {"streamd.app": (170, 190), "Applications": (470, 190)}
default_view = "icon-view"
show_status_bar = show_tab_view = show_toolbar = show_pathbar = show_sidebar = False
