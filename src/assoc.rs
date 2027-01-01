//! Makes streamd the program that opens `.streamd` files, `.torrent` files and `magnet:` links.
//!
//! macOS reads this from the app bundle's Info.plist, so nothing is done there. On Windows it is
//! written under the current user's own registry hive (no administrator rights), and on Linux as
//! a desktop entry and MIME type in the user's own data folder.
//!
//! Folders can be opened with streamd everywhere, but it never becomes what opens them.
//!
//! Becoming the default video player is separate, and only ever happens when someone asks for it.
//! The home screen offers it once.
//! Linux lets a program decide. macOS asks the user about every file type, and Windows leaves the
//! choice to its own settings.

use std::sync::Mutex;

static RESULT: Mutex<Option<String>> = Mutex::new(None);

/// What the last attempt reported, if there was one.
pub fn last_result() -> Option<String> {
    RESULT.lock().ok().and_then(|r| r.clone())
}

/// Whether this platform needs the button at all.
pub fn needed() -> bool {
    cfg!(any(windows, all(unix, not(target_os = "macos"))))
}

pub fn register() {
    let r = register_impl();
    if let Ok(mut g) = RESULT.lock() {
        *g = Some(match r {
            Ok(()) => "Done. .streamd files, .torrent files and magnet links now open in streamd.".to_string(),
            Err(e) => format!("Couldn't set that up: {e}"),
        });
    }
}

/// What streamd tells the system at every start: that it opens `streamd://` invites, can play
/// videos, and can open a folder. None of it takes a file type or a folder from another program.
/// An update replaces the program without running the installer, and a zip never had one.
pub fn introduce() -> Result<(), String> {
    introduce_impl()
}

#[cfg(windows)]
fn introduce_impl() -> Result<(), String> {
    let exe = std::env::current_exe().map_err(|e| e.to_string())?;
    let exe = exe.to_string_lossy();
    let (open, icon) = (format!("\"{exe}\" \"%1\""), format!("{exe},0"));
    let mut changed = false;
    let mut put = |key: &str, name: &str, data: &str| -> Result<(), String> {
        changed |= win::put(key, name, data)?;
        Ok(())
    };
    let c = "Software\\Classes";
    put(&format!("{c}\\streamd"), "", "URL:streamd invite")?;
    put(&format!("{c}\\streamd"), "URL Protocol", "")?;
    put(&format!("{c}\\streamd\\shell\\open\\command"), "", &open)?;
    // On the list for videos, in "Open with" and in the settings for default apps.
    let about = "Software\\streamd\\Capabilities";
    put(&format!("{c}\\streamd.video"), "", "Video")?;
    put(&format!("{c}\\streamd.video\\DefaultIcon"), "", &icon)?;
    put(&format!("{c}\\streamd.video\\shell\\open\\command"), "", &open)?;
    put(about, "ApplicationName", "streamd")?;
    put(about, "ApplicationDescription", "Video player")?;
    for ext in VIDEO {
        put(&format!("{about}\\FileAssociations"), &format!(".{ext}"), "streamd.video")?;
        put(&format!("{c}\\.{ext}\\OpenWithProgids"), "streamd.video", "")?;
    }
    put("Software\\RegisteredApplications", "streamd", about)?;
    // One more line in the menu of a folder. What a double click does is a value on `shell` itself,
    // which is left alone, so folders keep opening in Explorer.
    let folder = format!("{c}\\Directory\\shell\\streamd");
    put(&folder, "", "Open with streamd")?;
    put(&folder, "Icon", &icon)?;
    put(&folder, "MultiSelectModel", "Single")?;
    put(&format!("{folder}\\command"), "", &open)?;
    if changed {
        win::tell_explorer();
    }
    Ok(())
}

/// macOS reads it all from the app bundle.
#[cfg(not(any(windows, all(unix, not(target_os = "macos")))))]
fn introduce_impl() -> Result<(), String> {
    Ok(())
}

