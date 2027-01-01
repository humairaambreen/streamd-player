// Point the download buttons at the right file for this computer.
const ua = navigator.userAgent;
const os =
  /Android|iPhone|iPad/.test(ua) || (/Mac/.test(ua) && navigator.maxTouchPoints > 1)
    ? ""
    : /Windows/.test(ua)
      ? "windows"
      : /Mac/.test(ua)
        ? "mac"
        : /Linux/.test(ua)
          ? "linux"
          : "";
const found = os && document.querySelector(`[data-os="${os}"] a`);
found?.closest("[data-os]").classList.add("yours");
if (found)
  for (const button of document.querySelectorAll("[data-download]")) {
    button.href = found.href;
    button.innerHTML = found.innerHTML;
  }
