<p align="center"><img src="assets/icon.png" width="128" alt=""></p>
<h1 align="center">streamd</h1>
<p align="center">A free, open source video player that dubs films into your language, on your own computer.</p>
<p align="center">
  <a href="https://streamd.pages.dev/">Website</a> ·
  <a href="https://github.com/humairaambreen/streamd-player/releases/latest">Download</a> ·
  <a href="https://streamd.pages.dev/docs/install">Docs</a> ·
  <a href="https://streamd.pages.dev/dub-a-movie">Dub a movie</a> ·
  <a href="https://streamd.pages.dev/compare">Next to VLC, mpv and PotPlayer</a>
</p>

![streamd's home screen, with Big Buck Bunny in front](docs/images/home.webp)

Paste a link, drop a file or open a torrent, and it plays. If the film isn't in your language, streamd can dub it. It keeps the actors' own voices, the music and the effects, and nothing gets uploaded anywhere.

You can [take a scene apart](https://streamd.pages.dev/how-dubbing-works) and hear it before and after the dub. That dub came from a 2020 MacBook Air with M1 and 8 GB, so your computer can probably do it faster.

## Get it

| | |
| --- | --- |
| **Windows** 10 or 11 | [Installer](https://github.com/humairaambreen/streamd-player/releases/latest/download/streamd-windows-x64-setup.exe) or [zip](https://github.com/humairaambreen/streamd-player/releases/latest/download/streamd-windows-x64.zip) |
| **macOS** 15 or later, Apple silicon | [Disk image](https://github.com/humairaambreen/streamd-player/releases/latest/download/streamd-macos-arm64.dmg) |
| **Linux**, Ubuntu 24.04 or as new | [.deb](https://github.com/humairaambreen/streamd-player/releases/latest/download/streamd-linux-x64.deb) for Ubuntu and Debian, [.rpm](https://github.com/humairaambreen/streamd-player/releases/latest/download/streamd-linux-x64.rpm) for Fedora, [tar.gz](https://github.com/humairaambreen/streamd-player/releases/latest/download/streamd-linux-x64.tar.gz) for the rest |

There's nothing else to install. Windows and macOS will warn you the first time, because I haven't paid for a signing certificate. [Here's what to click.](docs/install.md)

After that it tells you when there's a new version and updates itself if you say yes.

## What it does

![Sintel playing in streamd](docs/images/player.webp)

- **Plays** video, music and photos, links from most video sites, playlists, torrents and magnet links
- **Dubs** into 12 languages with each actor's own voice ([how, and what it needs](docs/dubbing.md))
- **Watches together** with friends, in step and with chat, without accounts
- **Casts** to Chromecast and smart TVs, and receives casts too
- **Saves** things for offline
- **Locks** folders behind a password, encrypted on disk

![Choosing a language in the dubbing menu](docs/images/dub.webp)

Dubbing is the heavy part. It downloads 7.2 GB of models once, wants 8 GB of memory at the very least, and is slow without a good graphics card. It uses whichever card you have: NVIDIA, AMD, Intel or Apple.

## Every screen

| | | |
| --- | --- | --- |
| ![Home](docs/images/home.webp)<br>Home | ![Home as a grid](docs/images/home-grid.webp)<br>Home as a grid | ![Searching](docs/images/search.webp)<br>Searching |
| ![Opening something](docs/images/add.webp)<br>Opening something | ![Link options](docs/images/add-options.webp)<br>Link options | ![Adding a torrent](docs/images/add-torrent.webp)<br>Adding a torrent |
| ![A folder](docs/images/folder.webp)<br>A folder | ![A new locked folder](docs/images/new-locked-folder.webp)<br>A new locked folder | ![A film's menu](docs/images/card-menu.webp)<br>A film's menu |
| ![Audio and dubbing](docs/images/menu-audio.webp)<br>Audio and dubbing | ![Subtitles](docs/images/menu-subtitles.webp)<br>Subtitles | ![Video](docs/images/menu-video.webp)<br>Video |
| ![Starting a party](docs/images/party-start.webp)<br>Starting a party | ![The party ID](docs/images/party-ready.webp)<br>The party ID | ![Joining a party](docs/images/party-join.webp)<br>Joining a party |
| ![Watching together](docs/images/party-chat.webp)<br>Watching together | ![In a party](docs/images/party-guest.webp)<br>In a party | ![The home menu](docs/images/home-menu.webp)<br>The home menu |
| ![Personalisation](docs/images/settings-personalisation.webp)<br>Personalisation | ![Profile](docs/images/settings-profile.webp)<br>Profile | ![Casting](docs/images/settings-casting.webp)<br>Casting |
| ![Watch Together](docs/images/settings-together.webp)<br>Watch Together | ![AI Features](docs/images/settings-ai.webp)<br>AI Features | ![AI, advanced](docs/images/settings-ai-advanced.webp)<br>AI, advanced |
| ![Storage](docs/images/settings-storage.webp)<br>Storage | ![Privacy](docs/images/settings-privacy.webp)<br>Privacy | ![About](docs/images/settings-about.webp)<br>About |

## Build it

With [Rust](https://rustup.rs) and libmpv installed:

```sh
git clone https://github.com/humairaambreen/streamd-player
cd streamd-player
cargo run --release
```

[More about building, and a map of the code](docs/building.md)

## Thanks

streamd stands on [mpv](https://mpv.io), [FFmpeg](https://ffmpeg.org), [yt-dlp](https://github.com/yt-dlp/yt-dlp), [llama.cpp](https://github.com/ggml-org/llama.cpp), [ONNX Runtime](https://onnxruntime.ai), [librqbit](https://github.com/ikatson/rqbit) and [egui](https://github.com/emilk/egui). The voices come from [Chatterbox](https://github.com/resemble-ai/chatterbox), the translation from Gemma, and the listening from Qwen.

The films in the pictures are Big Buck Bunny, Sintel, Cosmos Laundromat and Tears of Steel, © [Blender Foundation](https://studio.blender.org/films/), shared under Creative Commons Attribution.

Made by [Humaira Ambreen](https://humairaambreen.pages.dev/). [More about streamd and how it was built](https://humairaambreen.pages.dev/projects/streamd/).

## Licence

[GPL-3.0](LICENSE), or any later version. The Inter typeface is under the SIL Open Font License.
