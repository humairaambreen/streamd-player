<p align="center"><img src="assets/icon.png" width="128" alt=""></p>
<h1 align="center">streamd</h1>
<p align="center">A media player that can dub films into your language, on your own computer.</p>
<p align="center">
  <a href="https://humairaambreen.github.io/streamd-player/">Website</a> ·
  <a href="https://github.com/humairaambreen/streamd-player/releases/latest">Download</a> ·
  <a href="https://humairaambreen.github.io/streamd-player/docs/install.html">Docs</a>
</p>

![streamd's home screen, with Big Buck Bunny in front](docs/images/home.webp)

Paste a link, drop a file or open a torrent, and it plays. If the film isn't in your language, streamd can dub it. It keeps the actors' own voices, the music and the effects, and nothing gets uploaded anywhere.

You can [listen to a scene](https://humairaambreen.github.io/streamd-player/#film) in English and in the Hindi streamd made from it.

## Get it

| | |
| --- | --- |
| **Windows** 10 or 11 | [Installer](https://github.com/humairaambreen/streamd-player/releases/latest/download/streamd-windows-x64-setup.exe) or [zip](https://github.com/humairaambreen/streamd-player/releases/latest/download/streamd-windows-x64.zip) |
| **macOS** 15 or later, Apple silicon | [App](https://github.com/humairaambreen/streamd-player/releases/latest/download/streamd-macos-arm64.zip) |
| **Linux**, Ubuntu 24.04 or as new | [tar.gz](https://github.com/humairaambreen/streamd-player/releases/latest/download/streamd-linux-x64.tar.gz) |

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

![Choosing Hindi in the dubbing menu](docs/images/dub.webp)

Dubbing is the heavy part. It downloads 7.2 GB of models once, wants 8 GB of memory at the very least, and is slow without a good graphics card. It uses whichever card you have: NVIDIA, AMD, Intel or Apple.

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

## Licence

[GPL-3.0](LICENSE), or any later version. The Inter typeface is under the SIL Open Font License.
