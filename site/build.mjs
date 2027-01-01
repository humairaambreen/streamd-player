// Makes the website in dist/site: the pages in site/pages, and one page for each file in docs/.
// Run with: cd site && npm install && npm run build
import { execFileSync } from "node:child_process";
import { buildSync } from "esbuild";
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { marked } from "marked";

const SITE = "https://streamd.pages.dev";
const REPO = "https://github.com/humairaambreen/streamd-player";
const RELEASE = `${REPO}/releases/latest/download`;
export const KEY = "5f0c3a7e9b2d4861a3c7e5d9f1b06284"; // public, see announce.mjs
const BORN = "2027-01-01"; // the day streamd came out
const root = new URL("..", import.meta.url).pathname;
const out = `${root}dist/site/`;
const read = (path) => readFileSync(`${root}${path}`, "utf8");
const version = read("Cargo.toml").match(/^version = "(.+)"/m)[1];
const icons = JSON.parse(read("site/icons.json"));

// title, description and the line on the share picture
export const pages = {
  "": {
    file: "home",
    title: "streamd: free AI dubbing video player for Windows, Mac, Linux",
    about:
      "Free, open source video player that dubs movies into 12 languages in the actors' own voices, offline on your computer. Plays files, links and torrents.",
    share: "Hear any film in your language",
    css: ["dive", "app"],
    js: ["media", "glide", "look", "dive", "app"],
  },
  "how-dubbing-works": {
    file: "dubbing",
    title: "How AI movie dubbing works, in the actor's own voice | streamd",
    about:
      "Scroll a real film scene apart and watch streamd dub it in the actor's own voice, step by step. Made on a 2020 MacBook Air.",
    share: "A film scene, taken apart",
    css: ["apart"],
    js: ["media", "glide", "look", "apart"],
  },
  download: {
    file: "download",
    title: "Download streamd, a free video player for Windows, Mac and Linux",
    about: "Download streamd, the free media player that dubs films offline. For Windows 10 and 11, Macs with Apple silicon, and Linux.",
    share: "Download streamd",
  },
  "dub-a-movie": {
    file: "dub",
    title: "How to dub a movie into another language, free and offline",
    about:
      "Dub a movie into any of 12 languages on your own computer, for free, in the actors' own voices. Step by step, with pictures.",
    share: "Dub a movie yourself",
  },
  compare: {
    file: "compare",
    title: "A VLC alternative that dubs movies: streamd, VLC, mpv, PotPlayer",
    about:
      "streamd compared with VLC, mpv and PotPlayer: dubbing, torrents, YouTube links, watching together, casting and locked folders, with sources.",
    share: "streamd, VLC, mpv and PotPlayer",
  },
};
export const docs = {
  install: ["Install", "How to install streamd on Windows, macOS and Linux, and what to click when your computer warns you.", "How to install streamd on Windows, Mac and Linux"],
  playing: [
    "Playing things",
    "Play files, links, playlists and torrents in streamd. Every key, subtitles, saving offline, and a picture of every menu.", "Play files, links and torrents, with every shortcut"],
  dubbing: [
    "Dubbing",
    "Dub a film into any of 12 languages offline with streamd. What it needs and how long it takes.", "Dub films offline: languages, memory and speed"],
  together: [
    "Watch together",
    "Watch a film in step with a friend, with chat and without accounts. How to start and join a party in streamd.", "Watch movies together online, without an account"],
  casting: [
    "Casting",
    "Send a video or your whole screen from streamd to a Chromecast or smart TV, or let other devices cast to your computer.", "Cast a video from your computer to a TV or Chromecast"],
  catalogs: ["Playlists and catalogs", "Add M3U playlists and your own catalogs of films to streamd.", "Add M3U playlists and catalogs"],
  privacy: ["Privacy and locked folders", "What streamd connects to, how locked folders are encrypted, and how to lock the whole app.", "Lock a folder of videos with post-quantum encryption"],
  updates: ["Updates", "How streamd updates itself, and what to do when it can't.", "How updates work"],
  faq: ["Questions", "Is streamd free, does it upload your films, will it run on your computer? Short answers.", "Questions about streamd, answered"],
  troubleshooting: ["When something's wrong", "Fixes for links that won't play, slow dubbing, parties that won't connect and a full disk.", "Fix videos that won't play and slow dubbing"],
  building: ["Building it yourself", "Build streamd from source with Rust and libmpv, and find your way around the code.", "Build streamd from source with Rust and libmpv"],
};

