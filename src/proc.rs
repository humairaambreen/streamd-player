//! Starting the helper programs streamd relies on: ffmpeg, ffprobe, yt-dlp and the model runners.
//!
//! streamd is a windowed program, so on Windows every console program it starts would open its
//! own black window. All of them are started through [`command`], which prevents that.

use std::ffi::OsStr;
use std::path::PathBuf;
use std::process::{Command, Stdio};
use std::time::Duration;

#[cfg(windows)]
const CREATE_NO_WINDOW: u32 = 0x0800_0000;

/// yt-dlp needs a JavaScript engine for YouTube. The builds ship QuickJS; Deno is used if present.
pub const YTDLP_JS: [&str; 2] = ["--js-runtimes", "quickjs"];

pub fn command(program: impl AsRef<OsStr>) -> Command {
    #[allow(unused_mut)]
    let mut c = Command::new(program);
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        c.creation_flags(CREATE_NO_WINDOW);
    }
    c
}

/// The same, for code that runs on the async runtime.
pub fn command_async(program: impl AsRef<OsStr>) -> tokio::process::Command {
    command(program).into()
}

/// The system's own `tar`. On Windows it also unpacks zip files, which the `tar` that comes with
/// Git does not, and Git's is often found first.
pub fn tar() -> Command {
    #[cfg(windows)]
    if let Some(root) = std::env::var_os("SystemRoot") {
        let p = PathBuf::from(root).join("System32").join("tar.exe");
        if p.is_file() {
            return command(p);
        }
    }
    command("tar")
}

fn exe(name: &str) -> String {
    format!("{name}{}", std::env::consts::EXE_SUFFIX)
}

/// Where a release keeps the programs it ships.
fn shipped_dir() -> Option<PathBuf> {
    let here = std::env::current_exe().ok()?;
    let here = here.parent()?;
    let dir = if cfg!(target_os = "macos") { here.join("../Resources/bin") } else { here.join("bin") };
    dir.canonicalize().ok()
}

/// A folder streamd may write to, for the copy of yt-dlp that keeps itself current.
fn own_dir() -> PathBuf {
    crate::ai::ai_base_dir().join("tools")
}

/// Puts streamd's own tools first on `PATH`, for this process, mpv and everything they start.
/// Call once, before any thread exists.
pub fn init() {
    let mut dirs = vec![own_dir()];
    dirs.extend(shipped_dir());
    if let Some(path) = std::env::var_os("PATH") {
        dirs.extend(std::env::split_paths(&path));
    }
    // Apps opened from Finder don't get the shell's PATH.
    if cfg!(target_os = "macos") {
        dirs.extend(["/opt/homebrew/bin".into(), "/usr/local/bin".into()]);
    }
    if let Ok(path) = std::env::join_paths(dirs) {
        std::env::set_var("PATH", path);
    }
}

/// Sites change often and an old yt-dlp stops working, so the shipped one is copied to a folder
/// streamd owns and updates itself there once a week. Does nothing when streamd was built from
/// source and uses the system's yt-dlp.
pub fn keep_ytdlp_current() {
    let Some(shipped) = shipped_dir().map(|d| d.join(exe("yt-dlp"))).filter(|p| p.is_file()) else {
        return;
    };
    std::thread::spawn(move || {
        let dir = own_dir();
        let own = dir.join(exe("yt-dlp"));
        if !own.is_file() {
            let part = dir.join("yt-dlp.part");
            let copied = std::fs::create_dir_all(&dir)
                .and_then(|()| std::fs::copy(&shipped, &part))
                .and_then(|_| std::fs::rename(&part, &own));
            if copied.is_err() {
                return;
            }
        }
        let stamp = dir.join("yt-dlp.checked");
        let recent = stamp
            .metadata()
            .and_then(|m| m.modified())
            .is_ok_and(|t| t.elapsed().is_ok_and(|age| age < Duration::from_secs(7 * 24 * 3600)));
        if recent {
            return;
        }
        let ok = command(&own)
            .arg("-U")
            .stdin(Stdio::null())
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .status()
            .is_ok_and(|s| s.success());
        if ok {
            let _ = std::fs::write(stamp, b"");
        }
    });
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn runs_a_program_and_reads_its_output() {
        let out = tar().arg("--version").output().unwrap();
        assert!(out.status.success());
        assert!(!out.stdout.is_empty());
    }
}
