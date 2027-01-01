// Follows the scroll with a little weight: it picks up speed gently and glides to a stop, however jumpy the wheel is.
// This is a critically damped spring, solved exactly, so it behaves the same at any frame rate.
const glide = (rate, close) => {
  let at = null;
  let speed = 0;
  return {
    jump: (to) => ((at = to), (speed = 0), to),
    follow(to, seconds) {
      if (at === null) return this.jump(to);
      const away = at - to;
      const pull = (speed + rate * away) * seconds;
      const fade = Math.exp(-rate * seconds);
      at = to + (away + pull) * fade;
      speed = (speed - rate * pull) * fade;
      return Math.abs(at - to) < close && Math.abs(speed) < close * 4 ? this.jump(to) : at;
    },
  };
};
