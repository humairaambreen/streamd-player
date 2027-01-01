# Updates

When there's a new version, a line appears at the bottom left of the home screen. Click it, then **Download and install**, then **Restart streamd**. You can also look yourself in **Settings, About**.

![The About page in settings, with the version and Check for updates](images/settings-about.webp)

streamd checks once each time it starts. It never installs anything until you say so. Every download is checked against the checksum GitHub publishes, and thrown away if it doesn't match. If an update can't be finished, the old version is put back.

Your library, settings and dubs aren't touched.

## From the command line

```sh
streamd --update
```

## yt-dlp

Video sites change often, and yt-dlp has to keep up. streamd updates its own copy once a week.

## If it can't update itself

streamd has to be allowed to change its own folder. On a Mac, move it to Applications first. Otherwise, download the new version and install it over the old one.