/// The package and install.sh bring it along. What is left is making sure it stayed an offer.
#[cfg(all(unix, not(target_os = "macos")))]
fn introduce_impl() -> Result<(), String> {
    give_folders_back();
    Ok(())
}

/// Saying that streamd can open folders is enough to become the default on a desktop that never
/// chose a file manager. If that happened, the file manager gets its place back.
#[cfg(all(unix, not(target_os = "macos")))]
fn give_folders_back() {
    use std::path::PathBuf;
    if opens("inode/directory").as_deref() != Some(OURS) {
        return;
    }
    let home = std::env::var_os("HOME").map(PathBuf::from).unwrap_or_default();
    let config = std::env::var_os("XDG_CONFIG_HOME").map(PathBuf::from).unwrap_or_else(|| home.join(".config"));
    // Someone picked streamd for folders by hand. That's their choice.
    if std::fs::read_to_string(config.join("mimeapps.list")).is_ok_and(|t| t.lines().any(|l| l.starts_with("inode/directory=streamd.desktop"))) {
        return;
    }
    let own = std::env::var_os("XDG_DATA_HOME").map(PathBuf::from).unwrap_or_else(|| home.join(".local/share"));
    let shared = std::env::var_os("XDG_DATA_DIRS").filter(|d| !d.is_empty()).unwrap_or_else(|| "/usr/local/share:/usr/share".into());
    let other = std::iter::once(own)
        .chain(std::env::split_paths(&shared))
        .filter_map(|d| std::fs::read_to_string(d.join("applications/mimeinfo.cache")).ok())
        .find_map(|t| file_manager(&t));
    if let Some(other) = other {
        let _ = crate::proc::command("xdg-mime").args(["default", &other, "inode/directory"]).status();
    }
}

/// The first program other than streamd that a desktop's list names for folders.
#[cfg(any(test, all(unix, not(target_os = "macos"))))]
fn file_manager(cache: &str) -> Option<String> {
    let line = cache.lines().find_map(|l| l.strip_prefix("inode/directory="))?;
    line.split(';').map(str::trim).find(|a| !a.is_empty() && *a != OURS).map(str::to_string)
}

#[cfg(any(test, all(unix, not(target_os = "macos"))))]
const OURS: &str = "streamd.desktop";

#[cfg(all(unix, not(target_os = "macos")))]
fn opens(kind: &str) -> Option<String> {
    let o = crate::proc::command("xdg-mime").args(["query", "default", kind]).output().ok()?;
    Some(String::from_utf8_lossy(&o.stdout).trim().to_string())
}

#[cfg(windows)]
mod win {
    use windows::core::{HSTRING, PWSTR};
    use windows::Win32::System::Registry::{RegGetValueW, RegSetKeyValueW, HKEY_CURRENT_USER, REG_SZ, RRF_RT_REG_SZ};
    use windows::Win32::UI::Shell::{AssocQueryStringW, SHChangeNotify, ASSOCF_NONE, ASSOCSTR_EXECUTABLE, SHCNE_ASSOCCHANGED, SHCNF_IDLIST};

    /// Writes one text value for this user. Says whether anything was different before.
    pub fn put(key: &str, name: &str, data: &str) -> Result<bool, String> {
        let (key, name) = (HSTRING::from(key), HSTRING::from(name));
        let new: Vec<u16> = data.encode_utf16().chain([0]).collect();
        let mut old = vec![0u16; new.len() + 1];
        let mut size = (old.len() * 2) as u32;
        let read = unsafe { RegGetValueW(HKEY_CURRENT_USER, &key, &name, RRF_RT_REG_SZ, None, Some(old.as_mut_ptr().cast()), Some(&mut size)) };
        if read.is_ok() && old[..size as usize / 2] == new[..] {
            return Ok(false);
        }
        let wrote = unsafe { RegSetKeyValueW(HKEY_CURRENT_USER, &key, &name, REG_SZ.0, Some(new.as_ptr().cast()), (new.len() * 2) as u32) };
        if wrote.is_ok() { Ok(true) } else { Err("the registry refused the change".into()) }
    }

