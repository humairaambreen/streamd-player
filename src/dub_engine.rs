//! The local dubbing engine: the Chatterbox V3 voice, the checker that listens back to every
//! line, and voiceprints that tell which actor is speaking.
//!
//! Voice and checker each run in their own `llama-server`, so dropping one gives all of its
//! memory back. On small machines the pipeline keeps only one of them alive at a time.

use std::io::{Read, Write};
use std::path::{Path, PathBuf};
use std::process::{Child, Stdio};
use std::sync::atomic::{AtomicBool, Ordering::Relaxed};
use std::sync::{Arc, Mutex, Weak};
use std::time::{Duration, Instant};

use anyhow::{anyhow, bail, Context, Result};
use base64::Engine as _;
use ndarray::Array3;
use ort::session::Session;
use ort::value::Tensor;
use rustfft::{num_complex::Complex, FftPlanner};

use crate::onnx_ai::VocalTurn;

// ---------- llama-server child process ----------

struct Server {
    child: Worker,
    port: u16,
}

/// A model server that ends when dropped, and when the app quits in the middle of a dub: a child
/// process outlives its parent, and these hold gigabytes.
pub struct Worker(Arc<Mutex<Child>>);

/// Servers now running, or `None` once the app is quitting and may start no more.
static WORKERS: Mutex<Option<Vec<Weak<Mutex<Child>>>>> = Mutex::new(Some(Vec::new()));

impl Worker {
    pub fn spawn(cmd: &mut std::process::Command) -> std::io::Result<Self> {
        let mut workers = WORKERS.lock().unwrap_or_else(|e| e.into_inner());
        let Some(list) = workers.as_mut() else {
            return Err(std::io::Error::other("the app is quitting"));
        };
        let child = Arc::new(Mutex::new(cmd.spawn()?));
        list.retain(|w| w.strong_count() > 0);
        list.push(Arc::downgrade(&child));
        Ok(Self(child))
    }

    pub fn try_wait(&self) -> std::io::Result<Option<std::process::ExitStatus>> {
        self.0.lock().unwrap_or_else(|e| e.into_inner()).try_wait()
    }
}

fn end(child: &Mutex<Child>) {
    let mut c = child.lock().unwrap_or_else(|e| e.into_inner());
    let _ = c.kill();
    let _ = c.wait();
}

impl Drop for Worker {
    fn drop(&mut self) {
        end(&self.0);
    }
}

/// Ends every model server. Call when the app quits.
pub fn end_all_workers() {
    let list = WORKERS.lock().unwrap_or_else(|e| e.into_inner()).take();
    list.into_iter().flatten().filter_map(|w| w.upgrade()).for_each(|c| end(&c));
}

impl Server {
    /// One slot and a 2048 context: the defaults make Chatterbox take 3.9 GB instead of 1.2 GB.
    fn start(model: &Path, mmproj: &Path, cancel: &AtomicBool) -> Result<Self> {
        Self::start_on(true, model, mmproj, cancel).or_else(|e| {
            if cancel.load(Relaxed) {
                return Err(e);
            }
            // A full or unsupported graphics card must not stop the dub.
            Self::start_on(false, model, mmproj, cancel)
        })
    }

    fn start_on(gpu: bool, model: &Path, mmproj: &Path, cancel: &AtomicBool) -> Result<Self> {
        let (bin, lib) = crate::ai::find_worker_bin(&["llama-server"])
            .ok_or_else(|| anyhow!("llama.cpp runner is not installed"))?;
        let port = std::net::TcpListener::bind(("127.0.0.1", 0))?.local_addr()?.port();
        let mut cmd = crate::ai::worker_cmd(&bin, lib.as_deref());
        cmd.arg("-m")
            .arg(model)
            .arg("--mmproj")
            .arg(mmproj)
            .args(["--host", "127.0.0.1", "--port", &port.to_string()])
            .args(["-c", "2048", "-np", "1", "-ub", "256", "--no-webui"])
            .args(crate::ai::device_args(gpu))
            .stdin(Stdio::null())
            .stdout(Stdio::null())
            .stderr(Stdio::null());
        let child = Worker::spawn(&mut cmd)
            .context("start llama-server")?;
        let srv = Self { child, port };
        let deadline = Instant::now() + Duration::from_secs(90);
        while Instant::now() < deadline {
            if cancel.load(Relaxed) {
                bail!("cancelled");
            }
            if let Some(st) = srv.child.try_wait()? {
                bail!("llama-server stopped while loading ({st})");
            }
            if srv.request("GET", "/health", "", Duration::from_secs(2), cancel).is_ok() {
                return Ok(srv);
            }
            std::thread::sleep(Duration::from_millis(150));
        }
        bail!("llama-server took too long to load")
    }

    /// Plain HTTP over loopback. Returns the body of a 200 reply. Reads in short steps so that
    /// cancelling a dub does not wait for the line being spoken.
    fn request(
        &self,
        method: &str,
        path: &str,
        body: &str,
        timeout: Duration,
        cancel: &AtomicBool,
    ) -> Result<Vec<u8>> {
        let mut s = std::net::TcpStream::connect(("127.0.0.1", self.port))?;
        s.set_read_timeout(Some(Duration::from_millis(250)))?;
        s.set_write_timeout(Some(Duration::from_secs(15)))?;
        let head = format!(
            "{method} {path} HTTP/1.1\r\nHost: 127.0.0.1:{}\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n",
            self.port,
            body.len()
        );
        s.write_all(head.as_bytes())?;
        s.write_all(body.as_bytes())?;
        let deadline = Instant::now() + timeout;
        let mut raw = Vec::new();
        let mut buf = [0u8; 16 * 1024];
        loop {
            match s.read(&mut buf) {
                Ok(0) => break,
                Ok(n) => raw.extend_from_slice(&buf[..n]),
                Err(e)
                    if matches!(
                        e.kind(),
                        std::io::ErrorKind::WouldBlock
                            | std::io::ErrorKind::TimedOut
                            | std::io::ErrorKind::Interrupted
                    ) => {}
                Err(e) => return Err(e.into()),
            }
            if cancel.load(Relaxed) {
                bail!("cancelled");
            }
            if Instant::now() > deadline {
                bail!("llama-server did not answer in time");
            }
        }
        parse_http_reply(&raw)
    }
}

fn parse_http_reply(raw: &[u8]) -> Result<Vec<u8>> {
    let cut = raw
        .windows(4)
        .position(|w| w == b"\r\n\r\n")
        .ok_or_else(|| anyhow!("incomplete reply"))?;
    let head = String::from_utf8_lossy(&raw[..cut]);
    let status = head.lines().next().unwrap_or("");
    let body = &raw[cut + 4..];
    if !status.contains(" 200 ") {
        bail!("{status}: {}", String::from_utf8_lossy(&body[..body.len().min(200)]));
    }
    let chunked = head
        .lines()
        .any(|l| l.to_ascii_lowercase().replace(' ', "") == "transfer-encoding:chunked");
    if !chunked {
        return Ok(body.to_vec());
    }
    let (mut out, mut rest) = (Vec::new(), body);
    loop {
        let eol = rest
            .windows(2)
            .position(|w| w == b"\r\n")
            .ok_or_else(|| anyhow!("bad chunked reply"))?;
        let size = std::str::from_utf8(&rest[..eol])?.split(';').next().unwrap_or("").trim();
        let n = usize::from_str_radix(size, 16)?;
        if n == 0 {
            return Ok(out);
        }
        let data = rest.get(eol + 2..eol + 2 + n).ok_or_else(|| anyhow!("short chunk"))?;
        out.extend_from_slice(data);
        rest = rest.get(eol + 4 + n..).ok_or_else(|| anyhow!("short chunk"))?;
    }
}

fn b64_file(path: &Path) -> Result<String> {
    Ok(base64::engine::general_purpose::STANDARD.encode(std::fs::read(path)?))
}

