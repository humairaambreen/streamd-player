// The bar at the top goes away while you read down the page. Scroll up a little or point at the top and it is back.
(() => {
  const bar = document.querySelector(".top"),
    menu = bar.querySelector(".site-menu");
  let last = scrollY,
    up = 0,
    pointed = false;
  const show = (yes) => bar.classList.toggle("away", !yes && !menu.open);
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
  // The menu closes with Escape, a click next to it, or a click on one of its links
  addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || !menu.open) return;
    menu.open = false;
    menu.firstElementChild.focus();
  });
  document.addEventListener("click", (e) => {
    if (!menu.contains(e.target) || e.target.closest(".site-panel a")) menu.open = false;
  });
})();