    pub fn tell_explorer() {
        unsafe { SHChangeNotify(SHCNE_ASSOCCHANGED, SHCNF_IDLIST, None, None) }
    }

    /// The program a double click on this kind of file starts.
    pub fn opens(ext: &str) -> Option<String> {
        let mut buf = [0u16; 1024];
        let mut len = buf.len() as u32;
        let ext = HSTRING::from(format!(".{ext}"));
        let found = unsafe { AssocQueryStringW(ASSOCF_NONE, ASSOCSTR_EXECUTABLE, &ext, None, Some(PWSTR(buf.as_mut_ptr())), &mut len) };
        found.is_ok().then(|| String::from_utf16_lossy(&buf[..buf.iter().position(|c| *c == 0).unwrap_or(0)]))
    }
}

#[cfg(windows)]
fn register_impl() -> Result<(), String> {
    use std::os::windows::process::CommandExt;
    let exe = std::env::current_exe().map_err(|e| e.to_string())?;
    let exe = exe.to_string_lossy().to_string();
    let cmd = format!("\"{exe}\" \"%1\"");
    let icon = format!("{exe},0");
    let reg = |args: &[&str]| -> Result<(), String> {
        let st = crate::proc::command("reg")
            .arg("add")
            .args(args)
            .arg("/f")
            .creation_flags(0x0800_0000) // no console window
            .output()
            .map_err(|e| e.to_string())?;
        if st.status.success() { Ok(()) } else { Err("the registry refused the change".into()) }
    };
    let c = "HKCU\\Software\\Classes";
    // Our own file types.
    reg(&[&format!("{c}\\.streamd"), "/ve", "/d", "streamd.archive"])?;
    reg(&[&format!("{c}\\streamd.archive"), "/ve", "/d", "streamd locked folder"])?;
    reg(&[&format!("{c}\\streamd.archive\\DefaultIcon"), "/ve", "/d", &icon])?;
    reg(&[&format!("{c}\\streamd.archive\\shell\\open\\command"), "/ve", "/d", &cmd])?;
    // .torrent: offered in "Open with", and the default when nothing else claims it.
    reg(&[&format!("{c}\\streamd.torrent"), "/ve", "/d", "Torrent file"])?;
    reg(&[&format!("{c}\\streamd.torrent\\DefaultIcon"), "/ve", "/d", &icon])?;
    reg(&[&format!("{c}\\streamd.torrent\\shell\\open\\command"), "/ve", "/d", &cmd])?;
    reg(&[&format!("{c}\\.torrent\\OpenWithProgids"), "/v", "streamd.torrent", "/t", "REG_NONE", "/d", ""])?;
    reg(&[&format!("{c}\\.torrent"), "/ve", "/d", "streamd.torrent"])?;
    introduce()?;
    // magnet: links.
    reg(&[&format!("{c}\\magnet"), "/ve", "/d", "URL:Magnet link"])?;
    reg(&[&format!("{c}\\magnet"), "/v", "URL Protocol", "/d", ""])?;
    reg(&[&format!("{c}\\magnet\\shell\\open\\command"), "/ve", "/d", &cmd])?;
    Ok(())
}

#[cfg(all(unix, not(target_os = "macos")))]
fn register_impl() -> Result<(), String> {
    desktop_entry()?;
    claim(&["application/x-streamd", "application/x-bittorrent", "x-scheme-handler/magnet", "x-scheme-handler/streamd"])
}

/// Makes streamd the default for these types.
#[cfg(all(unix, not(target_os = "macos")))]
fn claim(types: &[&str]) -> Result<(), String> {
    use std::process::Stdio;
    let done = crate::proc::command("xdg-mime").args(["default", "streamd.desktop"]).args(types).stdout(Stdio::null()).stderr(Stdio::null()).status();
    if done.is_ok_and(|s| s.success()) { Ok(()) } else { Err("xdg-mime isn't installed".into()) }
}