const doc = (slug) => [`/docs/${slug}`, docs[slug][0]];
// Every page, for the menu at the top
const menu = [
  ["streamd", [["/", "Home"], ["/how-dubbing-works", "How dubbing works"], ["/dub-a-movie", "Dub a movie"], ["/compare", "Next to VLC, mpv and PotPlayer"], ["/download", "Download"]]],
  ["Using it", ["install", "playing", "dubbing", "together", "casting", "catalogs", "privacy"].map(doc)],
  ["Help", [...["faq", "troubleshooting", "updates", "building"].map(doc), [`${REPO}/issues`, "Report a problem"]]],
  ["Community", [[`${REPO}/discussions/categories/ideas`, "Ask for a feature"], [`${REPO}/discussions/categories/show-and-tell`, "Show what you dubbed"], [`${REPO}/discussions`, "Discussions"], [REPO, "GitHub"], [`${REPO}/blob/main/CHANGELOG.md`, "Changes"]]],
];
const groups = (path) =>
  menu
    .map(
      ([name, links]) =>
        `<div><h2>${name}</h2>${links.map(([href, text]) => `<a href="${href}"${href === `/${path}` ? ' aria-current="page"' : ""}>${text}</a>`).join("")}</div>`,
    )
    .join("");
const escape = (s) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
const plain = (html) =>
  html
    .replace(/<[^>]+>/g, "")
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .trim();
const icon = (os) => `<svg class="os" viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[os]}"/></svg>`;
const systems = [
  ["windows", "Windows", "Windows 10 or 11, 64-bit", "Download for Windows", "streamd-windows-x64-setup.exe"],
  ["mac", "macOS", "Apple silicon, macOS 15 or later", "Download for Mac", "streamd-macos-arm64.dmg"],
  ["linux", "Linux", "Ubuntu 24.04, Debian 13 or newer, 64-bit", "Download for Linux", "streamd-linux-x64.deb"],
];
const parts = {
  version,
  release: RELEASE,
  versus: read("site/pages/versus.html"),
  button: `<a class="button" data-download href="/download">Download streamd</a>`,
  systems: `<div class="systems">${systems.map(([os, name, needs, label, file]) => `<div data-os="${os}"><h3>${name}</h3><p>${needs}</p><a class="button" href="${RELEASE}/${file}">${icon(os)}${label}</a></div>`).join("")}</div>
      <small>Windows and macOS warn you the first time, because streamd isn't signed with a paid certificate. <a href="/docs/install">What to click</a></small>`,
};

// ---- Questions, used on the front page and in the data search engines read
const questions = read("docs/faq.md")
  .split("\n## ")
  .slice(1)
  .map((q) => {
    const [name, ...answer] = q.split("\n");
    return {
      name,
      html: marked
        .parse(answer.join("\n"))
        .replace(/href="([a-z]+)\.md"/g, 'href="/docs/$1"')
        .replaceAll(SITE, ""),
    };
  });
parts.faq = questions
  .slice(0, 6)
  .map((q) => `<details><summary>${q.name}</summary>${q.html}</details>`)
  .join("");

