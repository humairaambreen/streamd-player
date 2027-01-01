//! The film, in a form any browser can play, for friends who join a party from a link.
//!
//! One ffmpeg turns what the host is watching into small pieces of H.264 and AAC, a little ahead
//! of the host's own position. Everyone watching in a browser gets the same pieces, so three
//! friends cost the computer no more than one. Nothing is written to disk.

use std::{
    collections::VecDeque,
    io::Read,
    process::{Child, Stdio},
    sync::{
        atomic::{AtomicBool, AtomicU64, Ordering::Relaxed},
        Arc, Mutex,
    },
    time::{Duration, Instant},
};

/// How far ahead of the host to work, and how much of what was already shown to keep.
const AHEAD: f64 = 40.0;
const BEHIND: f64 = 20.0;
/// Nobody has asked for a piece in this long: stop working.
const IDLE: Duration = Duration::from_secs(40);

/// What to convert: the film, which of its sound tracks, and the sound to use instead (a dub).
#[derive(Clone, Debug)]
pub struct Source {
    pub video: String,
    pub track: usize,
    pub audio: Option<String>,
    /// How tall the picture is, or 0 until the player knows.
    pub height: u32,
}

impl Source {
    fn same(&self, other: &Source) -> bool {
        (&self.video, self.track, &self.audio) == (&other.video, other.track, &other.audio)
    }
}

/// The tallest picture sent, and the one for when somebody's connection can't keep up.
pub const FULL: u32 = 1080;
pub const LOW: u32 = 720;

#[derive(Default)]
struct Buf {
    init: Option<Arc<Vec<u8>>>,
    /// Where each piece starts in the film, and the piece.
    pieces: VecDeque<(f64, Arc<Vec<u8>>)>,
    /// Number of the oldest piece still here.
    first: u64,
    done: bool,
    failed: bool,
}

pub struct Live {
    pub gen: u32,
    /// Goes up when it's another film, not just another moment or sound track.
    pub film: u32,
    pub source: Source,
    /// The tallest picture this stream may have.
    pub tall: u32,
    pub start: f64,
    began: Instant,
    buf: Arc<Mutex<Buf>>,
    stop: Arc<AtomicBool>,
    child: Arc<Mutex<Option<Child>>>,
    asked: Mutex<Instant>,
}

pub enum Piece {
    /// The opening of a new stream, and which piece to ask for next.
    Init(Arc<Vec<u8>>, u64),
    Film(f64, Arc<Vec<u8>>),
    End,
    Failed,
    NotYet,
}

impl Live {
    /// `pos` is the host's position in milliseconds, kept up to date by the party.
    pub fn start(gen: u32, film: u32, source: Source, tall: u32, start: f64, pos: Arc<AtomicU64>) -> Arc<Live> {
        let live = Arc::new(Live {
            gen,
            film,
            source: source.clone(),
            tall,
            start,
            began: Instant::now(),
            buf: Arc::default(),
            stop: Arc::default(),
            child: Arc::default(),
            asked: Mutex::new(Instant::now()),
        });
        let (buf, stop, child) = (live.buf.clone(), live.stop.clone(), live.child.clone());
        std::thread::spawn(move || {
            let mut inputs = vec![source.video.clone()];
            let mut looked_up = false;
            let mut encoders = encoders(if source.height > 0 { source.height.min(tall) } else { tall }).into_iter();
            let mut encoder = encoders.next();
            while let Some(codec) = &encoder {
                if stop.load(Relaxed) {
                    return;
                }
                if run(&inputs, &source, codec, tall, start, &pos, &buf, &stop, &child) {
                    buf.lock().unwrap().done = true;
                    return;
                }
                // A web page rather than a file, such as YouTube: ask yt-dlp where the film is.
                if !looked_up && is_page(&source.video) {
                    looked_up = true;
                    if let Some(found) = look_up(&source.video, tall) {
                        inputs = found;
                        continue;
                    }
                }
                encoder = encoders.next();
            }
            buf.lock().unwrap().failed = true;
        });
        live
    }