/// Puts streamd in the apps menu, with its icon and file type. A package has done that already.
#[cfg(all(unix, not(target_os = "macos")))]
fn desktop_entry() -> Result<(), String> {
    use std::path::PathBuf;
    use std::process::Stdio;
    if crate::update::package().is_some() {
        return Ok(());
    }
    let exe = std::env::current_exe().map_err(|e| e.to_string())?;
    let home = std::env::var_os("HOME").map(PathBuf::from).ok_or("no home folder")?;
    let data = std::env::var_os("XDG_DATA_HOME").map(PathBuf::from).filter(|p| p.is_absolute()).unwrap_or_else(|| home.join(".local/share"));

    // Desktop-entry quoting: wrap in quotes and escape the characters that are special inside them.
    let mut q = String::from("\"");
    for ch in exe.to_string_lossy().chars() {
        if matches!(ch, '"' | '`' | '$' | '\\') {
            q.push('\\');
            if ch == '\\' {
                q.push('\\');
            }
        }
        q.push(ch);
    }
    q.push('"');

    let icon_dir = data.join("icons/hicolor/256x256/apps");
    std::fs::create_dir_all(&icon_dir).map_err(|e| e.to_string())?;
    std::fs::write(icon_dir.join("streamd.png"), include_bytes!("../assets/icon.png")).map_err(|e| e.to_string())?;

    let apps = data.join("applications");
    std::fs::create_dir_all(&apps).map_err(|e| e.to_string())?;
    let desktop = format!(
        "[Desktop Entry]\nType=Application\nName=streamd\nComment=Video player\nExec={q} %U\nIcon=streamd\nTerminal=false\nCategories=AudioVideo;Player;Video;\n\
         MimeType=application/x-streamd;application/x-bittorrent;x-scheme-handler/magnet;x-scheme-handler/streamd;inode/directory;{};\n",
        VIDEO.join(";")
    );
    std::fs::write(apps.join("streamd.desktop"), desktop).map_err(|e| e.to_string())?;

    let mime = data.join("mime/packages");
    std::fs::create_dir_all(&mime).map_err(|e| e.to_string())?;
    std::fs::write(
        mime.join("streamd.xml"),
        "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<mime-info xmlns=\"http://www.freedesktop.org/standards/shared-mime-info\">\n  \
         <mime-type type=\"application/x-streamd\">\n    <comment>streamd locked folder</comment>\n    \
         <magic priority=\"60\"><match type=\"string\" value=\"STREAMD\" offset=\"0\"/></magic>\n    \
         <glob pattern=\"*.streamd\"/>\n    <icon name=\"streamd\"/>\n  </mime-type>\n</mime-info>\n",
    )
    .map_err(|e| e.to_string())?;

    // These helpers are optional (not every desktop has them), so a missing one is not an error.
    let run = |prog: &str, args: &[&str]| {
        let _ = crate::proc::command(prog).args(args).stdout(Stdio::null()).stderr(Stdio::null()).status();
    };
    run("update-mime-database", &[&data.join("mime").to_string_lossy()]);
    run("update-desktop-database", &[&apps.to_string_lossy()]);
    give_folders_back();
    Ok(())
}

#[cfg(not(any(windows, unix)))]
fn register_impl() -> Result<(), String> {
    Err("this system is not supported".into())
}

#[cfg(target_os = "macos")]
fn register_impl() -> Result<(), String> {
    Ok(())
}

// ---------------------------------------------------------------- the default video player

#[derive(Clone, Default, PartialEq, Debug)]
pub struct Player {
    /// How many of the video types open in streamd, of how many. Nothing where we can't tell.
    pub mine: Option<(usize, usize)>,
    pub busy: bool,
    pub note: String,
}

