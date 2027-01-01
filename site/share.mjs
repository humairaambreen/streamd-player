// Draws the 1200x630 picture each page shows when its link is shared, into site/og.
// Run with: cd site && npm run build && npm run share. Needs Google Chrome.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { docs, pages } from "./build.mjs";

const here = new URL(".", import.meta.url).pathname;
const chrome = [process.env.CHROME, "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/usr/bin/google-chrome"].find((p) => p && existsSync(p));
const pictures = { home: null, "how-dubbing-works": "bridge", download: "home", "dub-a-movie": "dub", compare: "player", install: "home", playing: "player", dubbing: "dub", together: "party-chat", casting: "settings-casting", catalogs: "folder", privacy: "new-locked-folder", updates: "settings-about", faq: null, troubleshooting: "settings-storage", building: null };
const all = [...Object.entries(pages).map(([path, p]) => [path || "home", p.share, path || "home"]), ...Object.entries(docs).map(([slug, [name]]) => [`docs-${slug}`, name, slug])];
const data = (file, type) => `data:${type};base64,${readFileSync(file).toString("base64")}`;
mkdirSync(`${here}og`, { recursive: true });
const temp = mkdtempSync(join(tmpdir(), "share-"));

for (const [name, title, key] of all) {
  const shot = pictures[key];
  const image = shot === "bridge" ? data(`${here}media/bridge/23.webp`, "image/webp") : shot ? data(`${here}../docs/images/${shot}.webp`, "image/webp") : data(`${here}orbit.webp`, "image/webp");
  const place = shot === "bridge" ? "right:0;top:0;height:630px;width:700px;object-fit:cover;object-position:42% 0" : shot ? "left:560px;top:96px;width:1000px" : "right:-30px;top:5px;width:620px;mix-blend-mode:screen";
  writeFileSync(join(temp, "card.html"), `<!doctype html><meta charset="utf-8"><style>
    @font-face { font-family: Inter; font-weight: 400; src: url(${data(`${here}inter-regular.woff2`, "font/woff2")}); }
    @font-face { font-family: Inter; font-weight: 100; src: url(${data(`${here}inter-thin.woff2`, "font/woff2")}); }
    body { margin: 0; width: 1200px; height: 630px; overflow: hidden; position: relative; background: #0e0e0f; color: #e8e8e3; font: 400 24px/34px Inter; }
    .picture { position: absolute; ${place}; } b { position: absolute; left: 64px; top: 56px; display: flex; gap: 14px; align-items: center; font-weight: 400; font-size: 26px; } b img { width: 40px; }
    h1 { position: absolute; left: 64px; bottom: 120px; width: 460px; margin: 0; font-weight: 100; font-size: 64px; line-height: 70px; letter-spacing: -.03em; text-wrap: balance; } p { position: absolute; left: 64px; bottom: 56px; margin: 0; color: #a6a6a2; }
    </style><img class="picture" src="${image}"><b><img src="${data(`${here}favicon.png`, "image/png")}">streamd</b><h1>${title}</h1><p>${name.startsWith("docs-") ? "streamd docs" : "Free for Windows, macOS and Linux"}</p>`);
  execFileSync(chrome, ["--headless=new", "--hide-scrollbars", "--force-device-scale-factor=1", "--window-size=1200,630", "--virtual-time-budget=1500", `--user-data-dir=${join(temp, "profile")}`, `--screenshot=${join(temp, "card.png")}`, `file://${join(temp, "card.html")}`], { stdio: "ignore" });
  execFileSync(process.platform === "darwin" ? "sips" : "convert", process.platform === "darwin" ? ["-s", "format", "jpeg", "-s", "formatOptions", "82", join(temp, "card.png"), "--out", `${here}og/${name}.jpg`] : [join(temp, "card.png"), "-quality", "82", `${here}og/${name}.jpg`], { stdio: "ignore" });
}
rmSync(temp, { recursive: true, force: true });