// ---------- The voice ----------

/// Chatterbox Multilingual V3: speaks a line in the voice of a short reference clip.
pub struct Voice(Server);

impl Voice {
    pub fn start(dir: &Path, cancel: &AtomicBool) -> Result<Self> {
        Server::start(
            &dir.join("chatterbox-Q8_0.gguf"),
            &dir.join("mmproj-chatterbox-F16.gguf"),
            cancel,
        )
        .map(Self)
    }

    pub fn speak(
        &self,
        text: &str,
        lang: &str,
        reference: &Path,
        seed: u32,
        out: &Path,
        cancel: &AtomicBool,
    ) -> Result<()> {
        let body = serde_json::json!({
            "input": text,
            "lang": lang,
            "seed": seed,
            "speaker_ref_b64": voice_sample(reference)?,
        })
        .to_string();
        let wav = self.0.request("POST", "/tts", &body, Duration::from_secs(240), cancel)?;
        if wav.len() < 1024 || !wav.starts_with(b"RIFF") {
            bail!("the voice returned no audio");
        }
        std::fs::write(out, wav)?;
        Ok(())
    }
}

/// A speaker's sample as the voice needs it. The voice comes out as loud as its sample: near full
/// scale it clips inside the model, and turning it down later leaves it distorted.
fn voice_sample(reference: &Path) -> Result<String> {
    let sample = reference.with_extension("sample.wav");
    let (rate, ch, pcm) = crate::onnx_ai::read_wav_f32(reference)?;
    crate::onnx_ai::write_wav_i16(&sample, rate, ch, &at_level(&pcm, rate as usize, SAMPLE_LEVEL))?;
    let b64 = b64_file(&sample);
    let _ = std::fs::remove_file(&sample);
    b64
}

// ---------- The ears ----------

/// Qwen3-ASR: transcribes the source and listens back to every dubbed line.
pub struct Ears(Server);

/// Qwen's name for each language code we dub into that it can also hear.
fn asr_language(code: &str) -> Option<&'static str> {
    Some(match code {
        "en" => "English",
        "hi" => "Hindi",
        "es" => "Spanish",
        "fr" => "French",
        "de" => "German",
        "ja" => "Japanese",
        "ko" => "Korean",
        "pt" => "Portuguese",
        "ar" => "Arabic",
        "zh" => "Chinese",
        "it" => "Italian",
        "ru" => "Russian",
        _ => return None,
    })
}

#[derive(Clone, Debug, Default, PartialEq)]
pub struct Heard {
    pub text: String,
    pub language: String,
}

impl Ears {
    pub fn start(dir: &Path, cancel: &AtomicBool) -> Result<Self> {
        Server::start(
            &dir.join("Qwen3-ASR-0.6B-Q8_0.gguf"),
            &dir.join("mmproj-Qwen3-ASR-0.6B-Q8_0.gguf"),
            cancel,
        )
        .map(Self)
    }

    /// `language` locks the language. Without it, short shouts come back as Chinese or Italian.
    pub fn hear(&self, wav: &Path, language: Option<&str>, cancel: &AtomicBool) -> Result<Heard> {
        self.hear_in_scene(wav, language, "", cancel)
    }

    /// `scene` is what is said around the clip; it settles words that sound alike.
    fn hear_in_scene(
        &self,
        wav: &Path,
        language: Option<&str>,
        scene: &str,
        cancel: &AtomicBool,
    ) -> Result<Heard> {
        let mut messages = Vec::new();
        if !scene.is_empty() {
            messages.push(serde_json::json!({"role": "system", "content": scene}));
        }
        messages.push(serde_json::json!({
            "role": "user",
            "content": [{"type": "input_audio", "input_audio": {"data": b64_file(wav)?, "format": "wav"}}],
        }));
        if let Some(l) = language {
            messages.push(serde_json::json!({
                "role": "assistant", "content": format!("language {l}<asr_text>"),
            }));
        }
        let body = serde_json::json!({"messages": messages, "temperature": 0, "max_tokens": 256});
        let raw = self.0.request(
            "POST",
            "/v1/chat/completions",
            &body.to_string(),
            Duration::from_secs(60),
            cancel,
        )?;
        let v: serde_json::Value = serde_json::from_slice(&raw)?;
        let msg = &v["choices"][0]["message"];
        let content = msg["content"].as_str().unwrap_or("");
        let text = content.rsplit("<asr_text>").next().unwrap_or("").trim().to_string();
        let language = language.map(str::to_string).unwrap_or_else(|| {
            msg["reasoning_content"]
                .as_str()
                .unwrap_or("")
                .trim()
                .trim_start_matches("language")
                .trim()
                .to_string()
        });
        Ok(Heard { text, language })
    }

    /// Transcribes every clip of a section. Lines heard in another language than the rest of the
    /// section are usually misheard shouts, so they are heard again in the main language.
    pub fn hear_section(&self, clips: &[&Path], cancel: &AtomicBool) -> Result<Vec<Heard>> {
        let mut heard = clips
            .iter()
            .map(|p| self.hear(p, None, cancel))
            .collect::<Result<Vec<_>>>()?;
        if let Some(main) = main_language(&heard) {
            for (h, p) in heard.iter_mut().zip(clips) {
                let short = h.text.chars().filter(|c| c.is_alphanumeric()).count() < 24;
                if h.language != main && short {
                    *h = self.hear(p, Some(&main), cancel)?;
                }
            }
        }
        // Listen once more knowing the scene: "damn cell" becomes "damn cellar" when everyone
        // else talks about the cellar.
        let first: Vec<String> = heard.iter().map(|h| h.text.clone()).collect();
        for (i, (h, p)) in heard.iter_mut().zip(clips).enumerate() {
            if first.len() < 3 || letters(&h.text) < SCENE_LETTERS || h.language.is_empty() {
                continue;
            }
            let near = first[i.saturating_sub(6)..i].iter().chain(first[i + 1..].iter().take(4));
            let scene: String =
                near.map(String::as_str).collect::<Vec<_>>().join(" ").chars().take(1200).collect();
            // The first hearing stands if this one fails.
            match self.hear_in_scene(p, Some(&h.language), &scene, cancel) {
                Ok(again) if same_line(&h.text, &again.text) => h.text = again.text,
                _ if cancel.load(Relaxed) => bail!("cancelled"),
                _ => {}
            }
        }
        Ok(heard)
    }

    /// Fraction of `expected` that the clip gets wrong, or `None` if the language is not covered.
    pub fn error_rate(
        &self,
        wav: &Path,
        expected: &str,
        lang_code: &str,
        cancel: &AtomicBool,
    ) -> Option<f32> {
        let heard = self.hear(wav, Some(asr_language(lang_code)?), cancel).ok()?;
        Some(char_error(expected, &heard.text))
    }
}

fn letters(text: &str) -> usize {
    text.chars().filter(|c| c.is_alphanumeric()).count()
}

/// Shorter lines are not heard again: given the scene, the model repeats it instead of listening.
const SCENE_LETTERS: usize = 16;

/// Whether a second hearing only corrects a few words of the first.
fn same_line(first: &str, again: &str) -> bool {
    letters(again) > 0 && char_error(first, again) <= 0.25
}

/// The language most of the text is in.
pub fn main_language(heard: &[Heard]) -> Option<String> {
    let mut by: std::collections::HashMap<&str, usize> = Default::default();
    for h in heard.iter().filter(|h| !h.language.is_empty()) {
        *by.entry(&h.language).or_default() += h.text.len();
    }
    by.into_iter().max_by_key(|&(_, n)| n).map(|(l, _)| l.to_string())
}

