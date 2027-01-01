# When something's wrong

**A link won't play.** Try it again in a day. Sites change, and streamd updates yt-dlp weekly. Pages that need you to sign in, and services with copy protection like Netflix, won't work.

**The window doesn't open, or it says it can't start.** Update your graphics driver. streamd needs OpenGL 3.2 or newer.

**Dubbing is very slow.** Close other heavy apps. In **Settings, AI Features, Advanced options** you can see which graphics card streamd found. On a laptop with two, make sure Windows gives streamd the fast one (Settings, System, Display, Graphics).

**The dub stops with an error about a model.** A download may be incomplete. Remove that model under **Advanced options** and download it again.

**My friend can't join the party.** One of you may be on a network that blocks direct connections. A phone hotspot is a quick way to find out.

**It takes a lot of disk space.** **Settings, Storage** shows what's using it and lets you clear it.

![The Storage page in settings, showing what takes up space](images/settings-storage.webp)

## Where streamd keeps things

| | |
| --- | --- |
| Windows | `%APPDATA%\streamd` |
| macOS | `~/Library/Application Support/streamd` |
| Linux | `~/.config/streamd` |

## Report a problem

[Open an issue](https://github.com/humairaambreen/streamd-player/issues) and paste what `streamd --check` prints.
