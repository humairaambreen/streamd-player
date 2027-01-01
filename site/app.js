// The app's home screen, working in the page. Sizes, offsets and timing are the ones in src/main.rs.
(() => {
  const root = document.querySelector("[data-app]");
  if (!root) return;
  const films = [
    { name: "Tears of Steel", id: "steel", at: 38, ratio: 2.4 },
    { name: "Sintel", id: "sintel", at: 30, ratio: 2.347 },
    { name: "Big Buck Bunny", id: "bunny", at: 31, ratio: 16 / 9 },
    { name: "Cosmos Laundromat", id: "cosmos", at: 51, ratio: 2.388 },
  ].map((f) => ({ ...f, file: `films/${f.id}`, still: footage.picture(`card-${f.id}`), length: 90 }));
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const time = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
  const make = (tag, cls, html = "") => Object.assign(document.createElement(tag), { className: cls, innerHTML: html });
  const svg = (d, fill) =>
    `<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" ${fill ? 'fill="currentColor"' : 'fill="none" stroke="currentColor" stroke-width="1.5"'}>${d}</svg>`;
  const icon = {
    play: svg('<path d="M7.500 6v12l11-6z"/>', 1),
    pause: svg('<path d="M7 6h3.200v12H7zM13.800 6H17v12h-3.200z"/>', 1),
    back: svg('<path d="M14.500 6 8.500 12l6 6"/>'),
    prev: svg('<path d="M7 6h2v12H7zM18 6v12l-8-6z"/>', 1),
    next: svg('<path d="M15 6h2v12h-2zM6 6l8 6-8 6z"/>', 1),
    sound: svg(
      '<path d="M4 9.500v5h3.500L12 18V6L7.500 9.500z" fill="currentColor" stroke="none"/><path d="M14.500 9a4 4 0 0 1 0 6M17 7a7 7 0 0 1 0 10"/>',
    ),
    mute: svg(
      '<path d="M4 9.500v5h3.500L12 18V6L7.500 9.500z" fill="currentColor" stroke="none"/><path d="m15 9.500 5 5m0-5-5 5"/>',
    ),
    full: svg('<path d="M9 5H5v4m10-4h4v4M9 19H5v-4m10 4h4v-4"/>'),
    home: svg('<path d="M5.500 11.500 12 5.500l6.500 6M7.200 10.500V18h9.600v-7.500"/>'),
    search: svg('<circle cx="10.500" cy="10.500" r="5.200"/><path d="m14.300 14.300 3.700 3.700"/>'),
  };

  const stage = root.querySelector(".stage-view");
  const cards = [];
  const addCard = (film) => {
    const el = make("div", film ? "card" : "card paper");
    if (film) {
      el.innerHTML = `<div class="shape"><img alt="${film.name}" draggable="false" src="${film.still}"><div class="fade"></div>
        <span class="title"></span><span class="clock"></span><i class="track"><b></b></i>
        <button class="again" tabindex="-1">Start Over</button><span class="go">${icon.play}</span><div class="dim"></div></div><div class="echo"><img alt="" draggable="false" src="${film.still}"></div>`;
      el.querySelector(".title").textContent = film.name.slice(0, 28);
      el.querySelector(".shape").style.aspectRatio = film.ratio;
    } else {
      el.innerHTML = `<div class="shape"><form class="bar"><input aria-label="Paste a link or open a file" placeholder="Paste a link or open a file" autocomplete="off" spellcheck="false"><button aria-label="Open">${svg('<path d="M12 5.500v13M5.500 12h13" stroke-width="2"/>')}</button></form><p class="note">Yours opens right here. Nothing is uploaded</p><div class="dim"></div></div><div class="echo"></div>`;
    }
    stage.append(el);
    cards.push({ el, film });
    if (film) refresh(cards.at(-1));
  };
  const refresh = ({ el, film }) => {
    el.querySelector(".clock").textContent = film.length ? `${time(film.at)} / ${time(film.length)}` : "";
    el.querySelector(".track b").style.transform = `scaleX(${film.length ? film.at / film.length : 0})`;
    el.querySelector(".again").hidden = film.at < 1;
  };
  addCard(null);
  films.forEach(addCard);

  // ---- the carousel
  let target = 3,
    pos = 3,
    running = 0,
    last = 0,
    W = 0,
    H = 0;
  const place = () => {
    const scale = Math.min(1.35, Math.max(W < 520 ? 0.62 : 0.85, W / 960)),
      cw = 400 * scale;
    cards.forEach(({ el }, i) => {
      const d = i - pos,
        a = Math.abs(d),
        near = a <= 1;
      const w = near ? 400 - 112 * a : 288 - 68 * Math.min(a - 1, 1);
      const x = Math.sign(d) * (near ? 340 * a : 340 + 215 * (a - 1)) * scale;
      el.style.width = `${cw}px`;
      el.style.transform = `translate(${W / 2 - cw / 2 + x}px, ${H / 2 - 34 - (cw * 9) / 32}px) scale(${w / 400})`;
      el.style.zIndex = 100 - Math.round(a * 10);
      el.style.visibility = a > 2.6 ? "hidden" : "";
      el.style.setProperty("--dim", near ? a * 0.45 : Math.min(0.45 + (a - 1) * 0.25, 0.78));
      el.classList.toggle("front", i === target && a < 0.15);
    });
  };
  const tick = (now) => {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    pos += (target - pos) * Math.min(dt * 6, 1);
    if (Math.abs(target - pos) < 0.002 || calm) pos = target;
    place();
    running = pos === target ? 0 : requestAnimationFrame(tick);
  };
  const go = (i) => {
    target = Math.max(0, Math.min(cards.length - 1, i));
    root.classList.add("used");
    homeButton.style.opacity = target ? 1 : 0;
    if (!running) {
      last = performance.now();
      running = requestAnimationFrame(tick);
    }
  };

  // ---- two fingers on a trackpad: one card for every 38 px, at most every 260 ms. Up and down still scrolls the page.
  let pushed = 0,
    stepped = 0;
  stage.addEventListener(
    "wheel",
    (e) => {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault();
      pushed += e.deltaX;
      const now = performance.now();
      if (now - stepped < 260) return;
      if (Math.abs(pushed) > 38) {
        go(target + Math.sign(pushed));
        pushed = 0;
        stepped = now;
      }
    },
    { passive: false },
  );

  // ---- a finger or the mouse: the cards follow it, then settle
  let drag = null,
    dragged = false;
  stage.addEventListener("pointerdown", (e) => {
    if (e.target.closest("input, button") || e.button) return;
    drag = { x: e.clientX, from: pos, v: 0, last: e.clientX, t: e.timeStamp };
    dragged = false;
  });
  addEventListener("pointermove", (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x;
    if (!dragged && Math.abs(dx) < 6) return;
    if (!dragged) {
      dragged = true;
      stage.setPointerCapture?.(e.pointerId);
      cancelAnimationFrame(running);
      running = 0;
      root.classList.add("held");
    }
    drag.v = 0.7 * drag.v + (0.3 * (e.clientX - drag.last)) / Math.max(1, e.timeStamp - drag.t);
    drag.last = e.clientX;
    drag.t = e.timeStamp;
    const step = 340 * Math.min(1.35, Math.max(W < 520 ? 0.62 : 0.85, W / 960));
    pos = Math.max(-0.25, Math.min(cards.length - 0.75, drag.from - dx / step));
    target = Math.max(0, Math.min(cards.length - 1, Math.round(pos)));
    place();
  });
  const drop = () => {
    if (!drag) return;
    const v = drag.v;
    drag = null;
    root.classList.remove("held");
    if (dragged) go(Math.abs(v) > 0.35 ? Math.round(pos - Math.sign(v) * 0.5) : Math.round(pos));
  };
  addEventListener("pointerup", drop);
  addEventListener("pointercancel", drop);

  // ---- a click: a side card comes to the middle, the middle one opens
  stage.addEventListener("click", (e) => {
    if (dragged) {
      dragged = false;
      return;
    }
    const i = cards.findIndex((c) => c.el.contains(e.target));
    if (i < 0) return;
    if (i !== target) return go(i);
    const { film } = cards[i];
    if (!film) return;
    if (e.target.closest(".again")) film.at = 0;
    open(cards[i]);
  });
  root.addEventListener("keydown", (e) => {
    if (e.target.matches("input") || e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key;
    const hit = now
      ? {
          ArrowLeft: () => skip(-10),
          j: () => skip(-10),
          ArrowRight: () => skip(10),
          l: () => skip(10),
          " ": toggle,
          k: toggle,
          m: mute,
          f: full,
          Escape: close,
        }[k]
      : {
          ArrowLeft: () => go(target - 1),
          ArrowRight: () => go(target + 1),
          Enter: () => e.target === root && cards[target].film && open(cards[target]),
        }[k];
    if (hit) {
      e.preventDefault();
      hit();
    }
  });

  // ---- your own file or link
  const form = stage.querySelector("form"),
    field = form.querySelector("input"),
    note = stage.querySelector(".note");
  const picker = Object.assign(make("input"), { type: "file", accept: "video/*,audio/*" });
  const add = (name, src) => {
    addCard({ name, src, still: "", at: 0, length: 0, ratio: 16 / 9, own: true });
    const c = cards.at(-1);
    c.el.classList.add("own");
    pos = target = cards.length - 1;
    homeButton.style.opacity = 1;
    place();
    open(c);
  };
  form.onsubmit = (e) => {
    e.preventDefault();
    const link = field.value.trim();
    if (!link) return picker.click();
    if (/^https?:\/\/\S+\.(mp4|webm|m4v|mov|mp3|m4a)(\?\S*)?$/i.test(link)) {
      field.value = "";
      return add(decodeURIComponent(link.split("/").pop().split("?")[0]), link);
    }
    note.textContent = "A web page can't play that one. The app can";
  };
  field.oninput = () => (note.textContent = "Yours opens right here. Nothing is uploaded");
  const take = (file) => file && add(file.name.replace(/\.\w+$/, ""), URL.createObjectURL(file));
  picker.onchange = () => {
    take(picker.files[0]);
    picker.value = "";
  };
  root.addEventListener("dragover", (e) => e.preventDefault());
  root.addEventListener("drop", (e) => {
    e.preventDefault();
    take(e.dataTransfer.files[0]);
  });

  // ---- the buttons at the bottom right
  const corner = make(
    "div",
    "corner",
    `<input aria-label="Search" placeholder="Search"><button aria-label="Search">${icon.search}</button><button aria-label="Home">${icon.home}</button>`,
  );
  root.querySelector(".window-body").append(corner);
  const [find, findButton, homeButton] = corner.children;
  findButton.onclick = () => {
    if (corner.classList.toggle("open")) find.focus();
    else find.value = "";
  };
  find.oninput = () => {
    const q = find.value.trim().toLowerCase();
    const i = cards.findIndex((c) => c.film?.name.toLowerCase().includes(q));
    if (q && i > 0) go(i);
  };
  find.onkeydown = (e) => {
    if (e.key === "Escape") findButton.onclick();
    if (e.key === "Enter" && cards[target].film) open(cards[target]);
  };
  homeButton.onclick = () => go(0);

  // ---- the player. The card grows to fill the window in 520 ms, and shrinks back where it came from
  const view = make(
    "div",
    "player",
    `<div class="veil"></div><div class="picture"><video playsinline preload="none"></video></div>
    <div class="chrome"><div class="head"><button data-do="close" aria-label="Back">${icon.back}</button><span></span></div>
    <div class="foot"><input class="seek" type="range" min="0" max="1000" value="0" aria-label="Position"><div class="keys">
    <button data-do="before" aria-label="Previous">${icon.prev}</button><button data-do="toggle" aria-label="Play or pause">${icon.pause}</button><button data-do="after" aria-label="Next">${icon.next}</button>
    <button data-do="less">−10</button><button data-do="more">+10</button><button data-do="mute" aria-label="Mute">${icon.sound}</button><input class="volume" type="range" min="0" max="100" value="70" aria-label="Volume"><span class="now"></span>
    <button data-do="full" class="last" aria-label="Full screen">${icon.full}</button></div></div></div>`,
  );
  root.querySelector(".window-body").append(view);
  const q = (s) => view.querySelector(s),
    video = q("video"),
    picture = q(".picture"),
    veil = q(".veil"),
    seek = q(".seek"),
    volume = q(".volume");
  let now = null,
    hide = 0;
  const ease = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
  const grow = (from, to, done) => {
    const start = performance.now(),
      card = now.el.querySelector(".shape").getBoundingClientRect(),
      box = view.getBoundingClientRect();
    const r = now.film.ratio,
      fw = Math.min(W, H * r),
      fh = fw / r,
      sx = card.width / fw;
    const x = card.left + card.width / 2 - (box.left + W / 2),
      y = card.top + card.height / 2 - (box.top + H / 2);
    picture.style.width = `${fw}px`;
    picture.style.height = `${fh}px`;
    const step = (t) => {
      const p = calm ? 1 : Math.min((t - start) / 520, 1),
        e = from + (to - from) * ease(Math.max(0, p));
      picture.style.transform = `translate(-50%, -50%) translate(${x * (1 - e)}px, ${y * (1 - e)}px) scale(${sx + (1 - sx) * e})`;
      veil.style.opacity = e;
      if (p < 1) requestAnimationFrame(step);
      else done();
    };
    requestAnimationFrame(step);
  };
  const wake = () => {
    view.classList.add("awake");
    clearTimeout(hide);
    hide = setTimeout(() => !video.paused && view.classList.remove("awake"), 2200);
  };
  const load = async (film) => {
    if (film.own) video.src = film.src;
    else await footage.load(video, film.file);
    if (now?.film === film) video.play().catch(() => {});
  };
  // The film in the middle is fetched as soon as the pointer comes near, so a click plays it at once.
  root.addEventListener(
    "pointerenter",
    () => cards[target].film?.file && footage.fetch(cards[target].film.file).catch(() => {}),
  );
  function open(card) {
    if (now) return;
    now = card;
    root.focus({ preventScroll: true });
    q(".head span").textContent = card.film.name;
    video.poster = card.film.still;
    load(card.film);
    video.volume = volume.value / 100;
    const at = card.film.at;
    video.onloadedmetadata = () => {
      video.currentTime = at;
      if (card.film.own && video.videoWidth) {
        card.film.ratio = video.videoWidth / video.videoHeight;
        grow(1, 1, () => {});
      }
    };
    view.classList.add("on");
    card.el.classList.add("away");
    grow(0, 1, () => wake());
  }
  function close() {
    if (!now || view.classList.contains("leaving")) return;
    if (document.fullscreenElement) document.exitFullscreen();
    video.pause();
    view.classList.add("leaving");
    view.classList.remove("awake");
    now.film.at = video.ended ? 0 : video.currentTime || now.film.at;
    if (video.duration) now.film.length = video.duration;
    refresh(now);
    grow(1, 0, () => {
      now.el.classList.remove("away");
      view.classList.remove("on", "leaving");
      video.removeAttribute("src");
      video.load();
      now = null;
    });
  }
  const toggle = () => {
    video.paused ? video.play() : video.pause();
    wake();
  };
  const skip = (s) => {
    video.currentTime += s;
    wake();
  };
  const mute = () => {
    video.muted = !video.muted;
    wake();
  };
  const full = () =>
    document.fullscreenElement ? document.exitFullscreen() : root.querySelector(".window-body").requestFullscreen?.();
  const other = (by) => {
    const i = Math.max(1, Math.min(cards.length - 1, target + by));
    if (i === target) return skip(by * 1e4);
    close();
    setTimeout(
      () => {
        go(i);
        setTimeout(() => open(cards[i]), 420);
      },
      calm ? 20 : 560,
    );
  };
  const act = {
    close,
    toggle,
    mute,
    full,
    less: () => skip(-10),
    more: () => skip(10),
    before: () => other(-1),
    after: () => other(1),
  };
  view.addEventListener("click", (e) => {
    const b = e.target.closest("[data-do]");
    if (b) act[b.dataset.do]();
    else if (!e.target.closest("input")) toggle();
  });
  view.addEventListener("pointermove", wake);
  video.onplay = video.onpause = () => (q('[data-do="toggle"]').innerHTML = video.paused ? icon.play : icon.pause);
  video.onvolumechange = () =>
    (q('[data-do="mute"]').innerHTML = video.muted || !video.volume ? icon.mute : icon.sound);
  video.ontimeupdate = () => {
    if (!now) return;
    const d = video.duration || now.film.length || 0;
    q(".now").textContent = `${time(video.currentTime)} / ${time(d)}`;
    if (d) {
      seek.value = (video.currentTime / d) * 1000;
      seek.style.setProperty("--at", video.currentTime / d);
    }
  };
  seek.oninput = () => {
    video.currentTime = (seek.value / 1000) * (video.duration || 0);
    wake();
  };
  volume.oninput = () => {
    video.muted = false;
    video.volume = volume.value / 100;
    volume.style.setProperty("--at", video.volume);
    wake();
  };

  new IntersectionObserver(([e]) => {
    if (!e.isIntersecting && now && !document.fullscreenElement) video.pause();
  }).observe(root);
  new ResizeObserver(() => {
    W = stage.clientWidth;
    H = stage.clientHeight;
    place();
    if (now) grow(1, 1, () => {});
  }).observe(stage);
})();