/// Character error rate, ignoring case, spaces, punctuation and Hindi spelling variants.
pub fn char_error(expected: &str, heard: &str) -> f32 {
    fn norm(s: &str) -> Vec<char> {
        s.chars()
            .flat_map(|c| match c {
                // Precomposed nukta letters and their plain forms are used interchangeably.
                '\u{0958}' => 'क'.to_lowercase(),
                '\u{0959}' => 'ख'.to_lowercase(),
                '\u{095A}' => 'ग'.to_lowercase(),
                '\u{095B}' => 'ज'.to_lowercase(),
                '\u{095C}' => 'ड'.to_lowercase(),
                '\u{095D}' => 'ढ'.to_lowercase(),
                '\u{095E}' => 'फ'.to_lowercase(),
                'ँ' => 'ं'.to_lowercase(),
                _ => c.to_lowercase(),
            })
            // Devanagari vowel signs are not all alphanumeric; the dandas are punctuation.
            .filter(|&c| {
                c != '\u{093C}'
                    && !matches!(c, '।' | '॥')
                    && (c.is_alphanumeric() || ('\u{0900}'..='\u{097F}').contains(&c))
            })
            .collect()
    }
    let (r, h) = (norm(expected), norm(heard));
    if r.is_empty() {
        return if h.is_empty() { 0.0 } else { 1.0 };
    }
    let mut prev: Vec<usize> = (0..=h.len()).collect();
    for (i, a) in r.iter().enumerate() {
        let mut cur = vec![i + 1];
        for (j, b) in h.iter().enumerate() {
            cur.push((prev[j + 1] + 1).min(cur[j] + 1).min(prev[j] + usize::from(a != b)));
        }
        prev = cur;
    }
    prev[h.len()] as f32 / r.len() as f32
}

/// Whether a voiceprint is a man's (`Some(true)`), a woman's, or unclear. Pitch can't tell: a
/// shouting man passes 280 Hz.
pub fn sounds_male(print: &[f32]) -> Option<bool> {
    if print.len() != GENDER_AXIS.len() {
        return None;
    }
    let score = male_score(print);
    (score.abs() >= GENDER_MARGIN).then_some(score > 0.0)
}

fn male_score(print: &[f32]) -> f32 {
    print.iter().zip(&GENDER_AXIS).map(|(a, b)| a * f32::from(*b)).sum::<f32>() * GENDER_SCALE
}

/// Direction from women's to men's voiceprints, fitted on the 40 speakers of LibriSpeech dev-clean
/// (CC BY 4.0). On speakers it was not fitted on: 97% right with 20% left as unclear, against
/// 90% for a pitch threshold.
#[rustfmt::skip]
const GENDER_AXIS: [i8; 256] = [
    24, 36, -51, 39, 33, 44, -20, -65, 26, -14, 31, 12, 6, 35, 54, -39,
    13, 10, 8, 9, -64, 3, 127, -45, -44, -28, -1, 64, -14, 30, 11, 72,
    79, -19, 64, -29, 10, -7, 27, 62, 12, -21, 33, 9, -5, -17, 67, -36,
    52, -13, 36, 27, 34, -36, -8, -56, 23, -7, 49, 2, -10, -49, -20, 8,
    -71, -20, 59, -17, 3, 60, -48, -19, -7, -10, 4, 59, -16, -17, 51, 9,
    -78, 35, 7, 10, -8, 55, -43, -2, -77, -51, -12, -68, 29, -32, 36, -16,
    -1, 17, -49, 24, 5, -18, -22, 29, 31, -22, 20, -25, -83, 63, 23, -5,
    9, 87, 56, -67, -60, -45, -12, -40, -20, 21, 78, -2, 27, 41, -62, 16,
    3, -72, 12, -28, -10, 19, -55, -58, 3, -48, 16, -21, 36, -39, 24, 58,
    -47, 13, -10, 34, -1, -56, 36, 1, 18, -6, 1, 83, 22, -31, 1, 29,
    18, -45, -33, 73, -4, -69, 5, -33, -30, 5, 26, 2, 28, -51, 62, 44,
    -42, 22, -28, -37, 62, 31, 11, -39, -18, -12, -8, -3, 13, 104, -57, 52,
    61, 23, -70, 71, 15, -68, 12, 92, 63, -8, -5, 38, 10, -16, 54, -14,
    8, -16, -62, -13, -18, 18, 25, 3, -46, -55, -17, -10, -25, -10, 49, -8,
    -19, 33, 20, -45, -32, -69, -29, -60, -61, -1, -34, 74, 58, -23, 58, -75,
    -74, 40, 22, -4, -52, 12, -19, -64, 11, 11, -13, 3, -14, 24, -54, -48,
];
const GENDER_SCALE: f32 = 0.00656737;
const GENDER_MARGIN: f32 = 0.5;

// ---------- Speaking a section, with checks ----------

pub struct Line {
    pub text: String,
    pub reference: PathBuf,
    pub out: PathBuf,
}

/// Above this, a line is spoken again with another seed.
const RETRY_ERROR: f32 = 0.08;
/// Above this after the retry, the line is unusable and the original audio is kept.
const REJECT_ERROR: f32 = 0.60;

/// In a word of a few letters one misheard letter is already a big error, so only a take that
/// rambles (scored 1.0 or more, with extra words) is refused there.
fn reject_above(text: &str) -> f32 {
    if letters(text) <= 6 { 0.99 } else { REJECT_ERROR }
}

/// Loudness of the speech itself, ignoring pauses and noise far below it.
pub fn speech_level(pcm: &[f32], rate: usize) -> f32 {
    let frames: Vec<(f32, f32)> = pcm
        .chunks_exact((rate / 100).max(1))
        .map(|c| {
            let peak = c.iter().fold(0.0f32, |m, x| m.max(x.abs()));
            (peak, c.iter().map(|x| x * x).sum::<f32>() / c.len() as f32)
        })
        .collect();
    let top = frames.iter().fold(0.0f32, |m, f| m.max(f.0));
    let active: Vec<f32> = frames.iter().filter(|f| f.0 > top * 0.1).map(|f| f.1).collect();
    if active.is_empty() {
        return 0.0;
    }
    (active.iter().sum::<f32>() / active.len() as f32).sqrt()
}

/// Speech level of the samples given to the voice: -27 dB.
const SAMPLE_LEVEL: f32 = 0.045;

/// The same sound with its speech at `level`. One gain for all of it: a leveller would pump.
fn at_level(pcm: &[f32], rate: usize, level: f32) -> Vec<f32> {
    let now = speech_level(pcm, rate);
    let gain = if now > 1e-5 { level / now } else { 1.0 };
    pcm.iter().map(|x| x * gain).collect()
}

/// Takes out the hiss the voice adds between and behind words. Without ffmpeg the take stays as is.
fn clean_noise(take: &Path) {
    let out = take.with_extension("clean.wav");
    let ok = crate::proc::command("ffmpeg")
        .args(["-v", "error", "-y", "-i"])
        .arg(take)
        // The denoiser delays the sound by 25 ms, so it needs that much silence to finish.
        .args(["-af", "highpass=f=70,apad=pad_dur=0.05,afftdn=nr=14:nf=-38:tn=1", "-c:a", "pcm_s16le"])
        .arg(&out)
        .stdin(std::process::Stdio::null())
        .status()
        .is_ok_and(|s| s.success());
    if !ok || std::fs::rename(&out, take).is_err() {
        let _ = std::fs::remove_file(&out);
    }
}

/// Whether a take ran into full scale.
fn clipped(take: &Path) -> bool {
    crate::onnx_ai::read_wav_f32(take)
        .is_ok_and(|(_, _, pcm)| pcm.iter().filter(|x| x.abs() >= 0.998).count() >= 4)
}

/// Gain that lets a take be heard like the actor was. At equal level Hindi dubs measured 2 to 4 dB
/// quieter to the ear than the film, so they go 4 dB over, and near speech never drops below
/// -25 dB. Peaks may pass the limiter's ceiling by 1 dB at most: more is heard as distortion.
pub fn match_level(take: &Path, actor: f32) -> f32 {
    // Takes are mono.
    let Ok((rate, _, pcm)) = crate::onnx_ai::read_wav_f32(take) else { return 1.0 };
    let peak = pcm.iter().fold(0.0f32, |m, x| m.max(x.abs()));
    level_gain(speech_level(&pcm, rate as usize), peak, actor)
}

