//! What this computer has to run models on: memory, processor and graphics card.
//!
//! Everything is read from the system directly. Asking PowerShell or `nvidia-smi` instead is slow
//! and, on Windows, flashes a console window.

/// The graphics card the models will run on.
#[derive(Clone, Debug, PartialEq)]
pub struct Gpu {
    pub name: String,
    /// Memory of its own, in GB. Zero for graphics that share the computer's memory.
    pub memory_gb: f32,
}

const GB: f32 = 1024.0 * 1024.0 * 1024.0;

#[cfg(target_os = "macos")]
fn sysctl(name: &str) -> Option<Vec<u8>> {
    let name = std::ffi::CString::new(name).ok()?;
    let mut len = 0usize;
    // SAFETY: the first call only asks for the size, the second writes at most `len` bytes.
    unsafe {
        if libc::sysctlbyname(name.as_ptr(), std::ptr::null_mut(), &mut len, std::ptr::null_mut(), 0) != 0 {
            return None;
        }
        let mut buf = vec![0u8; len];
        if libc::sysctlbyname(name.as_ptr(), buf.as_mut_ptr().cast(), &mut len, std::ptr::null_mut(), 0) != 0 {
            return None;
        }
        buf.truncate(len);
        Some(buf)
    }
}

/// Memory in GB.
#[cfg(target_os = "macos")]
pub fn memory_gb() -> Option<f32> {
    let bytes = u64::from_ne_bytes(sysctl("hw.memsize")?.try_into().ok()?);
    Some(bytes as f32 / GB)
}

#[cfg(target_os = "macos")]
pub fn gpu() -> Option<Gpu> {
    let raw = sysctl("machdep.cpu.brand_string")?;
    let name = String::from_utf8_lossy(&raw).trim_end_matches('\0').trim().to_string();
    Some(Gpu { name, memory_gb: 0.0 })
}

/// Memory in GB.
#[cfg(windows)]
pub fn memory_gb() -> Option<f32> {
    use windows::Win32::System::SystemInformation::{GlobalMemoryStatusEx, MEMORYSTATUSEX};
    let mut m = MEMORYSTATUSEX { dwLength: std::mem::size_of::<MEMORYSTATUSEX>() as u32, ..Default::default() };
    // SAFETY: `dwLength` says how much of the struct may be written.
    unsafe { GlobalMemoryStatusEx(&mut m) }.ok()?;
    Some(m.ullTotalPhys as f32 / GB)
}

/// Every real graphics card with its position in the system's list and its own memory in bytes.
#[cfg(windows)]
fn cards() -> Vec<(i32, String, usize)> {
    use windows::Win32::Graphics::Dxgi::{CreateDXGIFactory1, IDXGIFactory1, DXGI_ADAPTER_FLAG_SOFTWARE};
    // SAFETY: plain COM calls; every object is released when dropped.
    unsafe {
        let Ok(factory) = CreateDXGIFactory1::<IDXGIFactory1>() else { return Vec::new() };
        (0..)
            .map_while(|i| Some((i as i32, factory.EnumAdapters1(i).ok()?)))
            .filter_map(|(i, a)| Some((i, a.GetDesc1().ok()?)))
            .filter(|(_, d)| d.Flags & DXGI_ADAPTER_FLAG_SOFTWARE.0 as u32 == 0)
            .map(|(i, d)| {
                let end = d.Description.iter().position(|&c| c == 0).unwrap_or(d.Description.len());
                let name = String::from_utf16_lossy(&d.Description[..end]).trim().to_string();
                (i, name, d.DedicatedVideoMemory)
            })
            .collect()
    }
}

/// The card with the most memory, which on a laptop with two is the fast one.
#[cfg(windows)]
pub fn gpu() -> Option<Gpu> {
    cards().into_iter().max_by_key(|c| c.2).map(|(_, name, own)| {
        // Built-in graphics report a small slice of ordinary memory as their own.
        let own = own as f32 / GB;
        Gpu { name, memory_gb: if own >= 1.5 { own } else { 0.0 } }
    })
}

