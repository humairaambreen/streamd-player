import { find, Trouble } from "./party.js";
import { canPlay, screen } from "./screen.js";

const $ = (id) => document.getElementById(id);
const clean = (s) => s.toUpperCase().replace(/[^A-Z0-9]/g, "");
const phone = /Android|iPhone|iPad/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
let id = "";
let party, search;

const tell = (words, busy = false) => {
  $("trouble").textContent = words;
  $("trouble").classList.toggle("busy", busy);
};
const look = () => {
  search?.close();
  search = undefined;
  id = clean(decodeURIComponent(location.hash.slice(1)));
  $("invite").hidden = !id;
  $("ask-id").hidden = Boolean(id);
  tell("");
  if (!id) return;
  $("id").textContent = id.replace(/(.{4})(?=.)/g, "$1-");
  $("open").href = `streamd://join/${id}`;
  $("password-line").hidden = true;
  search = find(id);
  const mine = search;
  search.hello.then(
    (hello) => mine === search && ($("password-line").hidden = !hello.locked),
    (e) => mine === search && !party && ((search = undefined), tell(e.message)),
  );
};

$("name").value = localStorage.getItem("name") ?? "";
$("open").hidden = phone;
$("get").hidden = phone;
if (!canPlay || !window.RTCPeerConnection) {
  $("here").disabled = true;
  tell("This browser is too old to watch here. Update it, or open the party in streamd");
}

// There is no way to ask whether the app is installed, so offer it if nothing seems to happen.
$("open").addEventListener("click", () => setTimeout(() => !document.hidden && ($("get").textContent = "Nothing opened? You need streamd 1.1 or newer"), 1500));
$("ask-id").addEventListener("submit", (e) => {
  e.preventDefault();
  location.hash = clean($("typed-id").value.split("#").pop());
});
addEventListener("hashchange", look);

$("invite").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (party || $("here").disabled) return;
  const name = $("name").value.trim();
  localStorage.setItem("name", name);
  $("here").disabled = true;
  tell("Connecting", true);
  const video = $("film");
  // Started inside this tap so the film may have sound, long before there is a film.
  const show = screen(video, { said });
  try {
    search ??= find(id);
    party = await search.connect($("password").value.trim(), name || "Guest");
    search.close();
    tell("");
    watch(show);
  } catch (err) {
    console.warn(err);
    show.stop();
    search?.close();
    search = undefined;
    $("here").disabled = false;
    if (err.ask) {
      $("password-line").hidden = false;
      $("password").focus();
    }
    tell(err instanceof Trouble ? err.message : "Something went wrong. Try again");
  }
});

// ---- watching

function said(words) {
  $("tap").hidden = words !== "tap";
  if (words !== "tap") $("note").textContent = words;
}
const face = (m) => {
  const el = document.createElement(m.avatar ? "img" : "span");
  el.className = "face";
  if (m.avatar) {
    el.src = `data:image/png;base64,${m.avatar}`;
    el.alt = "";
  } else el.textContent = m.name.slice(0, 1).toUpperCase();
  return el;
};
const line = (name, words) => {
  const li = document.createElement("li");
  const b = document.createElement("b");
  b.textContent = name;
  li.append(b, words);
  return li;
};

const watch = async (show) => {
  document.body.classList.add("watching");
  $("room").hidden = false;
  const video = $("film");
  show.fetching(party);
  const words = $("subs");
  words.hidden = true;
  words.textContent = "Subtitles off";
  let on = true;
  words.onclick = () => {
    on = !on;
    show.subtitles(on);
    words.textContent = on ? "Subtitles off" : "Subtitles on";
  };
  let since = 0;
  let last = 0;
  let failures = 0;
  const names = new Map();
  const end = (words) => {
    show.stop();
    party?.pc.close();
    party = undefined;
    document.body.classList.remove("watching");
    $("room").hidden = true;
    $("here").disabled = false;
    $("lines").replaceChildren();
    if (document.fullscreenElement) document.exitFullscreen();
    look();
    tell(words);
  };
  $("leave").onclick = () => {
    const p = party;
    end("You left the party");
    p?.leave();
  };
  addEventListener("pagehide", () => party?.leave());
  while (party) {
    let s;
    try {
      s = await party.poll(since);
      failures = 0;
    } catch {
      if (!party) return;
      if (++failures > 4 || party.pc.connectionState === "failed") return end("Lost the connection to the party");
      await new Promise((done) => setTimeout(done, 800));
      continue;
    }
    if (!party) return;
    if (s.gone) return end("The host removed you from the party");
    if (s.ended) return end("The party ended");
    since = s.seq;
    show.follow(s.state);
    if (s.state.sub) $("subs").hidden = false;
    const host = s.members.find((m) => m.host);
    $("title").textContent = s.state.media?.title ?? "";
    $("with").textContent = host ? `Watching with ${host.name}` : "";
    $("empty").hidden = Boolean(s.state.media);
    $("empty").textContent = `Waiting for ${host?.name ?? "the host"} to play something`;
    $("paused").hidden = !(s.state.media && s.state.paused);
    for (const m of s.members) names.set(m.id, m.name);
    $("people").replaceChildren(...s.members.map((m) => {
      const li = document.createElement("li");
      li.append(face(m), m.id === party.me ? `${m.name} (you)` : m.name);
      return li;
    }));
    const list = $("lines");
    for (const l of s.chat.filter((c) => c.id > last)) {
      list.append(line(names.get(l.from) ?? "Someone", l.text));
      last = l.id;
      list.scrollTop = list.scrollHeight;
    }
  }
};

$("say").addEventListener("submit", (e) => {
  e.preventDefault();
  const words = $("words").value.trim();
  if (!words || !party) return;
  $("words").value = "";
  party.say(words).catch(() => ($("words").value = words));
});
$("tap").addEventListener("click", () => ($("film").play(), ($("tap").hidden = true)));
$("sound").addEventListener("click", () => {
  const v = $("film");
  v.muted = !v.muted;
  $("sound").textContent = v.muted ? "Sound on" : "Mute";
});
$("full").addEventListener("click", () => {
  const stage = $("stage");
  if (document.fullscreenElement) document.exitFullscreen();
  else if (stage.requestFullscreen) stage.requestFullscreen();
  // iPhones only let the video itself fill the screen.
  else $("film").webkitEnterFullscreen?.();
});
look();
