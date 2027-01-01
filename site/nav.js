// The bar at the top goes away while you read down the page. Scroll up a little or point at the top and it is back.
(() => {
  const bar = document.querySelector(".top");
  let last = scrollY,
    up = 0,
    pointed = false;
  const show = (yes) => bar.classList.toggle("away", !yes);
  addEventListener(
    "scroll",
    () => {
      const y = Math.max(0, scrollY),
        by = y - last;
      last = y;
      up = by < 0 ? up - by : 0;
      if (y < 24 || up > 40) show(true);
      else if (by > 0 && !pointed && !bar.contains(document.activeElement)) show(false);
    },
    { passive: true },
  );
  addEventListener("pointermove", (e) => {
    if (e.pointerType === "touch") return;
    pointed = e.clientY < (pointed ? 80 : 32);
    if (pointed) show(true);
  });
  bar.addEventListener("focusin", () => show(true));
})();
