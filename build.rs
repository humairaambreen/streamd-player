//! Gives the Windows program its icon and version details.

fn main() {
    println!("cargo:rerun-if-changed=assets/icon.ico");
    #[cfg(windows)]
    winresource::WindowsResource::new()
        .set_icon("assets/icon.ico")
        .set("ProductName", "streamd")
        .set("FileDescription", "streamd")
        .compile()
        .expect("embed the icon");
}