fn level_gain(level: f32, peak: f32, actor: f32) -> f32 {
    if level < 1e-4 || actor < 1e-4 {
        return 1.0;
    }
    ((actor * 1.58).max(0.056) / level).min(DUB_CEILING * 1.12 / peak.max(1e-4)).clamp(0.03, 12.0)
}

/// Peak allowed for a dubbed line.
pub const DUB_CEILING: f32 = 0.85;

/// Cuts the silence around a take but leaves a margin, so soft first and last sounds survive.
/// Pauses inside the line stay: they are part of how it is said.
pub fn trim_ends(take: &Path, out: &Path) -> Result<()> {
    let (rate, ch, pcm) = crate::onnx_ai::read_wav_f32(take)?;
    let ch = ch.max(1) as usize;
    let mono: Vec<f32> =
        pcm.chunks_exact(ch).map(|c| c.iter().sum::<f32>() / ch as f32).collect();
    let (a, b) = spoken_span(&mono, rate as usize);
    crate::onnx_ai::write_wav_i16(out, rate, 1, &mono[a..b])
}

fn spoken_span(mono: &[f32], rate: usize) -> (usize, usize) {
    let quiet = 0.003;
    let Some(first) = mono.iter().position(|x| x.abs() > quiet) else {
        return (0, mono.len());
    };
    let last = mono.iter().rposition(|x| x.abs() > quiet).unwrap_or(first);
    (first.saturating_sub(rate * 6 / 100), (last + rate * 12 / 100).min(mono.len()))
}

/// More than 20 dB below the section's main speech, taken as its louder lines: several faint
/// noises must not pass for normal.
pub fn far_away(level: f32, section: &[f32]) -> bool {
    let mut s = section.to_vec();
    s.sort_by(f32::total_cmp);
    s.len() >= 3 && level < s[s.len() * 3 / 4] * 0.1
}

/// Whether a take runs far longer than its text can account for.
fn rambles(take: &Path, text: &str, lang: &str) -> bool {
    crate::ai::probe_wav_duration(take)
        .is_some_and(|secs| too_long(secs, crate::ai::spoken_secs(text, lang)))
}

fn too_long(secs: f64, expected: f64) -> bool {
    secs > expected * 2.0 + 1.2
}

pub struct EngineDirs {
    pub voice: PathBuf,
    pub ears: Option<PathBuf>,
}

/// Speaks every line, listens back, and retries the bad ones. Returns whether each line is usable.
/// With `one_at_a_time` the voice is unloaded before the checker is loaded.
#[allow(clippy::too_many_arguments)]
pub fn speak_section(
    dirs: &EngineDirs,
    voice: &mut Option<Voice>,
    ears: &mut Option<Ears>,
    lines: &[Line],
    lang: &str,
    one_at_a_time: bool,
    cancel: &AtomicBool,
    mut progress: impl FnMut(usize),
) -> Result<Vec<bool>> {
    let ears_dir = dirs.ears.as_ref().filter(|_| asr_language(lang).is_some());
    let mut best: Vec<Option<f32>> = vec![None; lines.len()];
    let mut todo: Vec<usize> = (0..lines.len()).collect();
    for seed in [7u32, 8, 9] {
        if todo.is_empty() {
            break;
        }
        let mut takes = Vec::with_capacity(todo.len());
        if one_at_a_time {
            *ears = None;
        }
        if voice.is_none() {
            *voice = Some(Voice::start(&dirs.voice, cancel)?);
        }
        let v = voice.as_ref().expect("started above");
        for &i in &todo {
            if seed == 7 {
                progress(i);
            }
            let take = lines[i].out.with_extension(format!("take{seed}.wav"));
            v.speak(&lines[i].text, lang, &lines[i].reference, seed, &take, cancel)?;
            takes.push((i, take));
        }
        let Some(dir) = ears_dir else {
            // Nothing can check this language: use the first take.
            for (i, take) in takes {
                std::fs::rename(&take, &lines[i].out)?;
                best[i] = Some(0.0);
            }
            break;
        };
        if one_at_a_time {
            *voice = None;
        }
        if ears.is_none() {
            *ears = Some(Ears::start(dir, cancel)?);
        }
        let e = ears.as_ref().expect("started above");
        for (i, take) in takes {
            // A checker failure must not cost the user a good line.
            let mut err = e.error_rate(&take, &lines[i].text, lang, cancel).unwrap_or(0.0);
            if rambles(&take, &lines[i].text, lang) {
                // The words can be right and still be followed by seconds of noise the checker
                // skips. Cut that off, but prefer another take: the cut also takes soft endings.
                crate::ai::trim_babble_tail(&take);
                err = err.max(0.30);
                if rambles(&take, &lines[i].text, lang) {
                    err = 1.0;
                }
            }
            if clipped(&take) {
                err = err.max(0.30);
            }
            if cancel.load(Relaxed) {
                bail!("cancelled");
            }
            if best[i].is_none_or(|b| err < b) {
                std::fs::rename(&take, &lines[i].out)?;
                best[i] = Some(err);
            } else {
                let _ = std::fs::remove_file(&take);
            }
        }
        todo.retain(|&i| best[i].is_some_and(|b| b > RETRY_ERROR));
    }
    if one_at_a_time {
        *ears = None;
    }
    for (l, _) in lines.iter().zip(&best).filter(|(_, b)| b.is_some()) {
        clean_noise(&l.out);
    }
    Ok(best
        .into_iter()
        .zip(lines)
        .map(|(b, l)| b.is_some_and(|b| b <= reject_above(&l.text)))
        .collect())
}

// ---------- Voiceprints ----------

const SR: usize = 16_000;
const FFT: usize = 512;
const WIN: usize = 400;
const HOP: usize = 160;
const MELS: usize = 80;

/// WeSpeaker ResNet34: turns speech into a direction that is stable per person, even when they
/// go from talking to shouting.
pub struct Voiceprint {
    session: Session,
    window: Vec<f32>,
    /// Per mel band: first FFT bin and its weights.
    mel: Vec<(usize, Vec<f32>)>,
}

fn cosine(a: &[f32], b: &[f32]) -> f32 {
    let dot: f32 = a.iter().zip(b).map(|(x, y)| x * y).sum();
    let n = |v: &[f32]| v.iter().map(|x| x * x).sum::<f32>().sqrt();
    dot / (n(a) * n(b)).max(1e-9)
}

fn normalized(mut v: Vec<f32>) -> Vec<f32> {
    let n = v.iter().map(|x| x * x).sum::<f32>().sqrt().max(1e-9);
    v.iter_mut().for_each(|x| *x /= n);
    v
}

/// Kaldi's 80-band mel filters, 20 Hz to 8 kHz.
fn mel_filters() -> Vec<(usize, Vec<f32>)> {
    let to_mel = |f: f32| 1127.0 * (1.0 + f / 700.0).ln();
    let (lo, hi) = (to_mel(20.0), to_mel(SR as f32 / 2.0));
    let step = (hi - lo) / (MELS + 1) as f32;
    (0..MELS)
        .map(|b| {
            let (l, c, r) = (lo + b as f32 * step, lo + (b + 1) as f32 * step, lo + (b + 2) as f32 * step);
            let mut first = None;
            let mut w = Vec::new();
            for k in 0..FFT / 2 {
                let m = to_mel(k as f32 * SR as f32 / FFT as f32);
                if m > l && m < r {
                    first.get_or_insert(k);
                    w.push(if m <= c { (m - l) / (c - l) } else { (r - m) / (r - c) });
                }
            }
            (first.unwrap_or(0), w)
        })
        .collect()
}

