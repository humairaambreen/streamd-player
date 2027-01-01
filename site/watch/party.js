// The guest's side of a party, in a browser. It speaks the same protocol as the app: find the
// host through public mailboxes, prove the password, connect directly with WebRTC, and talk to
// the host's little web server through that connection. See src/rtc.rs, src/party.rs and
// src/party_crypto.rs; everything here has its twin there.
import { ml_kem768 } from "@noble/post-quantum/ml-kem.js";
import { chacha20poly1305 } from "@noble/ciphers/chacha.js";
import { hkdf } from "@noble/hashes/hkdf.js";
import { pbkdf2Async } from "@noble/hashes/pbkdf2.js";
import { sha256 } from "@noble/hashes/sha2.js";

const NTFY = ["https://ntfy.envs.net"];
const MQTT = ["wss://broker.emqx.io:8084/mqtt", "wss://test.mosquitto.org:8081/mqtt", "wss://broker.hivemq.com:8884/mqtt"];
const STUN = ["stun:stun.l.google.com:19302", "stun:stun.cloudflare.com:3478", "stun:stun.nextcloud.com:443"];

const utf8 = (s) => new TextEncoder().encode(s);
const text = (b) => new TextDecoder().decode(b);
const hex = (b) => [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
const b64 = (b) => btoa(Array.from(b, (x) => String.fromCharCode(x)).join(""));
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const random = (n) => crypto.getRandomValues(new Uint8Array(n));
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const join = (...parts) => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) out.set(p, at), (at += p.length);
  return out;
};

/** Something to tell the person, in words. `ask` means the password is missing or wrong. */
export class Trouble extends Error {
  constructor(message, ask = false) {
    super(message);
    this.ask = ask;
  }
}

// ---- sealing

const seal = (key, plain) => {
  const nonce = random(12);
  return join(nonce, chacha20poly1305(key, nonce).encrypt(plain));
};
const open = (key, sealed) => chacha20poly1305(key, sealed.subarray(0, 12)).decrypt(sealed.subarray(12));

const session = async (password, { ek, salt }) => {
  const stretched = await pbkdf2Async(sha256, utf8(password), unb64(salt), { c: 150000, dkLen: 32 });
  const host = unb64(ek);
  const { cipherText, sharedSecret } = ml_kem768.encapsulate(host);
  const key = (label) => hkdf(sha256, sharedSecret, stretched, join(utf8(`streamd party v1 ${label} `), sha256(host)), 32);
  return { ct: cipherText, toHost: key("to host"), toGuest: key("to guest") };
};

// ---- the mailbox: every service at once, whichever answers first

const broker = (url, topic, got) => {
  const str = (s) => join(new Uint8Array([s.length >> 8, s.length & 255]), utf8(s));
  const packet = (kind, ...body) => {
    const b = join(...body);
    const size = [];
    let n = b.length;
    do {
      size.push((n & 127) | (n > 127 ? 128 : 0));
      n >>= 7;
    } while (n);
    return join(new Uint8Array([kind, ...size]), b);
  };
  let ws, ping;
  let ready = false;
  let buf = new Uint8Array();
  const waiting = [];
  try {
    ws = new WebSocket(url, "mqtt");
  } catch {
    return { put() {}, close() {} };
  }
  ws.binaryType = "arraybuffer";
  ws.onopen = () => ws.send(packet(0x10, str("MQTT"), new Uint8Array([4, 2, 0, 60]), str(`sd${hex(random(8))}`)));
  ws.onmessage = (e) => {
    buf = join(buf, new Uint8Array(e.data));
    for (;;) {
      let size = 0;
      let at = 1;
      let more = true;
      for (let shift = 0; more; shift += 7) {
        if (at >= buf.length) return;
        size |= (buf[at] & 127) << shift;
        more = buf[at++] > 127;
      }
      if (buf.length < at + size) return;
      const kind = buf[0];
      const body = buf.subarray(at, at + size);
      buf = buf.slice(at + size);
      if (kind >> 4 === 2) {
        ready = true;
        ws.send(packet(0x82, new Uint8Array([0, 1]), str(topic), new Uint8Array([0])));
        for (const m of waiting.splice(0)) ws.send(m);
        ping = setInterval(() => ws.send(new Uint8Array([0xc0, 0])), 30000);
      } else if (kind >> 4 === 3) {
        const name = (body[0] << 8) | body[1];
        got(text(body.subarray(2 + name + (kind & 6 ? 2 : 0))));
      }
    }
  };
  ws.onclose = () => clearInterval(ping);
  return {
    put(s) {
      const m = packet(0x30, str(topic), utf8(s));
      if (ready && ws.readyState === 1) ws.send(m);
      else waiting.push(m);
    },
    close() {
      clearInterval(ping);
      ws.close();
    },
  };
};

