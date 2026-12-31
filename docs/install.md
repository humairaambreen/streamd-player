# Install

Everything streamd needs comes with it. You don't have to install mpv, ffmpeg or anything else.

## Windows

You need Windows 10 or 11, 64-bit.

1. Download [streamd-windows-x64-setup.exe](https://github.com/humairaambreen/streamd-player/releases/latest/download/streamd-windows-x64-setup.exe) and open it.
2. Windows may show a blue "Windows protected your PC" box, because streamd isn't signed with a paid certificate. Click **More info**, then **Run anyway**.

It installs for your user only, so it never asks for an administrator password. There is also a [zip](https://github.com/humairaambreen/streamd-player/releases/latest/download/streamd-windows-x64.zip) you can unpack anywhere and run.

## macOS

You need a Mac with Apple silicon (M1 or newer) and macOS 15 or later.

1. Download [streamd-macos-arm64.zip](https://github.com/humairaambreen/streamd-player/releases/latest/download/streamd-macos-arm64.zip), open it, and drag streamd to Applications.
2. The first time you open it, macOS will say it can't check the app, because it isn't notarised by Apple. Go to **System Settings, Privacy & Security**, scroll down and click **Open Anyway**. You only do this once.

## Linux

You need a 64-bit Intel or AMD computer and a system from 2024 or later: Ubuntu 24.04, Debian 13, a current Fedora, Arch, or anything as new.

```sh
curl -LO https://github.com/humairaambreen/streamd-player/releases/latest/download/streamd-linux-x64.tar.gz
tar -xzf streamd-linux-x64.tar.gz
./streamd-linux-x64/install.sh
```

This puts streamd in `~/.local/opt/streamd` and adds it to your apps menu. It doesn't need root. To remove it, run `./streamd-linux-x64/install.sh --remove`.

## Check that it works

If something seems off, this lists what streamd found on your computer:

```sh
streamd --check
```

On Windows, run it from the install folder and send the result to a file, since streamd has no console of its own:

```bat
%LOCALAPPDATA%\Programs\streamd\streamd.exe --check > check.txt
```