impl Voiceprint {
    pub fn load(models_dir: &Path) -> Result<Self> {
        let path = models_dir.join("wespeaker_en_voxceleb_resnet34_LM.onnx");
        if !path.is_file() {
            bail!("voiceprint model is not installed");
        }
        crate::onnx_ai::init_ort(models_dir)?;
        let session = Session::builder()?.with_intra_threads(2)?.commit_from_file(&path)?;
        let window = (0..WIN)
            .map(|i| 0.54 - 0.46 * (2.0 * std::f32::consts::PI * i as f32 / (WIN - 1) as f32).cos())
            .collect();
        Ok(Self { session, window, mel: mel_filters() })
    }

    /// Voiceprint of 16 kHz mono speech, or `None` if there is too little of it.
    pub fn embed(&mut self, pcm: &[f32]) -> Option<Vec<f32>> {
        if pcm.len() < SR * 2 / 5 {
            return None;
        }
        let frames = (pcm.len() - WIN) / HOP + 1;
        let mut feats = Array3::<f32>::zeros((1, frames, MELS));
        let fft = FftPlanner::<f32>::new().plan_fft_forward(FFT);
        for t in 0..frames {
            let f = &pcm[t * HOP..t * HOP + WIN];
            let mean = f.iter().sum::<f32>() / WIN as f32;
            let x: Vec<f32> = f.iter().map(|s| (s - mean) * 32768.0).collect();
            let mut buf = vec![Complex::new(0.0f32, 0.0); FFT];
            for i in 0..WIN {
                let prev = x[i.saturating_sub(1)];
                buf[i].re = (x[i] - 0.97 * prev) * self.window[i];
            }
            fft.process(&mut buf);
            for (b, (first, w)) in self.mel.iter().enumerate() {
                let e: f32 = w.iter().enumerate().map(|(k, w)| w * buf[first + k].norm_sqr()).sum();
                feats[[0, t, b]] = e.max(f32::EPSILON).ln();
            }
        }
        for b in 0..MELS {
            let mut col = feats.slice_mut(ndarray::s![0, .., b]);
            let mean = col.mean().unwrap_or(0.0);
            col -= mean;
        }
        let input = Tensor::from_array(feats).ok()?;
        let out = self.session.run(ort::inputs![input]).ok()?;
        let (_, data) = out[0].try_extract_tensor::<f32>().ok()?;
        Some(normalized(data.to_vec()))
    }

    /// Works out who says each turn, splitting turns where one person takes over from another.
    /// `known` are the voices met so far. Returned ids index `known`, then new voices.
    ///
    /// One line that holds two voices is enough to make both people look like one, so turns are
    /// first cut wherever the voice might change, then grouped, and neighbouring pieces of the
    /// same person are joined again.
    pub fn who_speaks(
        &mut self,
        wav_16k: &Path,
        turns: Vec<VocalTurn>,
        known: &[Vec<f32>],
    ) -> Result<(Vec<VocalTurn>, Vec<usize>, Vec<Vec<f32>>)> {
        let (sr, ch, pcm) = crate::onnx_ai::read_wav_f32(wav_16k)?;
        if sr as usize != SR || ch != 1 {
            bail!("voiceprints need 16 kHz mono audio");
        }
        let part = |a: f64, b: f64| {
            let i = ((a * SR as f64) as usize).min(pcm.len());
            &pcm[i..((b * SR as f64) as usize).clamp(i, pcm.len())]
        };
        let mut pieces: Vec<(usize, f64, f64)> = Vec::new();
        for (ti, t) in turns.iter().enumerate() {
            let mut from = t.start;
            for at in voice_changes(&self.windows(&part, t.start, t.end)) {
                let at = quietest(&pcm, at - 0.2, at + 0.2);
                pieces.push((ti, from, at));
                from = at;
            }
            pieces.push((ti, from, t.end));
        }
        // A call far in the background is no evidence of who is talking here.
        let levels: Vec<f32> =
            pieces.iter().map(|&(_, a, b)| speech_level(part(a, b), SR)).collect();
        let prints: Vec<_> = pieces
            .iter()
            .zip(&levels)
            .map(|(&(_, a, b), &level)| {
                let near = !far_away(level, &levels);
                ((b - a) as f32, near.then(|| self.embed(part(a, b))).flatten())
            })
            .collect();
        let (mut ids, voices) = group_voices(&prints, known);
        // A scrap between two pieces of one person is a pause or a breath, not a reply.
        for i in 1..ids.len().saturating_sub(1) {
            let (a, b, c) = (pieces[i - 1], pieces[i], pieces[i + 1]);
            if b.2 - b.1 < 1.0 && a.0 == b.0 && b.0 == c.0 && ids[i - 1] == ids[i + 1] {
                ids[i] = ids[i - 1];
            }
        }
        let mut joined: Vec<((usize, f64, f64), usize)> = Vec::new();
        for (p, id) in pieces.into_iter().zip(ids) {
            match joined.last_mut() {
                Some((last, last_id)) if last.0 == p.0 && *last_id == id => last.2 = p.2,
                _ => joined.push((p, id)),
            }
        }
        let spans = joined.into_iter().map(|((ti, a, b), id)| {
            // Cuts land in pauses, so drop the silence they leave at the edges.
            let whole = a == turns[ti].start && b == turns[ti].end;
            let (a, b) = if whole { (a, b) } else { trim_quiet(&pcm, a, b) };
            (a, b, id)
        });
        let (turns, ids) = join_sentences(spans)
            .into_iter()
            .map(|(a, b, id)| {
                let mut t = crate::onnx_ai::vocal_turn(&pcm, SR as u32, a, b);
                t.orig_rms = speech_level(part(a, b), SR);
                (t, id)
            })
            .unzip();
        Ok((turns, ids, voices))
    }

    /// Voiceprints of the second before and after each possible cut in a turn, as `(time,
    /// similarity)`. Cuts leave at least `MIN_PIECE` on both sides.
    fn windows<'a>(
        &mut self,
        part: &impl Fn(f64, f64) -> &'a [f32],
        start: f64,
        end: f64,
    ) -> Vec<(f64, f32)> {
        const STEP: f64 = 0.25;
        if end - start < 2.0 * MIN_PIECE {
            return Vec::new();
        }
        let n = ((end - start - 1.0) / STEP) as usize + 1;
        let prints: Vec<_> = (0..n)
            .map(|i| self.embed(part(start + i as f64 * STEP, start + i as f64 * STEP + 1.0)))
            .collect();
        (0..n.saturating_sub(4))
            .filter_map(|i| {
                let at = start + i as f64 * STEP + 1.0;
                Some((at, cosine(prints[i].as_ref()?, prints[i + 4].as_ref()?)))
            })
            .collect()
    }
}

/// Shortest piece a turn is cut into, in seconds.
const MIN_PIECE: f64 = 1.0;
/// Speech on both sides of a point is this unlike where the voice may have changed.
const MAYBE_CHANGED: f32 = 0.25;

/// Times where the voice may change, least similar first choice, at least `MIN_PIECE` apart.
fn voice_changes(similarity: &[(f64, f32)]) -> Vec<f64> {
    let mut low: Vec<_> = similarity.iter().filter(|s| s.1 < MAYBE_CHANGED).collect();
    low.sort_by(|a, b| a.1.total_cmp(&b.1));
    let mut cuts: Vec<f64> = Vec::new();
    for &&(t, _) in &low {
        if cuts.iter().all(|c| (c - t).abs() >= MIN_PIECE) {
            cuts.push(t);
        }
    }
    cuts.sort_by(f64::total_cmp);
    cuts
}

