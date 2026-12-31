//! `streamd --check` and `streamd --update`: the same program without its window, for finding out
//! what is wrong on a computer and for updating from a script.

use std::process::{ExitCode, Stdio};

/// Handles a command-line switch. `None` means the window should open as usual.
pub fn run(arg: &str) -> Option<ExitCode> {
    match arg {
        "--version" => {
            println!("streamd {}", crate::update::current_version());
            Some(ExitCode::SUCCESS)
        }
        "--check" => Some(check()),
        "--update" => Some(update()),
        _ => None,
    }
}

fn first_line(program: &str, arg: &str) -> Result<String, String> {
    let out = crate::proc::command(program)
        .arg(arg)
        .stdin(Stdio::null())
        .output()
        .map_err(|e| e.to_string())?;
    let text = String::from_utf8_lossy(&out.stdout);
    text.lines().next().map(|l| l.trim().chars().take(70).collect()).ok_or_else(|| "no answer".to_string())
}

fn check() -> ExitCode {
    let mut ok = true;
    let mut say = |name: &str, result: Result<String, String>| match result {
        Ok(v) => println!("ok       {name:<13} {v}"),
        Err(e) => {
            ok = false;
            println!("missing  {name:<13} {e}");
        }
    };
    say("streamd", Ok(crate::update::current_version()));
    say("libmpv", crate::mpv::probe().map_err(|e| e.to_string()));
    say("ffmpeg", first_line("ffmpeg", "-version"));
    say("ffprobe", first_line("ffprobe", "-version"));
    say("yt-dlp", first_line("yt-dlp", "--version"));
    say("quickjs", first_line("qjs", "--version"));
    say("memory", crate::hardware::memory_gb().map(|g| format!("{g:.1} GB")).ok_or_else(|| "unknown".into()));
    let gpu = crate::hardware::gpu().map_or_else(
        || "none, models will use the processor".to_string(),
        |g| if g.memory_gb > 0.0 { format!("{} ({:.0} GB)", g.name, g.memory_gb) } else { g.name },
    );
    say("graphics", Ok(gpu));
    #[cfg(windows)]
    say("onnxruntime", crate::onnx_ai::init_ort(&crate::ai::ai_models_dir()).map(|()| "loaded".into()).map_err(|e| e.to_string()));
    if ok { ExitCode::SUCCESS } else { ExitCode::FAILURE }
}

fn update() -> ExitCode {
    match crate::update::update_now() {
        Ok(Some(v)) => {
            println!("Updated to {v}.");
            ExitCode::SUCCESS
        }
        Ok(None) => {
            println!("streamd {} is the latest version.", crate::update::current_version());
            ExitCode::SUCCESS
        }
        Err(e) => {
            println!("{e}");
            ExitCode::FAILURE
        }
    }
}
