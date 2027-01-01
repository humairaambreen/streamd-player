// Looking around: the mouse, or the tilt of a phone, moves the camera of the big scrolls to the side.
// x and y go from -1 to 1 and arrive softly. `follow` says whether there is anything new to draw.
const around = (() => {
  const clamp = (x) => Math.min(1, Math.max(-1, x)),
    me = { x: 0, y: 0, moved() {} };
  let wantX = 0,
    wantY = 0,
    vx = 0,
    vy = 0,
    drawnX = 0,
    drawnY = 0;
  me.follow = (dt) => {
    const k = 7;
    vx += ((wantX - me.x) * k - 2 * vx) * k * dt;
    vy += ((wantY - me.y) * k - 2 * vy) * k * dt;
    me.x += vx * dt;
    me.y += vy * dt;
    if (Math.abs(me.x - drawnX) + Math.abs(me.y - drawnY) < 0.0015) return false;
    drawnX = me.x;
    drawnY = me.y;
    return true;
  };
  // Still on its way, even when one step is too small to draw.
  me.busy = () => Math.abs(wantX - me.x) + Math.abs(wantY - me.y) > 0.004;
  const want = (x, y) => {
    wantX = clamp(x);
    wantY = clamp(y);
    me.moved();
  };
  addEventListener("pointermove", (e) => {
    if (e.pointerType !== "touch") want((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1);
  });
  document.documentElement.addEventListener("pointerleave", () => want(0, 0));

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
    want((held.x - x) / 16, (held.y - y) / 16);
  };
  if (matchMedia("(pointer: coarse)").matches && window.DeviceOrientationEvent) {
    const ask = DeviceOrientationEvent.requestPermission,
      b = document.querySelector("#tilt");
    if (!ask) addEventListener("deviceorientation", tilt);
    else if (b && document.documentElement.classList.contains("live")) {
      // an iPhone only tells after a tap and a yes
      b.hidden = false;
      b.addEventListener("click", async () => {
        const yes = await ask.call(DeviceOrientationEvent).catch(() => "denied");
        b.hidden = true;
        if (yes === "granted") addEventListener("deviceorientation", tilt);
      });
    }
  }
  return me;
})();
