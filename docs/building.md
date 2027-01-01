# Building it yourself

You need [Rust](https://rustup.rs) and libmpv. ffmpeg and yt-dlp are used when they're there.

| | |
| --- | --- |
| macOS | `brew install mpv ffmpeg yt-dlp` |
| Ubuntu, Debian | `sudo apt install libmpv2 ffmpeg yt-dlp libssl-dev libxkbcommon-dev pkg-config` |
| Windows | Put `libmpv-2.dll` from [these builds](https://github.com/shinchiro/mpv-winbuild-cmake/releases) next to `streamd.exe` |

```sh
git clone https://github.com/humairaambreen/streamd-player
cd streamd-player
cargo run --release
```

`cargo test` runs the tests. Some are marked as ignored because they need the network, real films or the dubbing models. Each says how to run it.

## Finding your way around

| | |
| --- | --- |
| `src/main.rs` | The window: home, player, photos |
| `src/engine.rs` | Opening links and downloading them in parallel |
| `src/mpv.rs` | Playback, through libmpv |
| `src/ai.rs` | The dubbing pipeline and the list of models |
| `src/dub_engine.rs` | Speaking lines and checking them |
| `src/onnx_ai.rs` | Voice removal and other ONNX models |
| `src/party.rs`, `src/rtc.rs` | Watch together |
| `src/cast.rs`, `src/cast_send.rs` | Casting |
| `src/vault*.rs`, `src/archive.rs` | Encryption and locked folders |
| `src/update.rs` | Updates |
| `src/proc.rs` | Starting helper programs |
| `packaging/` | What turns a build into a release |
| `site/` | The website. The docs pages are made from `docs/` |

## The website

```sh
cd site
npm install
npm run build     # makes dist/site, and fetches the videos the first time
npm run share     # redraws the pictures shown when a link is shared
npm run deploy    # builds and publishes it to Cloudflare Pages
```

## Making a release

1. Change the version in `Cargo.toml` and add a section to `CHANGELOG.md`.
2. Tag it: `git tag v1.0.1 && git push --tags`

GitHub builds all three systems, installs each one on a clean machine, opens it, and only then publishes. Afterwards it checks that an older copy can update itself to the new one.