    /// Whether these pieces still cover where the host is.
    pub fn covers(&self, source: &Source, pos: f64) -> bool {
        if !self.source.same(source) || self.stop.load(Relaxed) {
            return false;
        }
        let b = self.buf.lock().unwrap();
        if b.failed {
            return true;
        }
        let (Some(first), Some(last)) = (b.pieces.front(), b.pieces.back()) else {
            return pos >= self.start - 1.0 && (pos <= self.start + 15.0 || self.began.elapsed() < Duration::from_secs(20));
        };
        pos >= first.0 - 1.0 && (b.done || pos <= last.0 + 10.0 || self.began.elapsed() < Duration::from_secs(10))
    }

    /// Piece `want` of stream `gen`, or the opening for someone who isn't on this stream yet.
    pub fn piece(&self, gen: u32, want: u64, pos: f64) -> Piece {
        *self.asked.lock().unwrap() = Instant::now();
        let b = self.buf.lock().unwrap();
        if b.failed {
            return Piece::Failed;
        }
        let Some(init) = &b.init else { return Piece::NotYet };
        if gen != self.gen || want < b.first {
            if b.pieces.is_empty() {
                return Piece::NotYet;
            }
            let at = b.pieces.iter().rposition(|(t, _)| *t <= pos).unwrap_or(0);
            return Piece::Init(init.clone(), b.first + at as u64);
        }
        match b.pieces.get((want - b.first) as usize) {
            Some((t, data)) => Piece::Film(*t, data.clone()),
            None if b.done => Piece::End,
            None => Piece::NotYet,
        }
    }

    pub fn idle(&self) -> bool {
        self.asked.lock().unwrap().elapsed() > IDLE
    }
}

impl Drop for Live {
    fn drop(&mut self) {
        self.stop.store(true, Relaxed);
        if let Some(mut c) = self.child.lock().unwrap().take() {
            let _ = c.kill();
            let _ = c.wait();
        }
    }
}

/// The video chip where there is one we can count on, then the processor.
fn encoders(height: u32) -> Vec<Vec<String>> {
    let (rate, most, room) = if height > LOW { ("5000k", "6000k", "10000k") } else { ("2500k", "3000k", "5000k") };
    let list = |a: &[&str]| a.iter().map(|s| s.to_string()).collect::<Vec<_>>();
    let mut all = Vec::new();
    if cfg!(target_os = "macos") {
        all.push(list(&["-c:v", "h264_videotoolbox", "-allow_sw", "1", "-profile:v", "main", "-b:v", rate, "-maxrate", most, "-bufsize", room, "-bf", "0"]));
    }
    all.push(list(&["-c:v", "libx264", "-preset", "veryfast", "-profile:v", "main", "-crf", "23", "-maxrate", rate, "-bufsize", room, "-bf", "0"]));
    all
}

fn is_page(url: &str) -> bool {
    url.starts_with("http") && !url.starts_with("http://127.0.0.1")
}

/// The address of the film behind a page, or of its picture and its sound.
fn look_up(page: &str, tall: u32) -> Option<Vec<String>> {
    let out = crate::proc::command("yt-dlp")
        .args(crate::proc::YTDLP_JS)
        .args(["--no-playlist", "--no-warnings", "-f", &format!("bv*[height<={tall}]+ba/b[height<={tall}]/b"), "-g", "--", page])
        .stdin(Stdio::null())
        .stderr(Stdio::null())
        .output()
        .ok()?;
    let found: Vec<String> = String::from_utf8_lossy(&out.stdout).lines().filter(|l| l.starts_with("http")).take(2).map(str::to_string).collect();
    (!found.is_empty()).then_some(found)
}