const person = { "@type": "Person", "@id": "https://humairaambreen.pages.dev/#person", name: "Humaira Ambreen", url: "https://humairaambreen.pages.dev/", sameAs: ["https://github.com/humairaambreen"] };
const maker = {
  "@type": "Organization",
  "@id": `${SITE}/#streamd`,
  name: "streamd",
  url: `${SITE}/`,
  logo: `${SITE}/icon-256.png`,
  description: "Makers of streamd, a free, open source video player that dubs films on your own computer.",
  founder: { "@id": person["@id"] },
  sameAs: [REPO],
};
const app = {
  "@type": "SoftwareApplication",
  "@id": `${SITE}/#app`,
  name: "streamd",
  alternateName: "streamd video player",
  image: `${SITE}/icon-256.png`,
  url: `${SITE}/`,
  applicationCategory: "MultimediaApplication",
  operatingSystem: "Windows 10, Windows 11, macOS 15, Linux",
  softwareVersion: version,
  description: pages[""].about,
  downloadUrl: `${SITE}/download`,
  license: "https://www.gnu.org/licenses/gpl-3.0.html",
  isAccessibleForFree: true,
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  author: person,
  publisher: maker,
  datePublished: BORN,
  applicationSubCategory: "Video player",
  softwareRequirements: "Dubbing needs 8 GB of memory and a 7.2 GB model download",
  memoryRequirements: "8 GB for dubbing",
  releaseNotes: `${REPO}/releases/latest`,
  softwareHelp: { "@type": "CreativeWork", url: `${SITE}/docs/install` },
  sameAs: [REPO],
  screenshot: ["home", "player", "dub", "party-chat"].map((n) => `${SITE}/images/${n}.webp`),
  featureList: [
    "Dubs films into 12 languages on your own computer",
    "Keeps each actor's own voice",
    "Plays files, links, playlists and torrents",
    "Watch together with chat",
    "Casts to Chromecast and smart TVs",
    "Locks folders with post-quantum encryption (ML-KEM-768)",
    "Saves for offline",
  ],
};
const crumbs = (...path) => ({
  "@type": "BreadcrumbList",
  itemListElement: path.map(([name, url], i) => ({ "@type": "ListItem", position: i + 1, name, item: `${SITE}${url}` })),
});