/// Joins lines one person says with only a breath in between. Whole sentences are understood,
/// translated and spoken better than halves.
fn join_sentences(spans: impl Iterator<Item = (f64, f64, usize)>) -> Vec<(f64, f64, usize)> {
    let mut out: Vec<(f64, f64, usize)> = Vec::new();
    for (a, b, id) in spans {
        match out.last_mut() {
            Some(l) if l.2 == id && a - l.1 < 0.35 && b - l.0 <= 8.0 => l.1 = b,
            _ => out.push((a, b, id)),
        }
    }
    out
}

/// Shrinks a range to where the speech is, leaving 80 ms around it.
fn trim_quiet(pcm: &[f32], a: f64, b: f64) -> (f64, f64) {
    let step = SR / 50;
    let first = (a * SR as f64) as usize;
    let last = ((b * SR as f64) as usize).min(pcm.len());
    let level: Vec<f32> = pcm[first.min(last)..last]
        .chunks_exact(step)
        .map(|c| (c.iter().map(|s| s * s).sum::<f32>() / step as f32).sqrt())
        .collect();
    let floor = level.iter().copied().fold(0.0, f32::max) * 0.08;
    let (Some(i), Some(j)) = (
        level.iter().position(|&l| l > floor),
        level.iter().rposition(|&l| l > floor),
    ) else {
        return (a, b);
    };
    let at = |k: usize| a + k as f64 * 0.02;
    ((at(i) - 0.08).max(a), (at(j + 1) + 0.08).min(b))
}

/// Middle of the quietest 60 ms in a range, so a cut does not land inside a word.
fn quietest(pcm: &[f32], lo: f64, hi: f64) -> f64 {
    let step = SR / 50;
    let (a, b) = ((lo.max(0.0) * SR as f64) as usize, (hi.max(0.0) * SR as f64) as usize);
    (a..b)
        .step_by(step)
        .filter(|&i| i + 3 * step <= pcm.len())
        .min_by(|&x, &y| {
            let e = |i: usize| pcm[i..i + 3 * step].iter().map(|s| s * s).sum::<f32>();
            e(x).total_cmp(&e(y))
        })
        .map_or((lo + hi) / 2.0, |i| (i as f64 + 1.5 * step as f64) / SR as f64)
}

/// Two groups whose lines are on average this similar are the same person.
const SAME_VOICE: f32 = 0.22;
/// A voice needs this much speech, in seconds, before it counts as a new person.
const NEW_VOICE_SECS: f32 = 3.0;

/// Groups lines by voice. Known voices never merge with each other.
fn group_voices(
    lines: &[(f32, Option<Vec<f32>>)],
    known: &[Vec<f32>],
) -> (Vec<usize>, Vec<Vec<f32>>) {
    struct Group {
        members: Vec<usize>,
        secs: f32,
        known: Option<usize>,
        lines: Vec<usize>,
    }
    // Known voices first, as if each were one long line.
    let mut points: Vec<(&[f32], f32)> = known.iter().map(|e| (e.as_slice(), 12.0)).collect();
    let mut groups: Vec<Group> = (0..known.len())
        .map(|i| Group { members: vec![i], secs: 12.0, known: Some(i), lines: vec![] })
        .collect();
    for (i, (secs, e)) in lines.iter().enumerate() {
        if let (true, Some(e)) = (*secs >= 0.9, e) {
            groups.push(Group { members: vec![points.len()], secs: *secs, known: None, lines: vec![i] });
            points.push((e, *secs));
        }
    }
    let alike: Vec<Vec<f32>> = points
        .iter()
        .map(|a| points.iter().map(|b| cosine(a.0, b.0)).collect())
        .collect();
    let average = |a: &Group, b: &Group| {
        let (mut sum, mut weight) = (0.0, 0.0);
        for &i in &a.members {
            for &j in &b.members {
                let w = points[i].1 * points[j].1;
                sum += alike[i][j] * w;
                weight += w;
            }
        }
        sum / weight
    };
    loop {
        let mut best: Option<(usize, usize, f32)> = None;
        for a in 0..groups.len() {
            for b in a + 1..groups.len() {
                if groups[a].known.is_some() && groups[b].known.is_some() {
                    continue;
                }
                let s = average(&groups[a], &groups[b]);
                if s >= SAME_VOICE && best.is_none_or(|(_, _, m)| s > m) {
                    best = Some((a, b, s));
                }
            }
        }
        let Some((a, b, _)) = best else { break };
        let g = groups.remove(b);
        groups[a].members.extend(g.members);
        groups[a].secs += g.secs;
        groups[a].lines.extend(g.lines);
    }
    // Brief leftovers join whoever they sound most like, unless nobody else is there.
    if groups.iter().any(|g| g.known.is_some() || g.secs >= NEW_VOICE_SECS) {
        groups.retain(|g| g.known.is_some() || g.secs >= NEW_VOICE_SECS);
    }
    // New people are numbered in the order they first speak.
    groups.sort_by_key(|g| match g.known {
        Some(k) => (0, k),
        None => (1, g.lines.iter().copied().min().unwrap_or(0)),
    });
    let voices: Vec<Vec<f32>> = groups
        .iter()
        .map(|g| {
            let mut sum = vec![0.0; points[g.members[0]].0.len()];
            for &m in &g.members {
                let (e, w) = points[m];
                sum.iter_mut().zip(e).for_each(|(x, y)| *x += y * w);
            }
            normalized(sum)
        })
        .collect();
    let mut last = 0;
    let ids = lines
        .iter()
        .enumerate()
        .map(|(i, (_, e))| {
            let id = groups.iter().position(|g| g.lines.contains(&i)).or_else(|| {
                let e = e.as_ref()?;
                let like: Vec<f32> = voices.iter().map(|v| cosine(e, v)).collect();
                let sex = |v: &[f32]| if v.len() == GENDER_AXIS.len() { male_score(v) } else { 0.0 };
                let sexes: Vec<f32> = voices.iter().map(|v| sex(v)).collect();
                likeliest(&like, sex(e), &sexes, (i > 0).then_some(last))
            });
            last = id.unwrap_or(last);
            last
        })
        .collect();
    (ids, voices)
}

/// Below this the voiceprint of a short line says little: on 1 s noisy clips of 40 readers it
/// picked the right one of three only 61 to 84% of the time, against 99% above 0.35.
const WEAK_MATCH: f32 = 0.2;
/// On those same clips, a line reading this clearly as a man or a woman always was one.
const CLEAR_SEX: f32 = 0.7;

/// Who said a line that fits nobody well. `sex` is positive for men.
fn likeliest(like: &[f32], sex: f32, sexes: &[f32], previous: Option<usize>) -> Option<usize> {
    let best = |ids: &[usize]| ids.iter().copied().max_by(|&a, &b| like[a].total_cmp(&like[b]));
    let all: Vec<usize> = (0..like.len()).collect();
    let top = best(&all)?;
    if like[top] >= WEAK_MATCH {
        return Some(top);
    }
    let mut fits = all.clone();
    if sex.abs() >= CLEAR_SEX {
        // Someone clearly of that sex if there is one, else anyone not clearly of the other.
        let agree = |least: f32| -> Vec<usize> {
            all.iter().copied().filter(|&i| sexes[i] * sex.signum() >= least).collect()
        };
        fits = [agree(0.3), agree(-0.3)].into_iter().find(|f| !f.is_empty()).unwrap_or(fits);
    }
    let top = best(&fits)?;
    // A dead heat: a short line after someone else's is more often a reply.
    let tied: Vec<usize> = fits
        .iter()
        .copied()
        .filter(|&i| like[top] - like[i] < 0.03 && Some(i) != previous)
        .collect();
    best(&tied).or(Some(top))
}

/// What `vocal_turn` reports when it found no pitch.
const UNMEASURED_PITCH: f32 = 130.0;