fn arguments(inputs: &[String], source: &Source, codec: &[String], tall: u32, start: f64) -> Vec<String> {
    let dub = source.audio.as_deref();
    let mut a: Vec<String> = ["-hide_banner", "-loglevel", "error", "-nostdin"].map(String::from).to_vec();
    let at = format!("{start:.3}");
    for i in inputs.iter().map(String::as_str).chain(dub) {
        a.extend(["-ss", &at, "-i", i].map(String::from));
    }
    let sound = match dub {
        Some(_) => format!("{}:a:0?", inputs.len()),
        // A page can hand over the picture and the sound separately; then there is only one track.
        None if inputs.len() > 1 => "1:a:0?".into(),
        None => format!("0:a:{}?", source.track),
    };
    // `V` leaves out cover pictures, which would otherwise count as a film one frame long.
    a.extend(["-map".into(), "0:V:0?".into(), "-map".into(), sound, "-sn".into(), "-dn".into()]);
    let wide = tall * 16 / 9;
    a.extend(["-vf".into(), format!("scale='min({wide},iw)':'min({tall},ih)':force_original_aspect_ratio=decrease:force_divisible_by=2,format=yuv420p")]);
    a.extend_from_slice(codec);
    // A piece starts at every key frame, so every two seconds. Music has none and is cut by length.
    a.extend(
        [
            "-g", "600", "-force_key_frames", "expr:gte(t,n_forced*2)", "-c:a", "aac", "-b:a", "128k", "-ac", "2", "-ar", "48000", "-max_muxing_queue_size", "1024",
            "-min_frag_duration", "1500000", "-frag_duration", "4000000", "-movflags", "+frag_keyframe+empty_moov+default_base_moof+delay_moov", "-f", "mp4", "pipe:1",
        ]
        .map(String::from),
    );
    a
}

/// Converts until the film ends. False if nothing came out at all.
#[allow(clippy::too_many_arguments)]
fn run(inputs: &[String], source: &Source, codec: &[String], tall: u32, start: f64, pos: &AtomicU64, buf: &Mutex<Buf>, stop: &AtomicBool, slot: &Mutex<Option<Child>>) -> bool {
    let Ok(mut child) = crate::proc::command("ffmpeg").args(arguments(inputs, source, codec, tall, start)).stdin(Stdio::null()).stdout(Stdio::piped()).stderr(Stdio::null()).spawn() else {
        return false;
    };
    let mut out = std::io::BufReader::with_capacity(1 << 16, child.stdout.take().expect("piped"));
    {
        let mut s = slot.lock().unwrap();
        if stop.load(Relaxed) {
            let _ = child.kill();
            let _ = child.wait();
            return true;
        }
        *s = Some(child);
    }
    let (mut init, mut head, mut scale, mut any) = (Vec::new(), Vec::new(), 0u32, false);
    while let Some((kind, data)) = read_box(&mut out) {
        match &kind {
            b"ftyp" => init = data,
            b"moov" => {
                scale = timescale(&data).unwrap_or(0);
                init.extend_from_slice(&data);
                buf.lock().unwrap().init = Some(Arc::new(std::mem::take(&mut init)));
            }
            b"moof" => head = data,
            b"mdat" if !head.is_empty() && scale > 0 => {
                let t = start + decode_time(&head).unwrap_or(0) as f64 / scale as f64;
                head.extend_from_slice(&data);
                any = true;
                let mut b = buf.lock().unwrap();
                b.pieces.push_back((t, Arc::new(std::mem::take(&mut head))));
                let now = pos.load(Relaxed) as f64 / 1000.0;
                while b.pieces.get(1).is_some_and(|(next, _)| *next < now - BEHIND) {
                    b.pieces.pop_front();
                    b.first += 1;
                }
                drop(b);
                // Far enough ahead: let ffmpeg wait until the host catches up.
                while !stop.load(Relaxed) && t > pos.load(Relaxed) as f64 / 1000.0 + AHEAD {
                    std::thread::sleep(Duration::from_millis(200));
                }
            }
            _ => {}
        }
        if stop.load(Relaxed) {
            break;
        }
    }
    if let Some(mut c) = slot.lock().unwrap().take() {
        let _ = c.kill();
        let _ = c.wait();
    }
    any || stop.load(Relaxed)
}

// ---------------------------------------------------------------- just enough MP4

fn be32(b: &[u8], at: usize) -> Option<u32> {
    Some(u32::from_be_bytes(b.get(at..at + 4)?.try_into().ok()?))
}

/// The next whole box, its header included.
fn read_box(r: &mut impl Read) -> Option<([u8; 4], Vec<u8>)> {
    let mut h = [0u8; 8];
    r.read_exact(&mut h).ok()?;
    let size = be32(&h, 0)? as usize;
    // Pieces are a few hundred kilobytes; anything huge means we lost our place.
    if !(8..64 << 20).contains(&size) {
        return None;
    }
    let mut data = vec![0u8; size];
    data[..8].copy_from_slice(&h);
    r.read_exact(&mut data[8..]).ok()?;
    Some((h[4..8].try_into().ok()?, data))
}