const page = ({ path, title, about, css = [], js = [], data = [], body, here = "", hidden = false }) => {
  const url = `${SITE}/${path}`;
  const share = `/og/${path.replaceAll("/", "-") || "home"}.jpg`;
  const nav = (href, text, cls = "") =>
    `<a${cls && ` class="${cls}"`} href="${href}"${here === href ? ' aria-current="page"' : ""}>${text}</a>`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${escape(title)}</title>
<meta name="description" content="${escape(about)}">
${
  hidden
    ? '<meta name="robots" content="noindex">'
    : `<link rel="canonical" href="${url}">
<meta name="robots" content="max-image-preview:large, max-snippet:-1, max-video-preview:-1">
<meta property="og:type" content="${path.startsWith("docs/") ? "article" : "website"}">
<meta property="og:site_name" content="streamd">
<meta property="og:title" content="${escape(title)}">
<meta property="og:description" content="${escape(about)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE}${share}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${escape(title)}">
<meta name="twitter:card" content="summary_large_image">`
}
<meta name="theme-color" content="#0e0e0f">
<link rel="icon" href="/favicon.png">
<link rel="apple-touch-icon" href="/icon-256.png">
<link rel="preload" href="/inter-thin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/style.css">${css.map((c) => `\n<link rel="stylesheet" href="/${c}.css">`).join("")}
${js.length ? '<script>if (!matchMedia("(prefers-reduced-motion: reduce)").matches) document.documentElement.className = "live";</script>\n' : ""}${data.length ? `<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@graph": data }).replace(/</g, "\\u003c")}</script>\n` : ""}</head>
<body>
<a class="skip" href="#content">Skip to the text</a>
<header class="top"><div class="wrap">
  <a class="name" href="/"><img src="/favicon.png" width="28" height="28" alt="">streamd</a>
  <nav aria-label="Main">${nav("/how-dubbing-works", "How dubbing works", "extra")}${nav("/compare", "Compare", "extra")}${nav("/docs/install", "Docs", "extra")}${nav("/download", "Download")}</nav>
  <details class="site-menu"><summary>Menu</summary><nav class="site-panel" aria-label="All pages"><div class="wrap">${groups(path)}</div></nav></details>
</div></header>
<div id="content">${body}</div>
<footer class="site-foot"><div class="wrap">
  <div class="site-about">
    <a class="name" href="/"><img src="/favicon.png" width="40" height="40" alt="">streamd</a>
    <p>A free video player that dubs films in the actors' own voices, on your own computer.</p>
    <a class="button quiet" data-download href="/download">Download streamd</a>
  </div>
  <nav aria-label="Footer">${groups(path)}</nav>
  <div class="site-small">
    <span>Made by <a href="https://humairaambreen.pages.dev/">Humaira Ambreen</a></span>
    <span>Version ${version}, <a href="${REPO}/blob/main/LICENSE">GPL-3.0</a></span>
  </div>
</div></footer>
${js.map((j) => `<script src="/${j}.js" defer></script>\n`).join("")}<script src="/nav.js" defer></script>
<script src="/download.js" defer></script>
</body>
</html>
`;
};
const write = (path, text) => writeFileSync(`${out}${path}`, text);
const fill = (name) => read(`site/pages/${name}.html`).replace(/\{\{(\w+)\}\}/g, (_, key) => (key === "updated" ? updated(`site/pages/${name}.html`) : parts[key]));
// The day a file last changed, for search engines
const updated = (path) => {
  const day = changed(path);
  const words = new Date(day).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  return `<p class="credit">Updated <time datetime="${day}">${words}</time></p>`;
};
const today = new Date().toISOString().slice(0, 10);
const changed = (path) => {
  try {
    const git = (...a) => execFileSync("git", ["-C", root, ...a, "--", path], { encoding: "utf8" }).trim();
    return git("status", "--porcelain") ? today : git("log", "-1", "--format=%cs") || today;
  } catch {
    return today;
  }
};

if (process.argv[1] === new URL(import.meta.url).pathname) {
  rmSync(out, { recursive: true, force: true });
  mkdirSync(`${out}docs`, { recursive: true });
  // The videos are too heavy for Git. They live on the site, so a fresh copy of the code gets them from there.
  const films = ["bunny", "sintel", "cosmos", "steel"].map((n) => `films/${n}`);
  const clips = ["bunny", "sintel", "cosmos", "scene", "scene-scrub"].map((n) => `media/${n}`);
  for (const name of [...films, ...clips].flatMap((n) => ["hevc", "h264", "small"].map((k) => `${n}.${k}.mp4`))) {
    const file = `${root}site/${name}`;
    if (existsSync(file)) continue;
    console.log(`fetching ${name}`);
    const r = await fetch(`${SITE}/${name}`);
    if (!r.ok || r.headers.get("content-type") !== "video/mp4") throw new Error(`${SITE}/${name}: ${r.status}`);
    mkdirSync(`${root}site/films`, { recursive: true });
    writeFileSync(file, Buffer.from(await r.arrayBuffer()));
  }
  cpSync(`${root}site`, out, { recursive: true, filter: (f) => !/(\.mjs|\.json|node_modules|site\/pages.*|site\/watch.*)$/.test(f) });
  cpSync(`${root}docs/images`, `${out}images`, { recursive: true });

  const extra = {
    "": [app, { "@type": "WebSite", "@id": `${SITE}/#site`, url: `${SITE}/`, name: "streamd", alternateName: ["streamd player", "streamd video player", "streamd.pages.dev"], publisher: { "@id": maker["@id"] }, inLanguage: "en" }, maker],
    "how-dubbing-works": [
      {
        "@type": "TechArticle",
        headline: "How AI film dubbing works, on your own computer",
        description: pages["how-dubbing-works"].about,
        image: `${SITE}/og/how-dubbing-works.jpg`,
        author: person,
        publisher: maker,
        datePublished: BORN,
        dateModified: changed("site/pages/dubbing.html"),
        about: { "@id": `${SITE}/#app` },
      },
      {
        "@type": "VideoObject",
        name: "A scene from Tears of Steel, dubbed from English into Hindi by streamd",
        description: "30 seconds of Tears of Steel. The page plays it in English and in the Hindi that streamd made from it, in the actors' own voices.",
        thumbnailUrl: `${SITE}/og/how-dubbing-works.jpg`,
        uploadDate: `${BORN}T00:00:00Z`,
        duration: "PT30S",
        contentUrl: `${SITE}/media/scene.h264.mp4`,
        creator: person,
        license: "https://creativecommons.org/licenses/by/3.0/",
        creditText: "Tears of Steel, (CC) Blender Foundation",
        isFamilyFriendly: true,
      },
      crumbs(["streamd", "/"], ["How dubbing works", "/how-dubbing-works"]),
    ],
    "dub-a-movie": [
      {
        "@type": "HowTo",
        name: pages["dub-a-movie"].title,
        description: pages["dub-a-movie"].about,
        image: `${SITE}/images/dub.webp`,
        tool: "streamd",
        step: [...read("site/pages/dub.html").match(/<ol>(.*?)<\/ol>/s)[1].matchAll(/<li>(.*?)<\/li>/gs)].map(([, t], i) => ({
          "@type": "HowToStep",
          position: i + 1,
          text: plain(t),
        })),
      },
      crumbs(["streamd", "/"], ["Dub a movie", "/dub-a-movie"]),
    ],
    compare: [
      {
        "@type": "Article",
        headline: pages.compare.title,
        description: pages.compare.about,
        image: `${SITE}/og/compare.jpg`,
        datePublished: "2027-01-01",
        dateModified: changed("site/pages/compare.html"),
        author: person,
        publisher: maker,
        about: { "@id": `${SITE}/#app` },
      },
      app,
      crumbs(["streamd", "/"], ["Compare", "/compare"]),
    ],
    download: [app, crumbs(["streamd", "/"], ["Download", "/download"])],
  };
  for (const [path, p] of Object.entries(pages))
    write(path ? `${path}.html` : "index.html", page({ ...p, path, here: `/${path}`, data: extra[path], body: fill(p.file) }));
  write(
    "404.html",
    page({ path: "404", title: "Not found | streamd", about: "This page doesn't exist.", hidden: true, body: fill("404") }),
  );

  const list = Object.entries(docs);
  const link = ([slug, [name]], here) => `<a href="/docs/${slug}"${slug === here ? ' aria-current="page"' : ""}>${name}</a>`;
  const size = 'width="1920" height="1179" loading="lazy"';
  for (const [i, [slug, [name, about, title]]] of list.entries()) {
    const body = marked
      .parse(read(`docs/${slug}.md`))
      .replace(/href="([a-z]+)\.md(#[\w-]+)?"/g, 'href="/docs/$1$2"')
      .replace('$2"', '"')
      .replaceAll(`href="${SITE}/`, 'href="/')
      .replaceAll('src="images/', `${size} src="/images/`)
      .replace(
        /<h2>(.*?)<\/h2>/g,
        (_, t) =>
          `<h2 id="${plain(t)
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-|-$/g, "")}">${t}</h2>`,
      );
    const data = [crumbs(["streamd", "/"], ["Docs", "/docs/install"], [name, `/docs/${slug}`])];
    if (slug === "faq")
      data.push({
        "@type": "FAQPage",
        mainEntity: questions.map((q) => ({
          "@type": "Question",
          name: q.name,
          acceptedAnswer: { "@type": "Answer", text: plain(q.html) },
        })),
      });
    else
      data.push({
        "@type": "TechArticle",
        headline: title,
        dateModified: changed(`docs/${slug}.md`),
        description: about,
        image: `${SITE}/og/docs-${slug}.jpg`,
        author: person,
        publisher: maker,
        datePublished: BORN,
        about: { "@id": `${SITE}/#app` },
      });
    if (slug === "building")
      data.push({
        "@type": "SoftwareSourceCode",
        name: "streamd",
        codeRepository: REPO,
        programmingLanguage: "Rust",
        license: app.license,
        targetProduct: { "@type": "SoftwareApplication", name: "streamd", "@id": `${SITE}/#app` },
      });
    write(
      `docs/${slug}.html`,
      page({
        path: `docs/${slug}`,
        title: `${title} | streamd`,
        about,
        here: "/docs/install",
        data,
        body: `<div class="docs wrap">
  <aside><nav aria-label="Docs">${list.map((d) => link(d, slug)).join("")}</nav></aside>
  <main><article>${body}${updated(`docs/${slug}.md`)}</article>
    <div class="next"><span>${i ? link(list[i - 1]) : ""}</span><span>${list[i + 1] ? link(list[i + 1]) : ""}</span></div>
  </main>
</div>`,
      }),
    );
  }

  // ---- For search engines and assistants
  const all = [...Object.keys(pages), ...list.map(([slug]) => `docs/${slug}`)];
  const pictures = (p) =>
    [...new Set([...readFileSync(`${out}${p || "index"}.html`, "utf8").matchAll(/<img[^>]* src="\/?((?:images|media)\/[^"]+)"/g)].map((m) => m[1]))]
      .map((src) => `<image:image><image:loc>${SITE}/${src}</image:loc></image:image>`)
      .join("");
  write(
    "sitemap.xml",
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${all.map((p) => `<url><loc>${SITE}/${p}</loc><lastmod>${changed(p.startsWith("docs/") ? `${p}.md` : `site/pages/${pages[p].file}.html`)}</lastmod>${pictures(p)}</url>`).join("\n")}\n</urlset>\n`,
  );
  // The page an invite link opens. It isn't listed anywhere: without a party there is nothing on it.
  write("watch.html", read("site/watch/page.html").replaceAll("{{site}}", SITE));
  write("watch.css", read("site/watch/watch.css"));
  buildSync({ entryPoints: [`${root}/site/watch/main.js`], outfile: `${out}watch.js`, bundle: true, minify: true, format: "iife", target: ["es2022", "safari17"], legalComments: "inline" });
  write("robots.txt", `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);
  write("_redirects", "/docs /docs/install 302\n/faq /docs/faq 301\n/windows /download 302\n/mac /download 302\n/linux /download 302\n");
  write(
    "_headers",
    "/media/*\n  Cache-Control: public, max-age=604800\n/films/*\n  Cache-Control: public, max-age=604800\n/images/*\n  Cache-Control: public, max-age=86400\n/*.woff2\n  Cache-Control: public, max-age=31536000, immutable\n",
  );
  write(
    "llms.txt",
    `# streamd\n\n> ${pages[""].about}\n\nCurrent version: ${version}. Licence: GPL-3.0. Price: free. Source: ${REPO}\n\n## Pages\n\n${Object.entries(
      pages,
    )
      .map(([p, v]) => `- [${v.share}](${SITE}/${p}): ${v.about}`)
      .join(
        "\n",
      )}\n\n## Docs\n\n${list.map(([s, [n, a]]) => `- [${n}](${SITE}/docs/${s}): ${a}`).join("\n")}\n\n## Full text\n\n- [Everything in one file](${SITE}/llms-full.txt)\n`,
  );
  // IndexNow: search engines read this file to see that the notice from announce.mjs is ours
  write(`${KEY}.txt`, KEY);
  const text = (name) =>
    plain(
      fill(name)
        .replace(/<h1>/g, "# ")
        .replace(/<h2>/g, "\n## ")
        .replace(/<li>/g, "- ")
        .replace(/<\/t[hd]><t/g, "</td> | <t"),
    ).replace(/\n\s*\n+/g, "\n\n").replace(/^[ \t]+/gm, "");
  write(
    "llms-full.txt",
    `${text("dub")}\n\n${text("compare")}\n\n` + list
      .map(([slug]) =>
        read(`docs/${slug}.md`)
          .replace(/^\s*!\[.*?\]\(.*?\)\n/gm, "")
          .replace(/\]\(([a-z]+)\.md\)/g, `](${SITE}/docs/$1)`),
      )
      .join("\n\n"),
  );
  for (const p of all)
    if (!existsSync(`${out}og/${p.replaceAll("/", "-") || "home"}.jpg`)) console.warn(`no share picture for /${p}, run: npm run share`);
}
