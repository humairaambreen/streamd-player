// Tells search engines that use IndexNow (Bing, Yandex, Seznam, Naver) which pages there are. Runs after npm run deploy.
import { readFileSync } from "node:fs";
import { KEY } from "./build.mjs";

const map = readFileSync(new URL("../dist/site/sitemap.xml", import.meta.url), "utf8");
const urlList = [...map.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);
const host = new URL(urlList[0]).host;
const r = await fetch("https://api.indexnow.org/indexnow", {
  method: "POST",
  headers: { "content-type": "application/json; charset=utf-8" },
  body: JSON.stringify({ host, key: KEY, keyLocation: `https://${host}/${KEY}.txt`, urlList }),
});
console.log(`IndexNow: ${r.status} for ${urlList.length} pages`);