static PLAYER: Mutex<(Option<std::time::Instant>, Player)> = Mutex::new((None, Player { mine: None, busy: false, note: String::new() }));

/// What is known right now. Looks again in the background every few seconds while it's on screen,
/// since the choice can also be changed outside streamd.
pub fn player() -> Player {
    let mut g = PLAYER.lock().unwrap();
    if g.0.is_none_or(|t| t.elapsed().as_secs() >= 3) {
        g.0 = Some(std::time::Instant::now());
        std::thread::spawn(|| {
            let mine = opens_here();
            PLAYER.lock().unwrap().1.mine = mine;
        });
    }
    g.1.clone()
}

pub fn become_player() {
    {
        let mut g = PLAYER.lock().unwrap();
        if g.1.busy {
            return;
        }
        (g.1.busy, g.1.note) = (true, String::new());
    }
    std::thread::spawn(|| {
        let note = become_player_impl().unwrap_or_else(|e| format!("Couldn't set that up: {e}"));
        let mine = opens_here();
        // With nothing left to say, the home screen has no reason to ask again.
        if note.is_empty() {
            offer_answered();
        }
        PLAYER.lock().unwrap().1 = Player { mine, busy: false, note };
    });
}

fn offered_path() -> std::path::PathBuf {
    crate::library_state_path().with_file_name("default_player_offered")
}

static OFFERED: Mutex<Option<bool>> = Mutex::new(None);

/// Whether the home screen should still offer it: not answered yet, and there is something to gain.
pub fn offer() -> bool {
    let answered = *OFFERED.lock().unwrap().get_or_insert_with(|| offered_path().exists());
    !answered && player().mine.is_some_and(|(n, all)| n < all)
}

pub fn offer_answered() {
    *OFFERED.lock().unwrap() = Some(true);
    let _ = std::fs::write(offered_path(), b"1");
}

/// The types people actually have. `.ts` is left out, since it's also TypeScript.
#[cfg(target_os = "macos")]
const VIDEO: &[&str] = &["mp4", "mkv", "mov", "avi", "webm", "m4v"];
#[cfg(windows)]
const VIDEO: &[&str] = &["mp4", "mkv", "mov", "avi", "webm", "m4v", "mpg", "mpeg", "m2ts", "flv", "wmv", "3gp", "ogv"];
#[cfg(all(unix, not(target_os = "macos")))]
const VIDEO: &[&str] = &[
    "video/mp4",
    "video/x-m4v",
    "video/quicktime",
    "video/x-matroska",
    "video/webm",
    "video/x-msvideo",
    "video/vnd.avi",
    "video/mpeg",
    "video/mp2t",
    "video/x-flv",
    "video/x-ms-wmv",
    "video/3gpp",
    "video/ogg",
];

#[cfg(target_os = "macos")]
mod mac {
    use objc2::{class, msg_send, rc::Retained, runtime::AnyObject};
    use objc2_foundation::{NSBundle, NSError, NSString, NSURL};
    use std::{sync::mpsc, time::Duration};

    // These hold for as long as AppKit is loaded, which is as long as streamd runs.
    fn workspace() -> Retained<AnyObject> {
        unsafe { msg_send![class!(NSWorkspace), sharedWorkspace] }
    }

    fn kind(ext: &str) -> Option<Retained<AnyObject>> {
        unsafe { msg_send![class!(UTType), typeWithFilenameExtension: &*NSString::from_str(ext)] }
    }

    /// The installed app this is running from.
    pub fn app() -> Result<Retained<NSURL>, String> {
        let url = NSBundle::mainBundle().bundleURL();
        let path = url.path().map(|p| p.to_string()).unwrap_or_default();
        // Opened straight from the disk image, macOS runs a copy that is gone afterwards.
        if !path.ends_with(".app") || path.contains("/AppTranslocation/") || path.starts_with("/Volumes/") {
            return Err("move streamd to your Applications folder and open it from there".into());
        }
        Ok(url)
    }