/// Where [`gpu`]'s card is in the system's list, which is how DirectML asks for it.
#[cfg(windows)]
pub fn gpu_index() -> Option<i32> {
    cards().into_iter().max_by_key(|c| c.2).map(|c| c.0)
}

/// Memory in GB.
#[cfg(target_os = "linux")]
pub fn memory_gb() -> Option<f32> {
    let text = std::fs::read_to_string("/proc/meminfo").ok()?;
    let kb: f32 = text.lines().find_map(|l| l.strip_prefix("MemTotal:"))?.split_whitespace().next()?.parse().ok()?;
    Some(kb / (1024.0 * 1024.0))
}

#[cfg(target_os = "linux")]
pub fn gpu() -> Option<Gpu> {
    nvidia().or_else(other_card)
}

/// NVIDIA's driver comes with a small library that knows the card's name and memory.
#[cfg(target_os = "linux")]
fn nvidia() -> Option<Gpu> {
    use std::ffi::{c_char, c_int, c_uint, c_void, CStr};
    #[repr(C)]
    #[derive(Default)]
    struct Memory {
        total: u64,
        free: u64,
        used: u64,
    }
    // SAFETY: signatures are those of NVML's stable C interface.
    unsafe {
        let lib = libloading::Library::new("libnvidia-ml.so.1").ok()?;
        let init: libloading::Symbol<unsafe extern "C" fn() -> c_int> = lib.get(b"nvmlInit_v2\0").ok()?;
        let handle: libloading::Symbol<unsafe extern "C" fn(c_uint, *mut *mut c_void) -> c_int> =
            lib.get(b"nvmlDeviceGetHandleByIndex_v2\0").ok()?;
        let name: libloading::Symbol<unsafe extern "C" fn(*mut c_void, *mut c_char, c_uint) -> c_int> =
            lib.get(b"nvmlDeviceGetName\0").ok()?;
        let memory: libloading::Symbol<unsafe extern "C" fn(*mut c_void, *mut Memory) -> c_int> =
            lib.get(b"nvmlDeviceGetMemoryInfo\0").ok()?;
        let mut device = std::ptr::null_mut();
        if init() != 0 || handle(0, &mut device) != 0 {
            return None;
        }
        let mut buf = [0 as c_char; 96];
        let mut m = Memory::default();
        if name(device, buf.as_mut_ptr(), buf.len() as c_uint) != 0 || memory(device, &mut m) != 0 {
            return None;
        }
        Some(Gpu { name: CStr::from_ptr(buf.as_ptr()).to_string_lossy().into_owned(), memory_gb: m.total as f32 / GB })
    }
}

/// AMD and Intel cards, from what the kernel says about them.
#[cfg(target_os = "linux")]
fn other_card() -> Option<Gpu> {
    let read = |p: std::path::PathBuf| std::fs::read_to_string(p).ok().map(|s| s.trim().to_string());
    std::fs::read_dir("/sys/class/drm")
        .ok()?
        .flatten()
        .map(|e| e.path().join("device"))
        .filter_map(|d| {
            let maker = match read(d.join("vendor"))?.as_str() {
                "0x1002" => "AMD graphics",
                "0x8086" => "Intel graphics",
                _ => return None,
            };
            let own = read(d.join("mem_info_vram_total")).and_then(|s| s.parse::<f32>().ok()).unwrap_or(0.0) / GB;
            Some(Gpu { name: maker.to_string(), memory_gb: if own >= 1.5 { own } else { 0.0 } })
        })
        .max_by(|a, b| a.memory_gb.total_cmp(&b.memory_gb))
}

#[cfg(test)]
mod tests {
    #[test]
    fn finds_this_computers_memory() {
        let gb = super::memory_gb().unwrap();
        assert!((0.5..8192.0).contains(&gb), "{gb}");
        println!("memory {gb:.1} GB, graphics {:?}", super::gpu());
    }
}
