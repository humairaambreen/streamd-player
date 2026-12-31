// Makes the website in dist/site: the front page as it is, and one page for each file in docs/.
// Run with: cd site && npm install && npm run build
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { marked } from "marked";

const pages = [
  ["install", "Install"],
  ["playing", "Playing things"],
  ["dubbing", "Dubbing"],
  ["together", "Watch together"],
  ["casting", "Casting"],
  ["catalogs", "Playlists and catalogs"],
  ["privacy", "Privacy and locked folders"],
  ["updates", "Updates"],
  ["troubleshooting", "When something's wrong"],
  ["building", "Building it yourself"],
];
const root = new URL("..", import.meta.url).pathname;
const out = `${root}dist/site/`;
rmSync(out, { recursive: true, force: true });
mkdirSync(`${out}docs`, { recursive: true });
cpSync(`${root}site`, out, { recursive: true, filter: (f) => !/(build\.mjs|package.*\.json|node_modules)/.test(f) });
cpSync(`${root}docs/images`, `${out}images`, { recursive: true });

for (const [i, [slug, title]] of pages.entries()) {
  const body = marked
    .parse(readFileSync(`${root}docs/${slug}.md`, "utf8"))
    .replace(/href="([a-z]+)\.md"/g, 'href="$1.html"')
    .replaceAll('src="images/', 'src="../images/');
  const link = ([s, t]) => `<a href="${s}.html"${s === slug ? ' aria-current="page"' : ""}>${t}</a>`;
  const before = pages[i - 1], after = pages[i + 1];
  writeFileSync(`${out}docs/${slug}.html`, `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}, streamd</title>
<meta name="theme-color" content="#0e0e0f">
<link rel="icon" href="../favicon.png">
<link rel="stylesheet" href="../style.css">
</head>
<body>
<header class="top wrap">
  <a class="name" href="../"><img src="../favicon.png" width="28" height="28" alt="">streamd</a>
  <nav>
    <a href="install.html" aria-current="page">Docs</a>
    <a class="extra" href="https://github.com/humairaambreen/streamd-player/releases">Releases</a>
    <a href="https://github.com/humairaambreen/streamd-player">GitHub</a>
  </nav>
</header>
<div class="docs wrap">
  <aside><nav aria-label="Docs">${pages.map(link).join("")}</nav></aside>
  <main><article>${body}</article>
    <div class="next"><span>${before ? link(before) : ""}</span><span>${after ? link(after) : ""}</span></div>
  </main>
</div>
</body>
</html>
`);
}
