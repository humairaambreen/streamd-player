// Through the screen: one camera move through nine worlds, each inside a screen of the one before.
// Every frame the whole nest is drawn again at its true size, so edges and words stay sharp at any zoom
// and a screen is the next world, to the pixel, rather than a picture of it.
(() => {
  if (!document.documentElement.classList.contains("live")) return;
  const $ = (q) => document.querySelector(q),
    track = $("#track"),
    stage = $(".stage"),
    cv = $("#world"),
    g = cv.getContext("2d", { alpha: false });
  const BG = "#0e0e0f",
    TEXT = "#e8e8e3",
    CARD = "#252528",
    HAIR = "rgba(232,232,227,.1)",
    TAU = Math.PI * 2;
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)),
    mix = (a, b, t) => a + (b - a) * t;
  const ramp = (x, a, b) => {
    const t = clamp((x - a) / (b - a));
    return t * t * (3 - 2 * t);
  };
  const clock = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;

  // ---- Footage ----
  // Unpacked once, up front, so nothing has to be decoded in the middle of the flight.
  const stills = {};
  const still = (name) => {
    const i = new Image();
    stills[name] = i;
    i.onload = () => {
      const c = canvas(i.naturalWidth, i.naturalHeight);
      c.getContext("2d").drawImage(i, 0, 0);
      stills[name] = c;
      reflection(name);
      dirty = true;
    };
    i.src = footage.picture(name);
  };
  // Each clip is a short loop whose end runs into its start, so it never has to jump.
  const clip = (name, loop = true) => {
    const v = document.createElement("video");
    Object.assign(v, { muted: true, playsInline: true, loop, preload: "auto" });
    const c = { v, on: false, loading: null, frame: null, at: -1 };
    for (const e of ["loadeddata", "seeked"]) v.addEventListener(e, () => (dirty = true));
    c.load = () => (c.loading ??= footage.load(v, `media/${name}`));
    return c;
  };
  const clips = { bunny: clip("bunny"), cosmos: clip("cosmos"), sintel: clip("sintel") };
  const talk = clip("scene", false),
    hindi = new Audio();
  // A browser may have no picture to give while a video loads or seeks. The still is the loop's first frame, so nobody notices.
  const steady = (v) => v.readyState > 1 && !v.seeking;
  // Each new frame is copied once and drawn from there, however many screens show it.
  const copy = (c) => {
    const { v } = c;
    if (!steady(v) || v.currentTime === c.at) return c.frame;
    c.frame ??= canvas(v.videoWidth, v.videoHeight);
    if (c.frame.width !== v.videoWidth) Object.assign(c.frame, { width: v.videoWidth, height: v.videoHeight });
    c.frame.getContext("2d", { alpha: false }).drawImage(v, 0, 0);
    c.at = v.currentTime;
    return c.frame;
  };
  const picture = (name) => (clips[name] && copy(clips[name])) || stills[name];
  const play = (c, on) => {
    if (on) c.load();
    if (on !== c.on) {
      c.on = on;
      if (on) c.v.play().catch(() => (c.on = false));
      else c.v.pause();
    }
  };
  // The bridge scene follows the scroll. Winding a video back and forth leaves holes, so it is a row of pictures instead.
  const BRIDGE = 37,
    bridge = [];
  for (let n = 1; n <= BRIDGE; n++) {
    const i = new Image();
    i.src = `media/bridge${footage.small ? "-small" : ""}/${String(n).padStart(2, "0")}.webp?2`;
    i.decode()
      .then(() => {
        const c = canvas(i.naturalWidth, i.naturalHeight);
        c.getContext("2d").drawImage(i, 0, 0);
        bridge[n - 1] = c;
        dirty = true;
      })
      .catch(() => {});
  }
  let bridgeAt = 0;
  const bridgeFrame = () => {
    for (let d = 0; d < BRIDGE; d++) {
      const f = bridge[bridgeAt - d] || bridge[bridgeAt + d];
      if (f) return f;
    }
    return null;
  };

  // ---- Drawing helpers ----
  const size = (s) => [
    s.videoWidth || s.naturalWidth || s.width || 0,
    s.videoHeight || s.naturalHeight || s.height || 0,
  ];
  // Fills the box w x h centred on x, y; the film keeps its shape and the surplus is cut off.
  const cover = (s, x, y, w, h) => {
    if (!s) return;
    const [a, b] = size(s);
    if (!a) {
      g.fillStyle = "#000";
      g.fillRect(x - w / 2, y - h / 2, w, h);
      return;
    }
    const r = Math.min(a / w, b / h);
    g.drawImage(s, (a - w * r) / 2, (b - h * r) / 2, w * r, h * r, x - w / 2, y - h / 2, w, h);
  };
  const box = (x, y, w, h, fill) => {
    g.fillStyle = fill;
    g.fillRect(x - w / 2, y - h / 2, w, h);
  };
  const edge = (x, y, w, h, c = HAIR, l = 1) => {
    g.strokeStyle = c;
    g.lineWidth = l;
    g.strokeRect(x - w / 2, y - h / 2, w, h);
  };
  const words = (t, x, y, px, c = TEXT, align = "left", weight = 400) => {
    g.font = `${weight} ${px}px Inter, system-ui, sans-serif`;
    g.textAlign = align;
    g.textBaseline = "alphabetic";
    g.fillStyle = c;
    g.fillText(t, x, y);
  };
  const canvas = (w, h) => {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    return c;
  };
  // A very small copy drawn large is a blur that costs nothing.
  const blur = (src, w, h) => {
    const c = canvas(w, h),
      x = c.getContext("2d");
    x.drawImage(src, 0, 0, w, h);
    return c;
  };
  const reflections = {},
    warm = canvas(2, 2).getContext("2d");
  const reflection = (name) => {
    if (reflections[name] || !size(stills[name])[0]) return reflections[name];
    let s = blur(stills[name], 150, 75);
    for (const n of [
      [38, 19],
      [10, 6],
      [5, 4],
    ])
      s = blur(s, ...n);
    for (const n of [
      [20, 12],
      [80, 48],
      [200, 120],
    ])
      s = blur(s, ...n);
    const c = canvas(240, 150),
      x = c.getContext("2d");
    x.translate(0, 150);
    x.scale(1, -1);
    x.drawImage(s, 20, 0, 200, 150);
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.globalCompositeOperation = "destination-in";
    let f = x.createLinearGradient(0, 0, 0, 150);
    f.addColorStop(0, "rgba(0,0,0,.3)");
    f.addColorStop(1, "transparent");
    x.fillStyle = f;
    x.fillRect(0, 0, 240, 150);
    f = x.createLinearGradient(0, 0, 240, 0);
    f.addColorStop(0, "transparent");
    f.addColorStop(0.22, "#000");
    f.addColorStop(0.78, "#000");
    f.addColorStop(1, "transparent");
    x.fillStyle = f;
    x.fillRect(0, 0, 240, 150);
    return (reflections[name] = c);
  };

  ["bunny", "sintel", "cosmos", "steel"].forEach(still);

  // ---- The worlds ----
  // Each world is a box that covers the window and has the same shape as the screen it is seen in.
  // `hole` is that next screen, in the world's own units with 0,0 in the middle.
  let sharp = 1,
    fine = 1,
    W = 1,
    H = 1,
    tall = false,
    dpr = 1,
    home,
    party,
    room,
    tiles = [],
    hex,
    P0a,
    P0b,
    logoSize;
  const shape = (a) => (W / H > a ? [W, W / a] : [H * a, H]);
  const worlds = Array.from({ length: 9 }, () => ({}));
  const layout = () => {
    W = stage.clientWidth;
    H = stage.clientHeight;
    tall = W < H || W <= 700;
    dpr = Math.min(devicePixelRatio || 1, 2) * sharp;
    cv.width = Math.round(W * dpr);
    cv.height = Math.round(H * dpr);
    // the logo is drawn by the graphics card and costs next to nothing, so it always gets every pixel
    fine = Math.min(devicePixelRatio || 1, 2);
    logo.width = Math.round(W * fine);
    logo.height = Math.round(H * fine);
    const set = (i, a, hole) => {
      const [w, h] = a ? shape(a) : [W, H];
      Object.assign(worlds[i], { w, h, hole });
    };
    const ww = tall ? W * 0.92 : Math.min(W * 0.84, H * 1.34),
      wh = tall ? H * 0.58 : ww * 0.614,
      bar = tall ? 26 : Math.max(26, ww * 0.025);
    const k = clamp(ww / 960, 0.85, 1.35);
    home = { ww, wh, bar, k };
    logoSize = tall ? Math.min(W, H * 0.5) : Math.min(H * 0.86, W * 0.5);
    P0a = tall ? [0, -H * 0.17] : [W * 0.2, 0];
    P0b = tall ? [0, -H * 0.19] : [0, -H * 0.17];
    const hw = (logoSize * (tall ? 0.135 : 0.185) * W) / ww;
    set(0, 0, { x: P0a[0], y: P0a[1], w: hw, h: (hw * H) / W });
    set(1, 0, { x: 0, y: bar / 2 - 34 * k, w: 400 * k, h: 225 * k });
    set(2, 16 / 9, 0);
    const a = worlds[2],
      mw = tall ? 250 : a.w * 0.25;
    a.hole = { x: tall ? 84 : a.w * 0.205, y: tall ? -a.h * 0.035 : -a.h * 0.02, w: mw, h: mw / 2.4 };
    set(3, 2.4, 0);
    const b = worlds[3],
      bw = tall ? 250 : Math.min(b.w * 0.2, W * 0.32);
    b.hole = {
      x: tall ? 115 : Math.min(b.w * 0.2, W * 0.5 - bw * 0.56),
      y: -b.h * (tall ? 0.2 : 0.16),
      w: bw,
      h: bw / 1.6,
    };
    set(4, 1.6, 0);
    const c = worlds[4],
      cw = tall ? W * 0.5 : W * 0.2;
    c.hole = { x: 0, y: tall ? -H * 0.1 : -H * 0.03, w: cw, h: cw / 1.5 };
    party = tall
      ? [
          { x: -W * 0.1, y: -H * 0.31, w: W * 0.74, d: 0.24 },
          { x: W * 0.1, y: H * 0.115, w: W * 0.74, d: 0.32 },
        ]
      : [
          { x: -W * 0.285, y: -H * 0.1, w: W * 0.38, d: 0.32 },
          { x: W * 0.29, y: H * 0.02, w: W * 0.38, d: 0.24 },
        ];
    set(5, 1.5, 0);
    const tw = tall ? W * 0.78 : Math.min(W * 0.46, H * 0.74);
    worlds[5].hole = { x: tall ? 0 : W * 0.04, y: tall ? -H * 0.2 : -H * 0.14, w: tw, h: (tw * 9) / 16 };
    room = {
      lx: tall ? W * 0.06 : W * 0.2,
      ly: tall ? H * 0.13 : H * 0.22,
      lw: tall ? W * 0.5 : Math.min(W * 0.25, H * 0.42),
    };
    set(6, 16 / 9, 0);
    const e = worlds[6],
      q = e.h / 9,
      hc = tall ? [7, 2, 3, 4] : [8, 2, 5, 4]; // first column, first row, columns, rows
    e.hole = { x: (hc[0] + hc[2] / 2 - 8) * q, y: (hc[1] + hc[3] / 2 - 4.5) * q, w: hc[2] * q, h: hc[3] * q };
    tiles = [];
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let y = 0; y < 9; y++)
      for (let x = 0; x < 16; x++)
        if (x < hc[0] || x >= hc[0] + hc[2] || y < hc[1] || y >= hc[1] + hc[3])
          tiles.push({ x: (x - 7.5) * q, y: (y - 4) * q, u: x / 16, v: y / 9, t: rnd() * 0.78, r: rnd() - 0.5, q });
    set(7, hc[2] / hc[3], 0);
    const vw = tall ? W * 0.84 : Math.min(W * 0.46, H * 0.74);
    worlds[7].hole = { x: 0, y: tall ? -H * 0.08 : -H * 0.03, w: vw, h: vw / 2.4 };
    set(8, 2.4, 0);
    for (let i = 0; i < 8; i++) {
      const h = worlds[i].hole;
      worlds[i].k = h.w / worlds[i + 1].w;
      worlds[i].leg = Math.log(1 / worlds[i].k);
    }
    {
      // the light of the television on the wall and the floor, painted once at half size
      const w = worlds[5],
        h = w.hole,
        c = (room.light = canvas(Math.ceil(w.w / 2), Math.ceil(w.h / 2))),
        x = c.getContext("2d"),
        cy = h.y + h.h * 0.8,
        cw = h.w * 1.25;
      x.setTransform(0.5, 0, 0, 0.5, w.w / 4, w.h / 4);
      let f = x.createRadialGradient(h.x, h.y, h.w * 0.2, h.x, h.y, w.w * 0.5);
      f.addColorStop(0, "rgba(96,90,82,.62)");
      f.addColorStop(0.55, "rgba(46,44,42,.42)");
      f.addColorStop(1, "rgba(14,14,15,0)");
      x.fillStyle = f;
      x.fillRect(-w.w / 2, -w.h / 2, w.w, w.h);
      f = x.createLinearGradient(0, cy, 0, w.h * 0.5);
      f.addColorStop(0, "rgba(84,79,74,.4)");
      f.addColorStop(1, "rgba(14,14,15,0)");
      x.beginPath();
      x.moveTo(h.x - cw * 0.5, cy + h.h * 0.2);
      x.lineTo(h.x + cw * 0.5, cy + h.h * 0.2);
      x.lineTo(h.x + cw * 1.1, w.h * 0.5);
      x.lineTo(h.x - cw * 1.1, w.h * 0.5);
      x.clip();
      x.fillStyle = f;
      x.fillRect(-w.w / 2, cy, w.w, w.h);
      const m = c.cloneNode().getContext("2d");
      m.canvas.width = c.width;
      m.canvas.height = c.height;
      m.setTransform(c.width / 2, 0, 0, c.height / 2, c.width / 2, c.height / 2);
      f = m.createRadialGradient(0, 0, 0.45, 0, 0, 1);
      f.addColorStop(0, "#000");
      f.addColorStop(1, "transparent");
      m.fillStyle = f;
      m.fillRect(-1, -1, 2, 2);
      const q = c.cloneNode().getContext("2d");
      q.canvas.width = c.width;
      q.canvas.height = c.height;
      q.drawImage(c, 0, 0);
      q.globalCompositeOperation = "destination-in";
      q.drawImage(m.canvas, 0, 0);
      room.light = q.canvas;
    }
    homeHole = { ...worlds[0].hole };
    route(false);
    const u = canvas(900, 900),
      x = u.getContext("2d");
    x.font = "15px ui-monospace, Menlo, monospace";
    x.fillStyle = "rgba(232,232,227,.13)";
    for (let r = 0; r < 38; r++) {
      let s = "";
      for (let n = 0; n < 34; n++)
        s +=
          Math.floor(rnd() * 256)
            .toString(16)
            .padStart(2, "0") + " ";
      x.fillText(s, 6, 20 + r * 24);
    }
    hex = u;
    look.reach = clamp(Math.min(W, H) * 0.022, 12, 24);
    look.room = 1 + (2 * look.reach) / Math.min(W, H) + 0.004;
    unit = H * (tall ? 0.95 : 1.15);
    deep = worlds[8].at + 0.12;
    down = deep * unit + H * 0.5;
    up = H * 3.8;
    track.style.height = `${down + up + H * 1.5}px`;
    dirty = true;
  };
  // On the way back the first leg is four times longer in zoom, so everything shrinks to a point before the logo closes round it.
  const FAR = Math.log(3.5);
  let homeHole,
    returning = false;
  const route = (back) => {
    const w = worlds[0],
      f = back ? Math.exp(-FAR) : 1,
      P = back ? P0b : P0a;
    returning = back;
    w.hole = { x: P[0], y: P[1], w: homeHole.w * f, h: homeHole.h * f };
    w.k = w.hole.w / worlds[1].w;
    w.leg = Math.log(1 / w.k);
    let d = 0;
    worlds.forEach((w) => {
      w.at = d;
      d += w.leg || 0;
    });
    dirty = true;
  };
  let unit,
    deep,
    down,
    up,
    dirty = true;

  // ---- Camera: depth is the logarithm of the zoom, so equal scrolling is equal speed everywhere ----
  const centre = (i, u) => {
    // middle of the view in world i, when flying straight at its hole
    if (i === 8 || u <= 0) return [0, 0];
    const w = worlds[i],
      f = (1 - Math.exp(w.at - u)) / (1 - w.k);
    return [w.hole.x * f, w.hole.y * f];
  };
  const inside = (u) => {
    let i = 0;
    while (i < 8 && u >= worlds[i + 1].at) i++;
    return i;
  };
  const carry = (p, a, b) => {
    while (a < b) {
      const w = worlds[a++];
      p = [(p[0] - w.hole.x) / w.k, (p[1] - w.hole.y) / w.k];
    }
    while (a > b) {
      const w = worlds[--a];
      p = [p[0] * w.k + w.hole.x, p[1] * w.k + w.hole.y];
    }
    return p;
  };
  // Averaging the path a little before and after rounds the corners between one screen and the next.
  const camera = (u) => {
    const i = inside(u),
      r = clamp(Math.min(u, worlds[8].at - u), 0, 0.5);
    let x = 0,
      y = 0,
      n = 0;
    for (let k = -4; k <= 4; k++) {
      const v = u + (k / 4) * r,
        j = inside(v),
        c = 5 - Math.abs(k),
        p = carry(centre(j, v), j, i);
      x += p[0] * c;
      y += p[1] * c;
      n += c;
    }
    return { i, x: x / n, y: y / n };
  };

  // ---- Looking around: the mouse, or the tilt of a phone, moves the camera a little to the side ----
  // `want` is where to look, from -1 to 1. The scene is drawn slightly too large, so its edge never comes into view.
  const look = { x: 0, y: 0, vx: 0, vy: 0, wantX: 0, wantY: 0, px: 0, py: 0, room: 1, reach: 0 };
  const lean = (dt) => {
    const k = 7;
    look.vx += ((look.wantX - look.x) * k - 2 * look.vx) * k * dt;
    look.vy += ((look.wantY - look.y) * k - 2 * look.vy) * k * dt;
    look.x += look.vx * dt;
    look.y += look.vy * dt;
    const px = -look.x * look.reach,
      py = -look.y * look.reach;
    if (Math.abs(px - look.px) + Math.abs(py - look.py) < 0.04) return false;
    look.px = px;
    look.py = py;
    return true;
  };
  // The same movement in the units of world v, for a thing that moves `n` times as far as the screen behind it.
  const aside = (v, n) => {
    const k = (n * Math.min(1, v.s)) / v.s;
    return [look.px * k, look.py * k];
  };
  addEventListener("pointermove", (e) => {
    if (e.pointerType === "touch") return;
    look.wantX = clamp((e.clientX / innerWidth) * 2 - 1, -1);
    look.wantY = clamp((e.clientY / innerHeight) * 2 - 1, -1);
  });
  document.documentElement.addEventListener("pointerleave", () => (look.wantX = look.wantY = 0));
  // However the phone is held counts as straight ahead, and that follows slowly when the hand moves.
  let held = null;
  const tilt = (e) => {
    if (e.beta === null || e.gamma === null) return;
    const turned = (((screen.orientation?.angle ?? window.orientation ?? 0) + 360) % 360) / 90,
      [x, y] = [
        [e.gamma, e.beta],
        [e.beta, -e.gamma],
        [-e.gamma, -e.beta],
        [-e.beta, e.gamma],
      ][turned];
    if (!held || held.turned !== turned || Math.abs(x - held.x) > 60 || Math.abs(y - held.y) > 60)
      held = { x, y, turned, t: e.timeStamp };
    const k = Math.min(1, (e.timeStamp - held.t) / 8000);
    held.t = e.timeStamp;
    held.x += (x - held.x) * k;
    held.y += (y - held.y) * k;
    look.wantX = clamp((held.x - x) / 16, -1);
    look.wantY = clamp((held.y - y) / 16, -1);
  };
  if (matchMedia("(pointer: coarse)").matches && window.DeviceOrientationEvent) {
    const ask = DeviceOrientationEvent.requestPermission,
      b = $("#tilt");
    if (!ask) addEventListener("deviceorientation", tilt);
    else {
      // an iPhone only tells after a tap and a yes
      b.hidden = false;
      b.addEventListener("click", async () => {
        const yes = await ask.call(DeviceOrientationEvent).catch(() => "denied");
        b.hidden = true;
        if (yes === "granted") addEventListener("deviceorientation", tilt);
      });
    }
  }

  // v is the world being drawn: scale s, camera x and y
  const at = (v, near = 0) => {
    // puts the brush on a layer in front of (near > 0) or behind the next screen
    const z = 1 / v.s - near;
    if (z < 0.02) return 0;
    const s = (1 - near) / z,
      n = 1 + near * (near > 0 ? 7 : 2) * Math.min(1, v.s); // what is nearer moves further when you look aside
    g.setTransform(
      s * dpr,
      0,
      0,
      s * dpr,
      (W / 2 - v.x / z + look.px * n) * dpr,
      (H / 2 - v.y / z + look.py * n) * dpr,
    );
    return s;
  };
  const gone = (s) => 1 - ramp(s, 2.6, 6); // layers that come past the camera thin out
  const bezel = (h, t, c = "#000") => box(h.x, h.y, h.w + t * 2, h.h + t * 2, c);

  const card = (name, title, time, done, x, y, w, k, shade, alpha, film) => {
    const h = (w * 9) / 16;
    g.globalAlpha = alpha;
    const r = reflection(name);
    if (r) g.drawImage(r, x - w * 0.6, y + h / 2 + 6 * k, w * 1.2, h * 0.9);
    if (film) {
      const [a, b] = size(stills[name]),
        fh = name === "bunny" ? h : (w * b) / (a || 1);
      cover(stills[name], x, y, w, fh);
      label(title, time, done, x, y, w, fh, k);
      if (shade) {
        g.globalAlpha = alpha * shade;
        box(x, y, w, fh, BG);
      }
    }
    g.globalAlpha = 1;
  };
  const label = (title, time, done, x, y, w, h, k) => {
    const f = g.createLinearGradient(0, y + h / 2 - 64 * k, 0, y + h / 2);
    f.addColorStop(0, "rgba(0,0,0,0)");
    f.addColorStop(1, "rgba(0,0,0,.72)");
    g.fillStyle = f;
    g.fillRect(x - w / 2, y + h / 2 - 64 * k, w, 64 * k);
    words(title, x - w / 2 + 9 * k, y + h / 2 - 9 * k, 11 * k, "#fff");
    words(time, x + w / 2 - 9 * k, y + h / 2 - 9 * k, 10.5 * k, "#fff", "right");
    g.fillStyle = "rgba(255,255,255,.4)";
    g.fillRect(x - w / 2, y + h / 2 - 2.5 * k, w, 2.5 * k);
    g.fillStyle = "#fff";
    g.fillRect(x - w / 2, y + h / 2 - 2.5 * k, w * done, 2.5 * k);
  };
  const titlebar = (x, y, w, bar, r = 10) => {
    g.fillStyle = CARD;
    g.beginPath();
    g.moveTo(x, y + bar);
    g.lineTo(x, y + r);
    g.arcTo(x, y, x + r, y, r);
    g.lineTo(x + w - r, y);
    g.arcTo(x + w, y, x + w, y + r, r);
    g.lineTo(x + w, y + bar);
    g.fill();
    g.fillStyle = "#4b4b4d";
    for (let n = 0; n < 3; n++) {
      g.beginPath();
      g.arc(x + bar * 0.55 + n * bar * 0.68, y + bar / 2, bar * 0.2, 0, TAU);
      g.fill();
    }
    words("streamd", x + bar * 2.75, y + bar * 0.66, bar * 0.44, "#858582");
  };
  const lay = (d) => {
    const a = Math.abs(d);
    return {
      w: a < 1 ? mix(400, 288, a) : a < 2 ? mix(288, 220, a - 1) : 220,
      x: Math.sign(d) * (a < 1 ? 340 * a : 340 + 215 * (a - 1)),
      dim: a < 1 ? 0.45 * a : Math.min(0.78, 0.45 + 0.25 * (a - 1)),
    };
  };

  const draw = {
    0: { far() {} },
    1: {
      // the app, its cards fanning out
      far(v, u) {
        const s = at(v);
        if (!s) return;
        const { ww, wh, bar, k } = home,
          show = ramp(u, 0.06, 0.5),
          open = returning ? 1 : clamp((u - worlds[1].at * 0.36) / (worlds[1].at * 0.55)),
          h = worlds[1].hole;
        g.globalAlpha = show;
        box(0, 0, ww, wh, BG);
        g.globalAlpha = show * (1 - ramp(v.s, 1.9, 3));
        edge(0, 0, ww, wh, "rgba(232,232,227,.16)");
        titlebar(-ww / 2, -wh / 2, ww, bar);
        g.globalAlpha = 1;
        g.save();
        g.beginPath();
        g.rect(-ww / 2, -wh / 2 + bar, ww, wh - bar);
        g.clip();
        const fade = show * (1 - ramp(v.s, 1.35, 2.5));
        [
          [2, "steel", "Tears of Steel", "0:38 / 1:30", 38 / 90],
          [-1, "sintel", "Sintel", "0:30 / 1:30", 1 / 3],
          [1, "cosmos", "Cosmos Laundromat", "0:51 / 1:30", 51 / 90],
        ].forEach(([d, n, t, c, p]) => {
          const e = 1 - Math.pow(1 - clamp(open * 1.35 - (Math.abs(d) - 1) * 0.3), 4),
            l = lay(d * e);
          const [ax, ay] = aside(v, -0.45 * Math.abs(d) * e);
          if (e > 0) card(n, t, c, p, l.x * k + ax, h.y + ay, l.w * k, (k * l.w) / 320, l.dim, fade, true);
        });
        card("bunny", "", "", 0, 0, h.y, 400 * k, k, 0, fade, false);
        g.restore();
        g.globalAlpha = fade * ramp(open, 0.5, 1);
        g.strokeStyle = TEXT;
        g.lineWidth = 1.2 * k;
        const ix = ww / 2 - 22 * k,
          iy = wh / 2 - 24 * k,
          a = 5 * k;
        g.beginPath();
        g.arc(ix - 54 * k, iy, a, 0, TAU);
        g.moveTo(ix - 50.4 * k, iy + 3.6 * k);
        g.lineTo(ix - 47.5 * k, iy + 6.5 * k);
        g.moveTo(ix - 33 * k, iy);
        g.lineTo(ix - 27 * k, iy - 6 * k);
        g.lineTo(ix - 21 * k, iy);
        g.moveTo(ix - 31 * k, iy - 1 * k);
        g.lineTo(ix - 31 * k, iy + 6 * k);
        g.lineTo(ix - 23 * k, iy + 6 * k);
        g.lineTo(ix - 23 * k, iy - 1 * k);
        for (let n = 0; n < 7; n++)
          g[n ? "lineTo" : "moveTo"](ix + Math.sin((n * TAU) / 6) * 6 * k, iy + Math.cos((n * TAU) / 6) * 6 * k);
        g.moveTo(ix + 2.2 * k, iy);
        g.arc(ix, iy, 2.2 * k, 0, TAU);
        g.stroke();
        g.globalAlpha = 1;
      },
      pass: (v, u) => ramp(u, 0.06, 0.5),
      near(v, u) {
        at(v);
        const h = worlds[1].hole,
          { k } = home,
          a = ramp(u, 0.06, 0.5) * (1 - ramp(v.s, 1.25, 2));
        if (!a) return;
        g.globalAlpha = a;
        label("Big Buck Bunny", "0:31 / 1:30", 31 / 90, h.x, h.y, h.w, h.h, k);
        g.fillStyle = "#fff";
        g.beginPath();
        g.moveTo(h.x - 3.4 * k, h.y - 4.6 * k);
        g.lineTo(h.x + 4.8 * k, h.y);
        g.lineTo(h.x - 3.4 * k, h.y + 4.6 * k);
        g.fill();
        g.globalAlpha = 1;
      },
    },
    2: {
      // the meadow, with a screen standing in it
      far(v) {
        const w = worlds[2],
          h = w.hole,
          t = h.w * 0.022;
        at(v);
        cover(picture("bunny"), ...aside(v, -0.8), w.w * look.room, w.h * look.room);
        const foot = w.h * (tall ? 0.3 : 0.345),
          fx = h.x;
        g.save();
        g.translate(fx + h.w * 0.06, foot);
        g.scale(1, 0.1);
        const f = g.createRadialGradient(0, 0, 0, 0, 0, h.w * 0.62);
        f.addColorStop(0, "rgba(4,14,2,.7)");
        f.addColorStop(0.6, "rgba(4,14,2,.35)");
        f.addColorStop(1, "rgba(4,14,2,0)");
        g.fillStyle = f;
        g.fillRect(-h.w, -h.w, h.w * 2, h.w * 2);
        g.restore();
        for (const sx of [-0.36, 0.36]) {
          const x = h.x + h.w * sx;
          g.fillStyle = "#151516";
          g.fillRect(x - t * 0.55, h.y, t * 1.1, foot - h.y + 2);
          g.fillStyle = "#3b3b3e";
          g.fillRect(x - t * 0.55, h.y, t * 0.25, foot - h.y + 2);
          g.fillStyle = "#151516";
          g.fillRect(x - t * 1.8, foot - t * 0.3, t * 3.6, t * 0.6);
        }
        bezel(h, t * 1.15, "#3b3b3e");
        bezel(h, t, "#0a0a0b");
      },
    },
    3: {
      // the dub
      far(v) {
        const w = worlds[3],
          h = w.hole,
          t = h.w * 0.02;
        at(v);
        const shot = talking && steady(talk.v) ? talk.v : bridgeFrame();
        if (shot) cover(shot, ...aside(v, -0.8), w.w * look.room, w.h * look.room);
        else box(0, 0, w.w, w.h, "#1a1f18");
        at(v);
        g.strokeStyle = "#101011";
        g.lineWidth = Math.max(1.2, t * 0.3);
        g.beginPath();
        for (const sx of [-0.38, 0.38]) {
          g.moveTo(h.x + h.w * sx, h.y);
          g.lineTo(h.x + h.w * sx * 1.16, -w.h / 2 - 4);
        }
        g.stroke();
        bezel(h, t * 1.15, "#3b3b3e");
        bezel(h, t, "#0a0a0b");
      },
      near(v) {
        const s = at(v, 0.12);
        if (!s) return;
        const y = tall ? H * 0.1 : H * 0.31,
          px = tall ? 20 : clamp(W * 0.0195, 22, 32),
          x = tall ? 0 : W * 0.1;
        const swap = talking ? (talking === "hindi" ? 1 : 0) : ramp(v.s, 0.74, 1.02),
          en = ["Why don't you just admit that you're", "freaked out by my robot hand?"],
          hi = ["क्यों नहीं मान लेता कि मेरी", "रोबोटिक हाथ से तू डर रहा है?"];
        const rows = tall
          ? [["Why don't you just admit", "that you're freaked out", "by my robot hand?"], hi]
          : [en, hi];
        rows.forEach((l, n) => {
          const a = n ? ramp(swap, 0.5, 1) : 1 - ramp(swap, 0, 0.5);
          if (!a) return;
          g.globalAlpha = a * gone(s);
          l.forEach((line, r) => {
            const yy = y + r * px * 1.55 + (n ? 1 - a : a - 1) * px * 0.6;
            g.font = `400 ${px}px Inter, sans-serif`;
            box(x, yy - px * 0.32, g.measureText(line).width + px, px * 1.56, "rgba(0,0,0,.78)");
            words(line, x, yy, px, "#fff", "center");
          });
        });
        g.globalAlpha = 1;
      },
    },
    4: {
      // two windows on one moment; the way on is between them
      far(v) {
        at(v);
        const w = worlds[4];
        box(0, 0, w.w, w.h, BG);
        const r = reflection("cosmos");
        if (r) {
          g.globalAlpha = 0.8 * (1 - ramp(v.s, 1.4, 3.5));
          g.drawImage(r, -w.w / 2, w.h * 0.04, w.w, w.h * 0.5);
          g.save();
          g.scale(1, -1);
          g.drawImage(r, -w.w / 2, -w.h * 0.04, w.w, w.h * 0.5);
          g.restore();
          g.globalAlpha = 1;
        }
      },
      near(v) {
        const film = picture("cosmos"),
          T = 47.1 + clips.cosmos.v.currentTime;
        [...party]
          .sort((a, b) => a.d - b.d)
          .forEach((p) => {
            const s = at(v, p.d);
            if (!s) return;
            const a = gone(s);
            if (a <= 0) return;
            const bar = Math.max(18, p.w * 0.05),
              fh = p.w / 1.9,
              h = fh + bar,
              y = p.y;
            g.globalAlpha = a;
            g.save();
            g.translate(p.x, y + h + 12);
            g.scale(1, -1);
            const r = reflection("cosmos");
            g.scale(1, -1);
            if (r && !tall) g.drawImage(r, -p.w * 0.6, -h / 2 + 2, p.w * 1.2, fh * 0.6);
            g.restore();
            cover(film, p.x, y + bar / 2, p.w, fh);
            titlebar(p.x - p.w / 2, y - h / 2, p.w, bar, 8);
            const k = p.w / 420;
            label("Cosmos Laundromat", `${clock(T)} / 1:30`, T / 90, p.x, y + bar / 2, p.w, fh, k);
            edge(p.x, y + bar / 2, p.w, fh, "rgba(232,232,227,.14)");
            g.globalAlpha = 1;
          });
      },
    },
    5: {
      // a dark room: the laptop's film on the big screen
      far(v, u) {
        const w = worlds[5],
          h = w.hole,
          lit = ramp(u, worlds[5].at - 0.9, worlds[5].at + 0.1);
        at(v);
        const cy = h.y + h.h / 2 + h.h * 0.3,
          cw = h.w * 1.25; // a low cabinet, lit from above
        g.globalAlpha = 0.3 + 0.7 * lit;
        g.drawImage(room.light, -w.w / 2, -w.h / 2, w.w, w.h);
        g.globalAlpha = 1;
        g.fillStyle = "#1b1a1a";
        g.fillRect(h.x - cw / 2, cy, cw, h.h * 0.2);
        g.fillStyle = `rgba(190,182,170,${0.15 + 0.4 * lit})`;
        g.fillRect(h.x - cw / 2, cy, cw, 1.5);
        g.fillStyle = "#0b0b0c";
        g.fillRect(h.x - 1, cy, 2, h.h * 0.2);
        g.fillStyle = "#070708";
        g.fillRect(h.x - h.w * 0.1, h.y + h.h / 2, h.w * 0.2, h.h * 0.28);
        g.fillRect(h.x - h.w * 0.2, cy - 5, h.w * 0.4, 5);
        bezel(h, 7, "#050506");
        edge(h.x, h.y, h.w + 14, h.h + 14, "rgba(232,232,227,.16)");
      },
      near(v) {
        const s = at(v, 0.45);
        if (!s) return;
        const a = gone(s);
        if (a <= 0) return;
        const { lx: x, ly: y, lw: l } = room,
          lh = l * 0.62;
        g.globalAlpha = a;
        box(x, y, l * 1.05, lh * 1.06, "#050506");
        edge(x, y, l * 1.05, lh * 1.06, "rgba(232,232,227,.22)");
        box(x, y, l, lh, "#000");
        cover(picture("sintel"), x, y, l, (l * 9) / 16);
        const b = y + lh * 0.53;
        g.fillStyle = "#2b2b2e";
        g.beginPath();
        g.moveTo(x - l * 0.525, b);
        g.lineTo(x + l * 0.525, b);
        g.lineTo(x + l * 0.68, b + lh * 0.42);
        g.lineTo(x - l * 0.68, b + lh * 0.42);
        g.fill();
        g.fillStyle = "#3d3d40";
        g.fillRect(x - l * 0.68, b + lh * 0.42, l * 1.36, l * 0.018);
        g.fillStyle = "#141415";
        for (let r = 0; r < 4; r++)
          for (let n = 0; n < 12; n++) {
            const e = mix(0.9, 1.13, r / 4) * l,
              kw = e / 12;
            g.fillRect(x - e / 2 + n * kw + 1, b + lh * (0.045 + r * 0.058), kw - 2, lh * 0.044);
          }
        g.fillStyle = "#232326";
        g.beginPath();
        g.moveTo(x - l * 0.16, b + lh * 0.3);
        g.lineTo(x + l * 0.16, b + lh * 0.3);
        g.lineTo(x + l * 0.175, b + lh * 0.4);
        g.lineTo(x - l * 0.175, b + lh * 0.4);
        g.fill();
        g.globalAlpha = 1;
      },
    },
    6: {
      // a torrent: the picture arrives in pieces, and one part of it never does
      far(v, u) {
        const w = worlds[6],
          live = picture("sintel"),
          [a, b] = size(live),
          from = worlds[5].at - 1,
          t = 1 - Math.pow(1 - clamp((u - from) / (worlds[6].at + 0.35 - from)), 1.7);
        at(v);
        this.fly = [];
        if (!a || t <= 0) return box(0, 0, w.w, w.h, "#070708");
        cover(live, 0, 0, w.w, w.h);
        if (lifted(u)) box(w.hole.x, w.hole.y, w.hole.w, w.hole.h, "#070708"); // its place, still empty
        if (t >= 1) return;
        for (const p of tiles) {
          const e = clamp((t - p.t) / 0.22);
          if (e >= 1) continue;
          box(p.x, p.y, p.q, p.q, "#070708");
          edge(p.x, p.y, p.q - 1, p.q - 1, "rgba(232,232,227,.07)");
          if (e > 0) {
            const o = Math.pow(1 - e, 3);
            this.fly.push({ p, e, o, z: o * (0.5 + 1.4 * Math.abs(p.r)) }); // z: how far in front of the screen
          }
        }
        this.fly.sort((a, b) => a.z - b.z);
      },
      // The pieces on their way are in the room, in front of the television, and the nearest is drawn last.
      over(v) {
        if (!this.fly?.length) return;
        const film = picture("sintel"),
          [a, b] = size(film),
          wide = Math.min(a, (b * 16) / 9),
          left = (a - wide) / 2;
        at(v);
        for (const { p, e, o, z } of this.fly) {
          const q = p.q * (1 + z * 2.4),
            [ax, ay] = aside(v, z * 11),
            x = p.x * (1 + o * 1.3) + p.r * o * p.q * 5 + ax,
            y = p.y * (1 + o * 1.3) - p.r * o * p.q * 3 + ay;
          g.globalAlpha = Math.min(1, e * 7) * Math.min(1, z * 8);
          g.drawImage(shade, x - q * 0.75, y - q * 0.67, q * 1.5, q * 1.5);
          g.globalAlpha = Math.min(1, e * 7);
          g.drawImage(film, left + p.u * wide, p.v * b, wide / 16, b / 9, x - q / 2, y - q / 2, q, q);
        }
        g.globalAlpha = 1;
      },
    },
    7: {
      // the missing part is a locked folder, and it opens
      far(v) {
        const w = worlds[7],
          h = w.hole;
        at(v);
        box(0, 0, w.w, w.h, "#0a0a0b");
        at(v, -0.35);
        const [x, y, sw] = tall ? [0, h.h * 1.2, h.w * 0.8] : [h.w * 0.86, 0, h.w * 0.62];
        [
          ["bunny", -1],
          ["cosmos", 1],
        ].forEach(([n, d]) => {
          const [a, b] = size(stills[n]),
            sh = (sw * b) / (a || 1);
          cover(stills[n], h.x + d * x, h.y + d * y, sw, sh);
          g.globalAlpha = 0.5;
          box(h.x + d * x, h.y + d * y, sw, sh, BG);
          g.globalAlpha = 1;
        });
        at(v);
        edge(h.x, h.y, h.w + 2, h.h + 2, "rgba(232,232,227,.3)", 2);
      },
      near(v, u) {
        const s = at(v, 0.1 * (1 - lifted(u))); // flat while the folder floats, or you could look in behind its doors
        if (!s) return;
        const w = worlds[7],
          o = ramp(v.s, 0.62, 1.75),
          un = ramp(v.s, 0.5, 0.66);
        if (o >= 1) return;
        const dw = w.w * 0.565,
          dh = w.h * 1.13,
          go = o * dw * 1.02,
          k = (Math.min(W, H) / 800) * (tall ? 1.5 : 1);
        for (const d of [-1, 1]) {
          const x0 = d < 0 ? -dw - go : go;
          g.fillStyle = "#1d1d20";
          g.fillRect(x0, -dh / 2, dw, dh);
          g.save();
          g.beginPath();
          g.rect(x0, -dh / 2, dw, dh);
          g.clip();
          if (hex) {
            const hs = Math.max(dw, dh);
            g.globalAlpha = 1 - 0.6 * un;
            g.drawImage(hex, x0, -dh / 2, hs, hs);
            g.globalAlpha = 1;
          }
          g.restore();
          const inner = d < 0 ? x0 + dw : x0;
          g.fillStyle = "rgba(232,232,227,.34)";
          g.fillRect(inner - (d < 0 ? 1.5 : 0), -dh / 2, 1.5, dh);
        }
        g.globalAlpha = 1 - ramp(o, 0, 0.1);
        if (g.globalAlpha > 0) {
          box(0, 0, 250 * k, 250 * k, CARD);
          edge(0, 0, 250 * k, 250 * k, "rgba(232,232,227,.2)");
          g.strokeStyle = TEXT;
          g.lineWidth = 3 * k;
          const y = -14 * k,
            l = un * 17 * k;
          g.strokeRect(-34 * k, y - 6 * k, 68 * k, 50 * k);
          g.beginPath();
          g.moveTo(-21 * k, y - 6 * k - (un ? 0 : 0));
          g.lineTo(-21 * k, y - 24 * k - l);
          g.arc(0, y - 24 * k - l, 21 * k, Math.PI, 0);
          g.lineTo(21 * k, y - 6 * k - l);
          g.moveTo(0, y + 13 * k);
          g.lineTo(0, y + 25 * k);
          g.stroke();
          words(un > 0.5 ? "Unlocked" : "Locked", 0, 86 * k, 19 * k, TEXT, "center");
        }
        g.globalAlpha = 1;
      },
    },
    8: {
      far(v) {
        const w = worlds[8];
        at(v);
        cover(stills.steel, 0, 0, w.w, w.h);
      },
    },
  };

  // The soft shadow of a square, painted once.
  const shade = canvas(96, 96);
  {
    const x = shade.getContext("2d");
    x.shadowColor = "rgba(0,0,0,.75)";
    x.shadowBlur = 14;
    x.shadowOffsetX = 200;
    x.fillRect(-200 + 17, 17, 62, 62);
  }
  // The locked folder floats in front of the television and drops into its place as you come close.
  const lifted = (u) =>
    ramp(u, worlds[5].at - 0.9, worlds[5].at - 0.1) * (1 - ramp(u, worlds[6].at - 0.45, worlds[7].at - 0.4));

  // Draws world i and, inside its hole, all the others, until they are too small to see.
  const nest = (i, v, u, inside = false) => {
    const w = worlds[i],
      h = w.hole;
    let covers = false,
      lift = 0,
      px = 0;
    if (h) {
      const x = W / 2 + (h.x - v.x) * v.s + look.px,
        y = H / 2 + (h.y - v.y) * v.s + look.py,
        a = (h.w * v.s) / 2,
        b = (h.h * v.s) / 2;
      px = a * 2;
      covers = x - a <= 0 && x + a >= W && y - b <= 0 && y + b >= H;
      w.full = covers;
      if (i === 6) lift = lifted(u);
      w.seen = [x - a, y - b, a * 2, b * 2];
    }
    if (!covers) draw[i].far(v, u);
    // what floats in front of the television is drawn by the room, outside the edge of the screen
    if (i === 6 && !covers) {
      if (inside) return drawn.add(i);
      float(v, u, lift);
    } else if (h && px > 2) {
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      const next = { s: v.s * w.k, x: (v.x - h.x) / w.k, y: (v.y - h.y) / w.k };
      if (i === 0)
        nest(1, next, u); // through the logo there is no frame, only the dark
      else {
        g.save();
        g.beginPath();
        g.rect(...w.seen);
        g.clip();
        g.globalAlpha = 1;
        const seen = i === 1 ? draw[1].pass(v, u) : 1;
        if (seen > 0) nest(i + 1, next, u, true);
        if (seen < 1) {
          g.setTransform(dpr, 0, 0, dpr, 0, 0);
          g.globalAlpha = 1 - seen;
          g.fillStyle = BG;
          g.fillRect(...w.seen);
          g.globalAlpha = 1;
        }
        g.restore();
        if (i === 5 && !worlds[6].full) float(next, u, lifted(u));
      }
    }
    if (!covers) draw[i].near?.(v, u);
    drawn.add(i);
  };
  const float = (v, u, lift) => {
    const w = worlds[6],
      h = w.hole,
      big = 1 + 0.18 * lift,
      n = 4 * lift * Math.min(1, v.s),
      q = w.h / 9,
      x = W / 2 + (h.x + lift * q * (tall ? 2 : 3.2) - v.x) * v.s + look.px * (1 + n),
      y = H / 2 + (h.y - lift * q * (tall ? 2.2 : 0.5) - v.y) * v.s + look.py * (1 + n),
      a = h.w * v.s * big,
      b = h.h * v.s * big;
    draw[6].over(v, u);
    if (a <= 2) return;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (lift) {
      g.globalAlpha = lift;
      g.drawImage(shade, x - a * 0.75, y - b * 0.69, a * 1.5, b * 1.5);
      g.globalAlpha = 1;
    }
    g.save();
    g.beginPath();
    g.rect(x - a / 2, y - b / 2, a, b);
    g.clip();
    // the camera of the next world, so that its middle lands on x, y
    const s = v.s * w.k * big;
    nest(7, { s, x: (W / 2 + look.px - x) / s, y: (H / 2 + look.py - y) / s }, u, true);
    g.restore();
    if (lift) {
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      edge(x, y, a, b, `rgba(232,232,227,${0.3 * lift})`);
    }
  };
  let drawn = new Set();

  // ---- The logo, lit by a light that goes round it once every six seconds ----
  const logo = $("#logo"),
    gl = logo.getContext("webgl", { premultipliedAlpha: true });
  let spin;
  if (gl) {
    const sh = (t, s) => {
        const o = gl.createShader(t);
        gl.shaderSource(o, s);
        gl.compileShader(o);
        return o;
      },
      p = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, "attribute vec2 at; void main(){gl_Position=vec4(at,0.,1.);}"));
    gl.attachShader(
      p,
      sh(
        gl.FRAGMENT_SHADER,
        `precision highp float; uniform sampler2D logo; uniform float angle, roll, sway, alpha, size; uniform vec2 mid;
    vec3 soft(vec2 uv){ // bicubic, so the ribbon stays smooth when it fills the window
      vec2 p=uv*700.-.5, f=fract(p); p-=f; vec2 w0=f*(-.5+f*(1.-.5*f)), w1=1.+f*f*(-2.5+1.5*f), w2=f*(.5+f*(2.-1.5*f)), w3=f*f*(-.5+.5*f), w12=w1+w2;
      vec2 a=(p-.5)/700., b=(p+.5+w2/w12)/700., c=(p+2.5)/700.;
      vec3 r=texture2D(logo,vec2(b.x,a.y)).rgb*w12.x*w0.y+texture2D(logo,vec2(a.x,b.y)).rgb*w0.x*w12.y+texture2D(logo,b).rgb*w12.x*w12.y+texture2D(logo,vec2(c.x,b.y)).rgb*w3.x*w12.y+texture2D(logo,vec2(b.x,c.y)).rgb*w12.x*w3.y;
      return max(r/(w12.x*w0.y+w0.x*w12.y+w12.x*w12.y+w3.x*w12.y+w12.x*w3.y),0.); }
    void main(){
      vec2 q=(gl_FragCoord.xy-mid)/size; q.y=-q.y; float a=cos(roll), b=sin(roll); q=mat2(a,-b,b,a)*q;
      q.x/=cos(sway); q/=1.-q.x*sin(sway)*.55; q+=vec2(.012,-.004);
      if(abs(q.x)>.5||abs(q.y)>.5) discard;
      vec3 c=soft(q+.5); float d=atan(q.y*1.25,q.x)-angle, front=pow(.5+.5*cos(d),6.), back=pow(.5-.5*cos(d),10.);
      c*=.6+.75*front+.45*back; c+=c*c*front*.2; c*=alpha; gl_FragColor=vec4(c,max(c.r,max(c.g,c.b)));
    }`,
      ),
    );
    gl.linkProgram(p);
    gl.useProgram(p);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const l = gl.getAttribLocation(p, "at");
    gl.enableVertexAttribArray(l);
    gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0);
    const U = Object.fromEntries(
        ["angle", "roll", "sway", "alpha", "size", "mid"].map((n) => [n, gl.getUniformLocation(p, n)]),
      ),
      pic = new Image();
    pic.onload = () => {
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      for (const [a, b] of [
        [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
        [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
        [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
      ])
        gl.texParameteri(gl.TEXTURE_2D, a, b);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, pic);
      spin = (x, y, s, alpha, roll, now) => {
        gl.viewport(0, 0, logo.width, logo.height);
        gl.uniform1f(U.angle, (now / 6000) * TAU);
        gl.uniform1f(U.roll, roll);
        gl.uniform1f(U.sway, Math.sin(now / 3100) * 0.3 + look.x * 0.25);
        gl.uniform1f(U.alpha, alpha);
        gl.uniform1f(U.size, s * fine);
        gl.uniform2f(U.mid, x * fine, (H - y) * fine);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      };
    };
    pic.src = footage.small ? "orbit.small.webp" : "orbit.webp";
  }

  // ---- Words that stand still ----
  const hero = $(".hero"),
    caps = [...document.querySelectorAll(".cap")],
    end = $(".end"),
    was = new Map();
  const show = (el, a) => {
    a = a < 0.004 ? 0 : Math.round(a * 200) / 200;
    if (was.get(el) === a) return;
    was.set(el, a);
    el.style.opacity = a;
    el.classList.toggle("on", a > 0.5);
  };
  const turn = (i) => (i === 1 ? worlds[1].at * 0.62 : worlds[i].at - worlds[i - 1].leg * 0.42); // depth at which caption i takes over

  // ---- Hear the line ----
  let talking = null,
    wanted = null;
  const buttons = [...document.querySelectorAll("[data-hear]")];
  const hush = () => {
    talking = wanted = null;
    talk.v.pause();
    hindi.pause();
    buttons.forEach((b) => b.setAttribute("aria-pressed", "false"));
    dirty = true;
  };
  buttons.forEach((b) =>
    b.addEventListener("click", async () => {
      const which = b.dataset.hear,
        again = b.getAttribute("aria-pressed") === "true";
      hush();
      if (again) return;
      b.setAttribute("aria-pressed", "true");
      const mine = (wanted = {});
      const sound = hindi
        .play()
        .then(() => hindi.pause())
        .catch(() => {}); // lets Safari start it after the seek
      await Promise.all([talk.load(), sound]);
      if (mine !== wanted) return;
      talk.v.muted = which === "hindi";
      talk.v.currentTime = hindi.currentTime = 9.9;
      if (talk.v.seeking) await new Promise((k) => talk.v.addEventListener("seeked", k, { once: true }));
      if (mine !== wanted) return;
      talking = which;
      talk.v.play().catch(hush);
      if (which === "hindi") hindi.play().catch(() => {});
    }),
  );

  // ---- Scroll to depth, and the loop ----
  const scroll = glide(8, 0.05);
  let began,
    busy = 0,
    rest = 0,
    lastT = 0,
    lastU = NaN,
    shown = -1;
  const depth = (y) => {
    if (y <= down) return { u: Math.min(y / unit, deep), back: 0 };
    const t = clamp((y - down) / up),
      e = t < 0.5 ? 2 * t * t : 1 - Math.pow(1 - t, 2) * 2;
    return { u: mix(deep + FAR, -0.2, e), back: t || 1e-6 };
  };
  const frame = (now) => {
    requestAnimationFrame(frame);
    const want = clamp(scrollY - track.offsetTop, 0, track.offsetHeight - innerHeight),
      gap = now - lastT,
      dt = Math.min(0.1, gap / 1000);
    lastT = now;
    began ??= now;
    if (document.hidden || track.getBoundingClientRect().bottom < -40) {
      play(clips.bunny, false);
      play(clips.cosmos, false);
      play(clips.sintel, false);
      logo.style.visibility = "hidden";
      return;
    }
    const { u, back } = depth(scroll.follow(want, dt)),
      P = back ? P0b : P0a;
    if (!!back !== returning) route(!!back);
    // A computer that can't keep up gets a slightly softer picture, but only once it stands still, where nobody sees it change.
    rest = u === lastU ? rest + 1 : 0;
    if (!rest && now - began > 2500) busy = gap > 28 ? busy + 1 : Math.max(0, busy - 0.5);
    if (rest > 45 && busy > 20 && sharp > 0.6) {
      sharp *= 0.75;
      busy = 0;
      layout();
    }
    // the film under the words follows the scroll; the others play while they are in view
    const step = Math.round(clamp((u - (worlds[3].at - 1.1)) / (worlds[3].leg + 1.1)) * (BRIDGE - 1));
    if (step !== bridgeAt) {
      bridgeAt = step;
      dirty = true;
    }
    const near = (i) => u > worlds[i].at - 1.1 && u < worlds[i].at + worlds[i].leg;
    play(clips.bunny, near(2) && u > worlds[2].at - 0.5);
    play(clips.cosmos, near(4));
    play(clips.sintel, u > worlds[5].at - 1 && u < worlds[6].at + worlds[6].leg);
    if (talking && (talk.v.currentTime > 13.16 || u < worlds[3].at - 0.9 || u > worlds[3].at + worlds[3].leg * 0.8))
      hush();
    const f =
      clips.bunny.v.currentTime +
      clips.cosmos.v.currentTime * 3 +
      clips.sintel.v.currentTime * 7 +
      talk.v.currentTime * 13;
    const cam = camera(u),
      moved = u !== lastU || dirty,
      leant = lean(dt);
    if (moved || leant || f !== shown) {
      shown = f;
      drawn.clear();
      let i = cam.i,
        v = { s: Math.exp(u - worlds[i].at) * look.room, x: cam.x, y: cam.y };
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.globalAlpha = 1;
      g.fillStyle = BG;
      g.fillRect(0, 0, W, H);
      g.imageSmoothingQuality = "medium";
      // start one or two worlds further out: rounding the path can leave a sliver of the last one in view
      for (let n = 0; n < 2 && i > 0; n++) {
        const w = worlds[--i];
        v = { s: v.s / w.k, x: v.x * w.k + w.hole.x, y: v.y * w.k + w.hole.y };
      }
      nest(i, v, u);
    }
    if (spin) {
      const z = Math.exp(-u) - 0.2,
        s = z > 0.03 ? 0.8 / z : 0,
        off = 0.8 / (1 - worlds[0].k),
        a = u > 1.2 || !s ? 0 : 1 - ramp(s, 3.5, 11),
        c0 = cam.i === 0 ? cam : { x: 0, y: 0 };
      if (a > 0) {
        logo.style.visibility = "visible";
        spin(
          W / 2 + ((P[0] * off - c0.x) / z) * look.room + look.px * 1.6,
          H / 2 + ((P[1] * off - c0.y) / z) * look.room + look.py * 1.6,
          logoSize * s * look.room,
          a,
          clamp(u, 0, 2) * 0.55,
          now,
        );
      } else logo.style.visibility = "hidden";
    }
    if (moved) {
      show(hero, back ? 0 : 1 - ramp(u, 0.03, 0.34));
      show(end, back ? ramp(back, 0.86, 0.97) : 0);
      caps.forEach((el, n) => {
        const i = n + 1,
          a = turn(i),
          z = i < 8 ? turn(i + 1) : 99;
        show(
          el,
          back
            ? i === 8
              ? 1 - ramp(back, 0.5, 0.66)
              : 0
            : ramp(u, a + 0.04, a + 0.2) * (1 - ramp(u, z - 0.16, z - 0.01)),
        );
      });
    }
    lastU = u;
    dirty = false;
  };
  let size0 = "";
  addEventListener("resize", () => {
    const s = `${stage.clientWidth}x${innerWidth > 700 ? stage.clientHeight : 0}`;
    if (s !== size0) {
      size0 = s;
      layout();
    }
  });
  $(".words").addEventListener("focusin", (e) => {
    const n = caps.indexOf(e.target.closest(".cap"));
    if (n >= 0 && !(was.get(caps[n]) > 0.5)) scrollTo(0, track.offsetTop + worlds[n + 1].at * unit);
    else if (e.target.closest(".end") && !(was.get(end) > 0.5)) scrollTo(0, track.offsetHeight);
  });
  document.fonts?.load("400 16px Inter").then(() => (dirty = true));
  matchMedia("(prefers-reduced-motion: reduce)").addEventListener("change", () => location.reload());
  layout();
  requestAnimationFrame(frame);
  // The clips are fetched one after another while the first words are read.
  addEventListener("load", async () => {
    footage.sound(hindi, "media/scene-hindi.m4a").catch(() => {});
    for (const c of Object.values(clips)) await c.load();
  });
})();