const mailbox = (id, heard) => {
  const topic = `sd${hex(sha256(utf8(`streamd-party-v1:${id}`)).subarray(0, 16))}`;
  const seen = new Set();
  const sets = new Map();
  const got = (line) => {
    let m;
    try {
      m = JSON.parse(line);
    } catch {
      return;
    }
    if (!m || typeof m.d !== "string" || !(m.n > 0 && m.n <= 8 && m.i >= 0 && m.i < m.n) || seen.has(`${m.s} ${m.i}`)) return;
    seen.add(`${m.s} ${m.i}`);
    const parts = sets.get(m.s) ?? Array(m.n).fill(null);
    if (parts.length !== m.n) return;
    sets.set(m.s, parts);
    try {
      parts[m.i] = unb64(m.d);
    } catch {
      return;
    }
    if (parts.every(Boolean)) heard(m.k, m.g, join(...parts));
  };
  const feeds = NTFY.map((base) => {
    const feed = new EventSource(`${base}/${topic}/sse?since=12h`);
    feed.onmessage = (e) => {
      try {
        got(JSON.parse(e.data).message);
      } catch {}
    };
    return feed;
  });
  const brokers = MQTT.map((url) => broker(url, `streamd/v1/${topic}`, got));
  return {
    put(kind, from, data) {
      const s = hex(random(6));
      const n = Math.max(1, Math.ceil(data.length / 2400));
      for (let i = 0; i < n; i++) {
        const body = JSON.stringify({ k: kind, g: from, s, i, n, d: b64(data.subarray(i * 2400, (i + 1) * 2400)) });
        for (const base of NTFY) fetch(`${base}/${topic}`, { method: "POST", body }).catch(() => {});
        for (const b of brokers) b.put(body);
      }
    },
    close() {
      for (const f of feeds) f.close();
      for (const b of brokers) b.close();
    },
  };
};

// ---- finding the host

/** Looks for the party. Resolves once the host's note is there. */
export const find = (id) => {
  const me = hex(random(4));
  let note, answer;
  const box = mailbox(id, (kind, from, data) => {
    if (kind === "hello" && (from === "host" || from === me)) note?.(JSON.parse(text(data)));
    if (kind === "ans" && from === me) answer?.(data);
  });
  const hello = new Promise((done, fail) => {
    const ask = setInterval(() => box.put("hi", me, new Uint8Array()), 4000);
    const first = setTimeout(() => box.put("hi", me, new Uint8Array()), 1500);
    const stop = () => (clearInterval(ask), clearTimeout(first), clearTimeout(late));
    const late = setTimeout(() => {
      stop();
      box.close();
      fail(new Trouble("This party has ended, or the link isn't complete"));
    }, 20000);
    note = (v) => (stop(), done(v));
  });
  hello.catch(() => {});
  return { hello, connect: async (password, name) => connect(await hello, box, me, (f) => (answer = f), password, name), close: () => box.close() };
};

const connect = async (hello, box, me, onAnswer, password, name) => {
  if (hello.locked && !password) throw new Trouble("This party needs a password", true);
  const keys = await session(password, hello);
  const pc = new RTCPeerConnection({ iceServers: [{ urls: STUN }] });
  const give = (e) => {
    pc.close();
    throw e;
  };
  pc.createDataChannel("ctl");
  await pc.setLocalDescription(await pc.createOffer());
  // Every address we could be reached at goes into one message.
  await Promise.race([
    sleep(1500),
    new Promise((done) => {
      pc.onicegatheringstatechange = () => pc.iceGatheringState === "complete" && done();
    }),
  ]);
  const offer = seal(keys.toHost, utf8(JSON.stringify({ sdp: pc.localDescription.sdp })));
  const answered = new Promise((done) => onAnswer(done));
  box.put("req", me, join(new Uint8Array([keys.ct.length >> 8, keys.ct.length & 255]), keys.ct, offer));
  const sealed = await Promise.race([answered, sleep(20000)]);
  // The host stays silent when the password is wrong, so that is the likely reason if there is one.
  if (!sealed) give(hello.locked ? new Trouble("No answer. Check the password", true) : new Trouble("The host didn't answer. Ask for a new link"));
  const { sdp } = JSON.parse(text(open(keys.toGuest, sealed)));
  const up = new Promise((done, fail) => {
    const look = () => {
      if (pc.connectionState === "connected") done();
      if (pc.connectionState === "failed") fail(new Trouble("A strict network is blocking the connection. Try another Wi-Fi or mobile data"));
    };
    pc.onconnectionstatechange = look;
    setTimeout(() => fail(new Trouble("A strict network is blocking the connection. Try another Wi-Fi or mobile data")), 20000);
  });
  up.catch(() => {});
  await pc.setRemoteDescription({ type: "answer", sdp });
  await up.catch(give);
  return enter(pc, password, name).catch(give);
};