/// The first box found by walking down `path`, without its header.
fn find<'a>(mut b: &'a [u8], path: &[&[u8; 4]]) -> Option<&'a [u8]> {
    for want in path {
        loop {
            let size = be32(b, 0)? as usize;
            if size < 8 || size > b.len() {
                return None;
            }
            if b[4..8] == want[..] {
                b = &b[8..size];
                break;
            }
            b = &b[size..];
        }
    }
    Some(b)
}

fn timescale(moov: &[u8]) -> Option<u32> {
    let m = find(moov, &[b"moov", b"trak", b"mdia", b"mdhd"])?;
    be32(m, if *m.first()? == 1 { 20 } else { 12 })
}

fn decode_time(moof: &[u8]) -> Option<u64> {
    let t = find(moof, &[b"moof", b"traf", b"tfdt"])?;
    if *t.first()? == 1 {
        Some(u64::from_be_bytes(t.get(4..12)?.try_into().ok()?))
    } else {
        be32(t, 4).map(u64::from)
    }
}

#[cfg(test)]
pub(crate) mod tests {
    use super::*;

    /// A short film with a tone, made on the spot.
    pub(crate) fn film(name: &str, secs: u32, video: bool) -> std::path::PathBuf {
        let p = std::env::temp_dir().join(format!("streamd-live-{}-{name}", std::process::id()));
        let mut c = crate::proc::command("ffmpeg");
        c.args(["-v", "error", "-y"]);
        if video {
            c.args(["-f", "lavfi", "-i", &format!("testsrc2=s=320x180:r=24:d={secs}")]);
        }
        c.args(["-f", "lavfi", "-i", &format!("sine=f=440:d={secs}"), "-shortest"]).arg(&p);
        assert!(c.status().unwrap().success());
        p
    }

    fn wait(l: &Live, gen: u32, want: u64, pos: f64) -> Piece {
        for _ in 0..200 {
            match l.piece(gen, want, pos) {
                Piece::NotYet => std::thread::sleep(Duration::from_millis(50)),
                p => return p,
            }
        }
        Piece::NotYet
    }

    #[test]
    fn a_film_comes_out_in_pieces_from_where_the_host_is() {
        let f = film("a.mkv", 20, true);
        let src = Source { video: f.to_string_lossy().into(), track: 0, audio: None, height: 0 };
        let l = Live::start(7, 1, src.clone(), LOW, 5.0, Arc::new(AtomicU64::new(5000)));
        let Piece::Init(init, n) = wait(&l, 0, 0, 5.0) else { panic!("no opening") };
        assert!(find(&init, &[b"moov", b"trak", b"mdia", b"minf", b"stbl", b"stsd"]).is_some());
        let (mut n, mut last, mut count) = (n, 0.0, 0);
        loop {
            match wait(&l, 7, n, 5.0) {
                Piece::Film(t, data) => {
                    assert!(t >= 5.0 - 0.1 && t > last && &data[4..8] == b"moof");
                    (last, n, count) = (t, n + 1, count + 1);
                }
                Piece::End => break,
                _ => panic!("stopped early"),
            }
        }
        assert!((6..=9).contains(&count) && last > 17.0, "{count} pieces, last at {last}");
        assert!(l.covers(&src, 8.0) && !l.covers(&src, 1.0));
        assert!(!l.covers(&Source { audio: Some("dub".into()), ..src }, 8.0));
        let _ = std::fs::remove_file(f);
    }

    #[test]
    fn music_works_and_a_missing_file_says_so() {
        let f = film("b.m4a", 8, false);
        let l = Live::start(1, 1, Source { video: f.to_string_lossy().into(), track: 0, audio: None, height: 0 }, FULL, 0.0, Arc::default());
        assert!(matches!(wait(&l, 0, 0, 0.0), Piece::Init(..)));
        assert!(matches!(wait(&l, 1, 1, 0.0), Piece::Film(..)));
        let _ = std::fs::remove_file(f);
        let l = Live::start(1, 1, Source { video: "/nowhere.mkv".into(), track: 0, audio: None, height: 0 }, FULL, 0.0, Arc::default());
        assert!(matches!(wait(&l, 0, 0, 0.0), Piece::Failed));
    }
}
