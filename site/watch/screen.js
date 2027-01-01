// Plays the film's pieces as they arrive and keeps the picture where the host's is.
const Source = window.ManagedMediaSource ?? window.MediaSource;

const has = (bytes, word) => {
  const w = [...word].map((c) => c.charCodeAt(0));
  return bytes.findIndex((_, i) => w.every((c, k) => bytes[i + k] === c));
};
const kind = (init) => {
  const codecs = [];
  const at = has(init, "avcC");
  if (at > 0) codecs.push(`avc1.${[...init.subarray(at + 5, at + 8)].map((x) => x.toString(16).padStart(2, "0")).join("")}`);
  if (has(init, "mp4a") > 0) codecs.push("mp4a.40.2");
  return `video/mp4; codecs="${codecs.join(", ")}"`;
};

export const canPlay = Boolean(Source);

/** `video` must be handed over inside a tap, or phones won't let it make sound later. */
export const screen = (video, { said }) => {
  const media = new Source();
  video.disableRemotePlayback = true;
  video.src = URL.createObjectURL(media);
  video.play().catch(() => {});
  const ready = new Promise((done) => media.addEventListener("sourceopen", done, { once: true }));
  let buffer, type, film;
  let gen = 0;
  let next = 0;
  let over = false;
  let state = null;
  let at = 0;
  // Pieces that arrive slower than they play: ask the host for a smaller picture.
  let low = false;
  let ended = false;
  let fine = Infinity;

  // A real subtitle track, because on iPhones a full-screen video shows nothing else of the page.
  const subs = video.textTracks[0] ?? video.addTextTrack("subtitles", "Subtitles");
  subs.mode = "showing";
  let spoken = "";
  const speak = (words) => {
    if (words === spoken) return;
    spoken = words;
    for (const c of [...(subs.cues ?? [])]) subs.removeCue(c);
    if (!words) return;
    // It stays until the host's next line, which may be a long pause away.
    const safe = words.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    subs.addCue(new VTTCue(Math.max(0, Math.min(video.currentTime, host()) - 5), host() + 3600, safe));
  };

  const host = () => (state ? state.position + (state.paused ? 0 : (state.age_ms + performance.now() - at) / 1000) : 0);
  const held = (t) => {
    const b = video.buffered;
    for (let i = 0; i < b.length; i++) if (b.start(i) <= t + 0.1 && b.end(i) > t) return b.end(i);
    return 0;
  };
  const settle = () => new Promise((done) => (buffer.updating ? buffer.addEventListener("updateend", done, { once: true }) : done()));
  const change = async (what) => {
    await settle();
    what();
    await settle();
  };
  const clear = (from, to) => to > from && change(() => buffer.remove(from, to));

  const take = async (p) => {
    if (p.is === "init") {
      await ready;
      const t = kind(p.data);
      if (!Source.isTypeSupported(t)) throw new Error(`can't play ${t}`);
      if (!buffer) buffer = media.addSourceBuffer(t);
      else if (t !== type) await change(() => buffer.changeType(t));
      if (film !== undefined && film !== p.film) await clear(0, Infinity);
      if (film !== p.film) low = false;
      [type, film, gen, next] = [t, p.film, p.g, p.i];
      [ended, fine] = [false, performance.now() + 10000];
      await change(() => {
        buffer.timestampOffset = p.start;
        buffer.appendBuffer(p.data);
      });
    } else if (p.is === "film" && p.g === gen) {
      try {
        await change(() => buffer.appendBuffer(p.data));
      } catch (e) {
        if (e.name !== "QuotaExceededError") throw e;
        await clear(0, video.currentTime - 5);
        await change(() => buffer.appendBuffer(p.data));
      }
      next = p.i + 1;
      if (video.currentTime > 60) await clear(0, video.currentTime - 30);
    }
  };

  const fetching = async (party) => {
    let failures = 0;
    while (!over) {
      if (!state?.media || held(host()) > host() + 30) {
        await new Promise((done) => setTimeout(done, 300));
        continue;
      }
      try {
        const p = await party.film(gen, next, low);
        failures = 0;
        if (p.is === "end") ended = true;
        if (p.is === "init" || p.is === "film") {
          await take(p);
          said("");
        } else if (p.is === "failed") said("This one can't be played in a browser. Open the party in streamd instead");
        else if (p.is === "old") said("The host needs a newer streamd for this. You can still join from the app");
        if (p.is !== "init" && p.is !== "film") await new Promise((done) => setTimeout(done, 1000));
      } catch (e) {
        console.warn(e);
        if (++failures > 20) return;
        await new Promise((done) => setTimeout(done, 700));
      }
    }
  };

  const follow = setInterval(() => {
    if (!state?.media || !buffer) return;
    const want = host();
    const off = video.currentTime - want;
    const here = held(want) > 0;
    if (state.paused || ended || held(want) > want + 4) fine = Math.max(fine, performance.now());
    else if (performance.now() > fine + 5000) low = true;
    if (Math.abs(off) > (state.paused ? 0.3 : 1.5)) {
      if (here) video.currentTime = want;
    } else video.playbackRate = state.paused || Math.abs(off) < 0.15 ? 1 : off > 0 ? 0.94 : 1.06;
    if (state.paused && !video.paused) video.pause();
    if (!state.paused && video.paused && here) video.play().catch((e) => e.name === "NotAllowedError" && said("tap"));
  }, 250);

  return {
    fetching,
    host,
    follow(s) {
      state = s;
      at = performance.now();
      speak(s.media ? s.sub ?? "" : "");
    },
    subtitles(on) {
      subs.mode = on ? "showing" : "hidden";
    },
    stop() {
      over = true;
      speak("");
      clearInterval(follow);
      video.pause();
    },
  };
};