// ---- the host's web server, through the connection

const ask = (pc, method, path, headers = {}, body = new Uint8Array(), wait = 25000) =>
  new Promise((done, fail) => {
    const dc = pc.createDataChannel(`c${hex(random(3))}`);
    dc.binaryType = "arraybuffer";
    const parts = [];
    let size = 0;
    let need = Infinity;
    let head;
    const timer = setTimeout(() => end(new Error("late")), wait);
    const end = (error) => {
      clearTimeout(timer);
      dc.onclose = dc.onmessage = dc.onerror = null;
      dc.close();
      if (error || !head) fail(error ?? new Error("cut off"));
      else done({ ...head, body: join(...parts).subarray(head.at, need) });
    };
    dc.onopen = () => {
      const lines = [`${method} ${path} HTTP/1.1`, "Host: party", "Connection: close", `Content-Length: ${body.length}`, ...Object.entries(headers).map(([k, v]) => `${k}: ${v}`)];
      const all = join(utf8(`${lines.join("\r\n")}\r\n\r\n`), body);
      for (let i = 0; i < all.length; i += 16000) dc.send(all.slice(i, i + 16000));
    };
    dc.onmessage = (e) => {
      parts.push(new Uint8Array(e.data));
      size += e.data.byteLength;
      if (!head) {
        const so = join(...parts);
        const at = text(so.subarray(0, 4096)).indexOf("\r\n\r\n");
        if (at < 0) return;
        const lines = text(so.subarray(0, at)).split("\r\n");
        const length = lines.find((l) => /^content-length:/i.test(l));
        head = { status: Number(lines[0].split(" ")[1]), at: at + 4 };
        need = length ? at + 4 + Number(length.split(":")[1]) : Infinity;
      }
      if (size >= need) end();
    };
    dc.onclose = () => end(need < Infinity && size < need ? new Error("cut off") : undefined);
    dc.onerror = () => end(new Error("cut off"));
  });

const enter = async (pc, password, name) => {
  const hello = JSON.parse(text((await ask(pc, "GET", "/hello")).body));
  const keys = await session(password, hello);
  const who = utf8(JSON.stringify({ name, avatar: "" }));
  const r = await ask(pc, "POST", "/session", { "Content-Type": "application/json" }, utf8(JSON.stringify({ ct: b64(keys.ct), blob: b64(seal(keys.toHost, who)) })));
  if (r.status === 401) throw new Trouble("That password isn't right", true);
  if (r.status === 403) throw new Trouble("You can't join this party");
  if (r.status === 409) throw new Trouble("The party is full");
  if (r.status === 429) throw new Trouble("Too many wrong tries. Wait a minute and try again", true);
  if (r.status !== 200) throw new Trouble("The party didn't let you in. Try again");
  const reply = JSON.parse(text(r.body));
  const me = JSON.parse(text(open(keys.toGuest, unb64(reply.blob)))).id;
  const sid = { "x-sid": reply.sid };
  const rpc = async (req, wait) => {
    const a = await ask(pc, "POST", "/rpc", sid, seal(keys.toHost, utf8(JSON.stringify(req))), wait);
    if (a.status === 410) return { gone: true };
    if (a.status !== 200) throw new Error(`rpc ${a.status}`);
    return JSON.parse(text(open(keys.toGuest, a.body)));
  };
  return {
    me,
    pc,
    poll: (since) => rpc({ op: "poll", since }),
    say: (words) => rpc({ op: "say", text: words }),
    leave: () => rpc({ op: "leave" }, 1500).catch(() => {}).then(() => pc.close()),
    /** The next piece of the film: what it is, and its bytes. */
    async film(gen, next, low) {
      const a = await ask(pc, "GET", `/live?g=${gen}&i=${next}&low=${low ? 1 : 0}`, sid, undefined, 30000);
      // Hosts from before this existed don't know the address.
      if (a.status === 404) return { is: "old" };
      if (a.status === 410) return { is: "nothing" };
      if (a.status !== 200) throw new Error(`live ${a.status}`);
      const plain = open(keys.toGuest, a.body);
      const n = new DataView(plain.buffer, plain.byteOffset).getUint32(0);
      return { ...JSON.parse(text(plain.subarray(4, 4 + n))), data: plain.slice(4 + n) };
    },
  };
};
