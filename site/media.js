// Picks the sharpest footage this screen can use and this browser can decode. Files are fetched whole, which makes
// looping and seeking instant everywhere, whatever the server thinks of byte ranges.
const footage = (() => {
  const small = Math.max(innerWidth, innerHeight) * Math.min(devicePixelRatio || 1, 2) < 1900 && innerWidth <= 760;
  const probe = document.createElement("video");
  const hevc = probe.canPlayType('video/mp4; codecs="hvc1.1.6.L150.90"') !== "";
  const kinds = small ? ["small"] : hevc ? ["hevc", "h264"] : ["h264"];
  const fetched = {};
  const get = (url) =>
    (fetched[url] ??= fetch(url).then((r) => {
      if (!r.ok) throw new Error(`${url}: ${r.status}`);
      return r.blob().then(URL.createObjectURL);
    }));
  const show = (video, url) =>
    new Promise((done, fail) => {
      video.addEventListener("loadeddata", done, { once: true });
      video.addEventListener("error", fail, { once: true });
      video.src = url;
      video.load();
    });
  return {
    small,
    // pictures are kept by browsers for a week: change the number when they change
    picture: (name) => `media/${name}${small ? ".small" : ""}.webp?2`,
    fetch: (name) => get(`${name}.${kinds[0]}.mp4`),
    async sound(audio, url) {
      audio.src = await get(url);
    },
    // Puts the film in the video element, falling back to the next kind if this browser can't play the first after all.
    async load(video, name) {
      for (const kind of kinds) {
        try {
          return await show(video, await get(`${name}.${kind}.mp4`));
        } catch {}
      }
    },
  };
})();