/// A speaker's sex for grammar, from their voiceprint and calmest pitch (0 if unknown). A deep
/// voice settles an unclear print; a high one doesn't, since shouting raises it. Prints leaning
/// male count as male. That is only a guess, but Hindi falls back on masculine forms as well.
pub fn speaker_is_male(print: &[f32], calmest: f32) -> Option<bool> {
    sounds_male(print)
        .or((calmest > 60.0 && calmest < 135.0).then_some(true))
        .or((print.len() == GENDER_AXIS.len() && male_score(print) >= 0.0).then_some(true))
}

/// Lowest pitch among this person's lines that are long enough to measure.
pub fn calmest_pitch(spans: &[(f64, f64, f32, f32)]) -> f32 {
    spans
        .iter()
        .filter(|s| s.1 - s.0 >= 1.5 && s.3 > 60.0 && s.3 != UNMEASURED_PITCH)
        .map(|s| s.3)
        .min_by(f32::total_cmp)
        .unwrap_or(0.0)
}

/// Builds a reference clip for one speaker from their steadiest lines: a calm, clean sample
/// clones better than the single loudest shout. `spans` are seconds in `vocals`.
/// The fourth value is the pitch in Hz, 0 if unknown: shouting raises it, and a voice cloned from
/// shouting sounds strained in every line.
pub fn build_reference(
    vocals: &Path,
    spans: &[(f64, f64, f32, f32)],
    out_24k: &Path,
) -> Result<f64> {
    let (sr, ch, pcm) = crate::onnx_ai::read_wav_f32(vocals)?;
    let (rate, ch) = (sr as f64, ch.max(1) as usize);
    let mut rms: Vec<f32> = spans.iter().map(|s| s.2).collect();
    rms.sort_by(f32::total_cmp);
    let typical = rms.get(rms.len() / 2).copied().unwrap_or(0.05).max(1e-4);
    // Longer lines first, marked down the further their loudness is from normal for this person.
    let mut order: Vec<&(f64, f64, f32, f32)> = spans.iter().collect();
    let calmest = calmest_pitch(spans);
    let score = |s: &(f64, f64, f32, f32)| {
        let calm = if s.3 > 60.0 { (calmest / s.3).clamp(0.3, 1.0).powi(2) } else { 0.5 };
        (s.1 - s.0) as f32 * calm / (1.0 + (s.2.max(1e-4) / typical).ln().abs())
    };
    order.sort_by(|a, b| score(b).total_cmp(&score(a)));
    let mut clip: Vec<f32> = Vec::new();
    for &&(a, b, ..) in &order {
        if clip.len() as f64 / rate >= 6.0 {
            break;
        }
        let end = b.min(a + 10.0 - clip.len() as f64 / rate);
        let (i, j) = ((a * rate) as usize * ch, (end * rate) as usize * ch);
        let part = pcm.get(i.min(pcm.len())..j.min(pcm.len())).unwrap_or(&[]);
        let mut mono: Vec<f32> = part.chunks_exact(ch).map(|c| c.iter().sum::<f32>() / ch as f32).collect();
        let (n, fade) = (mono.len(), (rate * 0.012) as usize);
        for k in 0..fade.min(n / 2) {
            let g = k as f32 / fade as f32;
            mono[k] *= g;
            mono[n - 1 - k] *= g;
        }
        clip.extend(mono);
        clip.extend(std::iter::repeat_n(0.0, (rate * 0.08) as usize));
    }
    if clip.is_empty() {
        bail!("no speech for a reference");
    }
    let clip = at_level(&clip, sr as usize, 0.08);
    let raw = out_24k.with_extension("raw.wav");
    crate::onnx_ai::write_wav_i16(&raw, sr, 1, &clip)?;
    let ok = crate::proc::command("ffmpeg")
        .args(["-y", "-v", "error", "-i"])
        .arg(&raw)
        .args(["-ac", "1", "-ar", "24000", "-f", "wav"])
        .arg(out_24k)
        .stdin(Stdio::null())
        .status()?
        .success();
    let _ = std::fs::remove_file(&raw);
    if !ok {
        bail!("could not write the reference clip");
    }
    Ok(clip.len() as f64 / rate)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn unit(i: usize) -> Vec<f32> {
        (0..8).map(|k| if k == i { 1.0 } else { 0.05 }).collect()
    }

    #[test]
    fn char_error_ignores_spelling_variants_and_punctuation() {
        assert_eq!(char_error("इंतज़ार किया!", "इंतजार  किया।"), 0.0);
        assert_eq!(char_error("यहाँ", "यहां"), 0.0);
        assert_eq!(char_error("Hello, World", "hello world"), 0.0);
        assert!(char_error("जल्दी करो", "你好") >= 1.0);
        assert!((char_error("abcd", "abxd") - 0.25).abs() < 1e-6);
    }

    #[test]
    fn groups_lines_by_voice_and_keeps_known_ids() {
        let l = |s: f32, i: usize| (s, Some(unit(i)));
        let (ids, voices) = group_voices(&[l(2.0, 1), l(3.5, 0), l(3.0, 1), l(0.5, 0)], &[]);
        assert_eq!(ids, [0, 1, 0, 1]);
        assert_eq!(voices.len(), 2);
        // The same people in a later section keep their numbers; a newcomer gets the next one.
        let (ids, voices) = group_voices(&[l(2.0, 0), l(3.5, 5), l(2.0, 1)], &voices);
        assert_eq!(ids, [1, 2, 0]);
        assert_eq!(voices.len(), 3);
    }

    #[test]
    fn a_brief_noise_is_not_a_new_person() {
        let (ids, voices) = group_voices(&[(3.0, Some(unit(0))), (1.1, Some(unit(4)))], &[]);
        assert_eq!((ids, voices.len()), (vec![0, 0], 1));
        let (ids, _) = group_voices(&[(0.6, None)], &[]);
        assert_eq!(ids, [0]);
    }

    #[test]
    fn cuts_where_the_voice_may_change_and_keeps_pieces_long() {
        let s = [(1.0, 0.6), (1.25, 0.2), (1.5, -0.1), (1.75, 0.1), (2.0, 0.5), (3.0, 0.15), (3.25, 0.4)];
        assert_eq!(voice_changes(&s), [1.5, 3.0]);
        assert!(voice_changes(&[(1.0, 0.5), (1.25, 0.4)]).is_empty());
    }

    #[test]
    fn joins_a_sentence_broken_by_a_breath() {
        let spans = [(0.0, 1.0, 0), (1.2, 2.2, 0), (2.3, 3.0, 1), (4.0, 5.0, 1), (5.1, 12.5, 1)];
        assert_eq!(
            join_sentences(spans.into_iter()),
            [(0.0, 2.2, 0), (2.3, 3.0, 1), (4.0, 5.0, 1), (5.1, 12.5, 1)]
        );
    }

    #[test]
    fn levels_follow_the_speech_not_the_pauses() {
        let loud = |i: usize| if i % 2 == 0 { 0.2f32 } else { -0.2 };
        let solid: Vec<f32> = (0..16_000).map(loud).collect();
        let gappy: Vec<f32> = (0..32_000).map(|i| if i < 16_000 { loud(i) } else { 0.004 }).collect();
        assert!((speech_level(&solid, SR) - 0.2).abs() < 1e-4);
        assert!((speech_level(&gappy, SR) - 0.2).abs() < 1e-4);
        assert_eq!(speech_level(&[], SR), 0.0);
        // The real scene: speech near -26 dB, a distant shout at -48 dB, a weak word at -42 dB.
        let section = [0.04, 0.045, 0.05, 0.004, 0.008, 0.05];
        assert!(far_away(0.004, &section) && !far_away(0.008, &section));
        assert!(!far_away(0.001, &[0.05, 0.001]));
        // Half the lines being faint does not make them normal.
        assert!(far_away(0.004, &[0.04, 0.05, 0.004, 0.003, 0.004, 0.05]));
    }

    #[test]
    fn a_second_hearing_may_fix_words_but_not_replace_the_line() {
        // Both from the real scene.
        assert!(same_line(
            "Go down in your damn cell. Get out of here.",
            "Go down in your damn cellar. Get out of here."
        ));
        assert!(!same_line("West and west.", "If you're stupid enough to go die in that trap."));
        assert!(letters("You bastard!") < SCENE_LETTERS && !same_line("You bastard!", ""));
    }

    #[test]
    fn calm_pitch_ignores_short_and_unmeasured_lines() {
        let spans = [(0.0, 5.0, 0.1, 210.0), (6.0, 9.0, 0.1, 140.0), (9.0, 9.5, 0.1, 90.0), (10.0, 14.0, 0.1, 0.0)];
        assert_eq!(calmest_pitch(&spans), 140.0);
        assert_eq!(calmest_pitch(&[]), 0.0);
        assert_eq!(calmest_pitch(&[(0.0, 4.0, 0.1, UNMEASURED_PITCH)]), 0.0);
        // A print that leans neither way: only a measured deep voice decides.
        assert_eq!(speaker_is_male(&[], 110.0), Some(true));
        assert_eq!(speaker_is_male(&[], 0.0), None);
        assert_eq!(speaker_is_male(&[], 230.0), None);
    }

    #[test]
    fn trimming_leaves_a_margin_and_the_pauses() {
        let mut pcm = vec![0.0f32; 4000];
        for i in (1000..1500).chain(2500..3000) {
            pcm[i] = 0.1;
        }
        assert_eq!(spoken_span(&pcm, 1000), (940, 3119));
        assert_eq!(spoken_span(&[0.0; 10], 1000), (0, 10));
    }

    #[test]
    fn weak_lines_go_to_a_fitting_person() {
        // Real scores. A woman's last line, right after a man's, went to him.
        assert_eq!(likeliest(&[0.03, 0.09, 0.13], -0.94, &[0.0, -0.62, 0.1], Some(2)), Some(1));
        // A shout that fits two men equally goes to the one who was not just talking.
        assert_eq!(likeliest(&[0.14, 0.14], 0.14, &[0.8, 0.7], Some(0)), Some(1));
        // An unclear reading changes nothing, and a good match always wins.
        assert_eq!(likeliest(&[0.03, 0.09, 0.13], -0.4, &[0.0, -0.62, 0.1], Some(0)), Some(2));
        assert_eq!(likeliest(&[0.40, 0.10], -0.9, &[0.8, -0.8], Some(0)), Some(0));
        // Nobody of that sex is known: whoever is not clearly the other.
        assert_eq!(likeliest(&[0.15, 0.05], -0.9, &[0.8, 0.0], None), Some(1));
        assert_eq!(likeliest(&[], 0.0, &[], None), None);
    }

    #[cfg(unix)]
    #[test]
    fn a_dropped_worker_is_gone() {
        let w = Worker::spawn(crate::proc::command("sleep").arg("60")).unwrap();
        assert!(w.try_wait().unwrap().is_none());
        let child = w.0.clone();
        drop(w);
        assert!(child.lock().unwrap().try_wait().unwrap().is_some());
    }

    #[test]
    fn dubbed_lines_are_loud_enough_and_never_crushed() {
        let db = |x: f32| 20.0 * x.log10();
        // An actor at -20 dB: the dub goes 4 dB over.
        assert!((db(0.045 * level_gain(0.045, 0.2, 0.1)) + 16.0).abs() < 0.1);
        // A quiet scene is lifted to -25 dB.
        assert!((db(0.045 * level_gain(0.045, 0.2, 0.02)) + 25.0).abs() < 0.1);
        // A shout is held back by its peaks.
        assert!(0.2 * level_gain(0.045, 0.2, 0.3) <= DUB_CEILING * 1.121);
        let tone: Vec<f32> = (0..16_000).map(|i| if i % 2 == 0 { 0.5 } else { -0.5 }).collect();
        assert!((speech_level(&at_level(&tone, SR, SAMPLE_LEVEL), SR) - SAMPLE_LEVEL).abs() < 1e-4);
    }

    #[test]
    fn short_words_are_not_refused_for_one_letter() {
        assert!(reject_above("खैर।") > 0.9);
        assert_eq!(reject_above("जल्दी करो, वो आ रहे हैं!"), REJECT_ERROR);
    }

    #[test]
    fn nonsense_after_the_words_counts_as_too_long() {
        // Real takes: 9 s for a 34 letter line was babble, the others were fine.
        for (secs, letters, bad) in [(9.08, 34.0, true), (4.4, 77.0, false), (1.6, 12.0, false), (3.3, 34.0, false)] {
            assert_eq!(too_long(secs, letters / 16.0), bad, "{secs} s");
        }
    }

    #[test]
    fn trims_silence_left_by_a_cut() {
        let mut pcm = vec![0.0f32; SR * 3];
        pcm[SR..SR * 2].iter_mut().enumerate().for_each(|(i, s)| *s = if i % 40 < 20 { 0.2 } else { -0.2 });
        let (a, b) = trim_quiet(&pcm, 0.0, 3.0);
        assert!((a - 0.92).abs() < 0.03 && (b - 2.08).abs() < 0.03, "{a} {b}");
        assert_eq!(trim_quiet(&vec![0.0; SR], 0.0, 1.0), (0.0, 1.0));
    }

    #[test]
    fn reads_plain_and_chunked_replies() {
        let plain = b"HTTP/1.1 200 OK\r\nContent-Length: 3\r\n\r\nabc";
        assert_eq!(parse_http_reply(plain).unwrap(), b"abc");
        let chunked = b"HTTP/1.1 200 OK\r\nTransfer-Encoding: chunked\r\n\r\n3\r\nabc\r\n2\r\nde\r\n0\r\n\r\n";
        assert_eq!(parse_http_reply(chunked).unwrap(), b"abcde");
        assert!(parse_http_reply(b"HTTP/1.1 400 Bad\r\n\r\nno").is_err());
    }

    #[test]
    fn the_section_language_is_the_one_most_text_is_in() {
        let h = |t: &str, l: &str| Heard { text: t.into(), language: l.into() };
        let v = [h("Now get down there", "English"), h("有本事", "Chinese"), h("You are her father", "English")];
        assert_eq!(main_language(&v).as_deref(), Some("English"));
    }

    /// `VOICE_SAMPLE=a.wav,b.wav` (16 kHz mono, in film order) prints who says what.
    #[test]
    #[ignore]
    fn who_speaks_on_files() {
        let mut vp = Voiceprint::load(&crate::ai::ai_models_dir()).unwrap();
        let mut known: Vec<Vec<f32>> = Vec::new();
        for f in std::env::var("VOICE_SAMPLE").expect("VOICE_SAMPLE").split(',') {
            let t0 = Instant::now();
            let turns = crate::onnx_ai::detect_vocal_turns(Path::new(f)).unwrap();
            let (turns, ids, voices) = vp.who_speaks(Path::new(f), turns, &known).unwrap();
            eprintln!("== {f} ({} voices, {:.1}s)", voices.len(), t0.elapsed().as_secs_f32());
            let (_, _, pcm) = crate::onnx_ai::read_wav_f32(Path::new(f)).unwrap();
            for (t, id) in turns.iter().zip(&ids) {
                let e = vp.embed(&pcm[(t.start * SR as f64) as usize..(t.end * SR as f64) as usize]);
                let near: Vec<String> = e
                    .iter()
                    .flat_map(|e| voices.iter().map(move |v| format!("{:.2}", cosine(e, v))))
                    .collect();
                eprintln!(
                    "{:6.2} - {:6.2}  level {:.0} dB  person {id}  f0 {:.0}  like {}  male {:?}",
                    t.start, t.end, 20.0 * t.orig_rms.max(1e-6).log10(), t.f0_hz, near.join(" "), e.as_deref().map(male_score)
                );
            }
            for (i, v) in voices.iter().enumerate() {
                eprintln!("person {i} male: {:?}", sounds_male(v));
            }
            known = voices;
        }
    }
}
