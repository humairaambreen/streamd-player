# Playlists and catalogs

Paste the address of a playlist and it becomes a folder on the home screen. You can search it, and **Refresh** inside the folder fetches it again without losing your place in anything.

![A folder called Blender films with four films in it](images/folder.webp)

streamd doesn't come with any channels or films. Only add sources you're allowed to watch.

## M3U playlists

```m3u
#EXTM3U
#EXTINF:-1 group-title="News" tvg-logo="https://media.example.org/news.png",My News Channel
https://media.example.org/news/index.m3u8
#EXTINF:-1 group-title="Films",My film
https://media.example.org/film.mp4
```

Entries that aren't valid public HTTPS addresses are skipped, and streamd tells you how many.

## Your own catalog

For your own collection, put a JSON file like this on any web server with HTTPS:

```json
{
  "version": 1,
  "name": "My films",
  "items": [
    { "name": "Nature Live", "group": "Channels", "url": "https://media.example.org/nature/index.m3u8" },
    { "name": "A short film", "group": "Films", "url": "./short-film.mp4" }
  ]
}
```

`version`, `name` and `items` are required, and each item needs a `name` and a `url`. `group` is optional. Addresses can be relative to the file.

## Web pages with several videos

Paste the page's address. If streamd finds more than one video on it, they become a folder too, and **Next** goes to the next one.

## Limits

- 2 MB and 10,000 entries for each playlist
- Public HTTPS addresses only. Servers on your own network, like a NAS, don't work as catalogs yet
- Pages that need you to sign in don't work

Playlists can come from anyone, so streamd never runs scripts from them, and sends no cookies when it fetches them. The video files are still opened by mpv and ffmpeg, so stick to sources you trust.