    pub fn opens_in(ext: &str, app: &NSURL) -> bool {
        let Some(kind) = kind(ext) else { return false };
        let now: Option<Retained<NSURL>> = unsafe { msg_send![&*workspace(), URLForApplicationToOpenContentType: &*kind] };
        // By name rather than by folder: there may be a second copy, and macOS picks between them.
        let name = |u: &NSURL| NSBundle::bundleWithURL(u).and_then(|b| b.bundleIdentifier()).map(|i| i.to_string());
        now.and_then(|u| name(&u)).is_some_and(|n| Some(n) == name(app))
    }

    /// Asks macOS, which asks the user. Comes back once they have answered.
    pub fn ask(ext: &str, app: &NSURL) {
        let Some(kind) = kind(ext) else { return };
        let (tx, rx) = mpsc::channel::<()>();
        let answered = block2::RcBlock::new(move |_: *mut NSError| {
            let _ = tx.send(());
        });
        let _: () = unsafe { msg_send![&*workspace(), setDefaultApplicationAtURL: app, toOpenContentType: &*kind, completionHandler: &*answered] };
        let _ = rx.recv_timeout(Duration::from_secs(180));
    }
}

#[cfg(target_os = "macos")]
fn opens_here() -> Option<(usize, usize)> {
    let app = mac::app().ok()?;
    Some((VIDEO.iter().filter(|e| mac::opens_in(e, &app)).count(), VIDEO.len()))
}

#[cfg(target_os = "macos")]
fn become_player_impl() -> Result<String, String> {
    let app = mac::app()?;
    for ext in VIDEO.iter().filter(|e| !mac::opens_in(e, &app)) {
        mac::ask(ext, &app);
    }
    Ok(String::new())
}

#[cfg(windows)]
fn opens_here() -> Option<(usize, usize)> {
    let exe = std::env::current_exe().ok()?.to_string_lossy().to_lowercase();
    Some((VIDEO.iter().filter(|e| win::opens(e).is_some_and(|p| p.to_lowercase() == exe)).count(), VIDEO.len()))
}

/// Windows lets nobody but the user choose. streamd is on its list, so this opens the page.
#[cfg(windows)]
fn become_player_impl() -> Result<String, String> {
    introduce()?;
    crate::proc::command("explorer").arg("ms-settings:defaultapps?registeredAppUser=streamd").spawn().map_err(|e| e.to_string())?;
    Ok("Windows settings are open. On Windows 11, pick streamd for each video type. On Windows 10, pick it under Video player.".into())
}

#[cfg(all(unix, not(target_os = "macos")))]
fn opens_here() -> Option<(usize, usize)> {
    let mine = |kind: &&&str| opens(kind).as_deref() == Some(OURS);
    Some((VIDEO.iter().filter(mine).count(), VIDEO.len()))
}

#[cfg(all(unix, not(target_os = "macos")))]
fn become_player_impl() -> Result<String, String> {
    desktop_entry()?;
    claim(VIDEO).map(|_| String::new())
}

#[cfg(not(any(windows, unix)))]
const VIDEO: &[&str] = &[];
#[cfg(not(any(windows, unix)))]
fn opens_here() -> Option<(usize, usize)> {
    None
}
#[cfg(not(any(windows, unix)))]
fn become_player_impl() -> Result<String, String> {
    Err("this system is not supported".into())
}

#[cfg(test)]
mod tests {
    #[test]
    fn folders_go_back_to_the_file_manager() {
        let cache = "[MIME Cache]\ninode/directory=streamd.desktop;org.gnome.Nautilus.desktop;\nvideo/mp4=mpv.desktop;\n";
        assert_eq!(super::file_manager(cache).as_deref(), Some("org.gnome.Nautilus.desktop"));
        assert_eq!(super::file_manager("inode/directory=streamd.desktop;\n"), None);
        assert_eq!(super::file_manager("video/mp4=mpv.desktop;\n"), None);
    }
}
