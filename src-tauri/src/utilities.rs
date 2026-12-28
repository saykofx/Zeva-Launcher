use std::{
    ffi::CString,
    fs,
    io::Write,
    path::{Path, PathBuf},
};
use sysinfo::{PidExt, ProcessExt, System, SystemExt};
use winapi::um::tlhelp32::{
    CreateToolhelp32Snapshot, Thread32First, Thread32Next, TH32CS_SNAPTHREAD, THREADENTRY32,
};
use winapi::um::winnt::HANDLE;
use winapi::um::winnt::THREAD_SUSPEND_RESUME;
use winapi::um::{handleapi::CloseHandle, memoryapi::VirtualFreeEx};
use winapi::um::{
    processthreadsapi::{OpenThread, SuspendThread},
    winnt::{
        PROCESS_CREATE_THREAD, PROCESS_QUERY_INFORMATION, PROCESS_VM_OPERATION, PROCESS_VM_READ,
        PROCESS_VM_WRITE,
    },
};
use winapi::{
    shared::minwindef::{DWORD, FALSE, LPVOID},
    um::{
        libloaderapi::{GetModuleHandleA, GetProcAddress},
        memoryapi::VirtualAllocEx,
        processthreadsapi::CreateRemoteThread,
        synchapi::WaitForSingleObject,
        winbase::INFINITE,
        winnt::{MEM_COMMIT, MEM_RELEASE, MEM_RESERVE, PAGE_EXECUTE_READWRITE},
    },
};

/// Silently kill leftover game processes (no CMD / UAC flashes).
/// Never touch the Tauri launcher process tree (also named Zeva.exe).
pub fn kill_all_procs() -> Result<(), String> {
    let self_pid = std::process::id();
    let launcher_exe = std::env::current_exe()
        .ok()
        .and_then(|p| std::fs::canonicalize(p).ok());

    let targets: &[&str] = &[
        "epicgameslauncher.exe",
        "fortnitelauncher.exe",
        "fortniteclient-win64-shipping.exe",
        "easyanticheat_eos.exe",
        "eacstrapper.exe",
        "eacsetup.exe",
        "epicwebhelper.exe",
        "fortniteclient-win64-shipping_be.exe",
        "fortniteclient-win64-shipping_eac.exe",
    ];

    let mut system = System::new();
    system.refresh_processes();

    for process in system.processes().values() {
        let pid = process.pid().as_u32();
        if pid == self_pid {
            continue;
        }

        let name = process.name().to_lowercase();

        // Anticheat is also Zeva.exe — only kill build copies (...\Zeva\Zeva.exe),
        // never the launcher binary or its WebView helper processes.
        if name == "zeva.exe" {
            let exe = process.exe();
            if exe.as_os_str().is_empty() {
                continue;
            }
            let Ok(other) = std::fs::canonicalize(exe) else {
                continue;
            };
            if let Some(ref me) = launcher_exe {
                if &other == me {
                    continue;
                }
            }
            let path_lower = other.to_string_lossy().to_lowercase();
            // Only the anticheat sitting in <build>/Zeva/Zeva.exe
            if !(path_lower.contains("\\zeva\\zeva.exe") || path_lower.ends_with("/zeva/zeva.exe"))
            {
                continue;
            }
            let _ = process.kill();
            continue;
        }

        if !targets.iter().any(|target| name == *target) {
            continue;
        }

        let _ = process.kill();
    }

    Ok(())
}

pub fn handle_game_dll_path(game_path: &Path) -> PathBuf {
    game_path.parent().unwrap().parent().unwrap().join(
        "Engine\\Binaries\\ThirdParty\\NVIDIA\\NVaftermath\\Win64\\GFSDK_Aftermath_Lib.x64.dll",
    )
}

/// Client DLL storage path — downloaded here before manual injection.
pub fn handle_second_game_dll_path(game_path: &Path) -> PathBuf {
    game_path.parent().unwrap().parent().unwrap().join(
        "Engine\\Binaries\\ThirdParty\\NVIDIA\\NVaftermath\\Win64\\GFSDK_Aftermath_GpuCrashDump.x64.dll",
    )
}

pub fn remove_game_dll_sync(game_path: &Path) -> Result<(), String> {
    for game_dll_path in [
        handle_game_dll_path(game_path),
        handle_second_game_dll_path(game_path),
    ] {
        loop {
            match std::fs::remove_file(&game_dll_path) {
                Ok(_) => break,
                Err(e) if e.kind() == std::io::ErrorKind::NotFound => break,
                Err(_) => std::thread::sleep(std::time::Duration::from_millis(100)),
            }
        }
    }
    Ok(())
}

#[tauri::command]
pub fn remove_client_dll_sync(client_dll_path: &Path) -> Result<(), String> {
    loop {
        match std::fs::remove_file(&client_dll_path) {
            Ok(_) => break,
            Err(e) if e.kind() == std::io::ErrorKind::NotFound => break,
            Err(_) => std::thread::sleep(std::time::Duration::from_millis(100)),
        }
    }
    Ok(())
}

#[tauri::command]
pub fn download_file(url: &str, dest: &Path) -> Result<(), Box<dyn std::error::Error>> {
    let response = reqwest::blocking::get(url)?;
    let mut file = fs::File::create(dest)?;
    let content = response.bytes()?;
    file.write_all(&content)?;
    Ok(())
}

// https://www.reddit.com/r/rust/comments/xu2hiw/comment/iqtrpb5
#[tauri::command]
pub fn suspend_process(pid: u32) -> (u32, bool) {
    unsafe {
        let mut has_err = false;
        let mut count: u32 = 0;

        let te: &mut THREADENTRY32 = &mut std::mem::zeroed();
        (*te).dwSize = std::mem::size_of::<THREADENTRY32>() as u32;

        let snapshot: HANDLE = CreateToolhelp32Snapshot(TH32CS_SNAPTHREAD, 0);

        if Thread32First(snapshot, te) == 1 {
            loop {
                if pid == (*te).th32OwnerProcessID {
                    let tid = (*te).th32ThreadID;

                    let thread: HANDLE = OpenThread(THREAD_SUSPEND_RESUME, FALSE, tid);
                    has_err |= SuspendThread(thread) as i32 == -1i32;

                    CloseHandle(thread);
                    count += 1;
                }

                if Thread32Next(snapshot, te) == 0 {
                    break;
                }
            }
        }

        CloseHandle(snapshot);

        (count, has_err)
    }
}

#[tauri::command]
pub fn inject_dll(h_process: HANDLE, dll_path: &str) -> Result<(), String> {
    unsafe {
        if h_process.is_null() {
            return Err("Process handle is null".to_string());
        }

        let dll_path_c = CString::new(dll_path).map_err(|_| "Failed to create CString")?;

        let dll_path_ptr = VirtualAllocEx(
            h_process,
            std::ptr::null_mut(),
            dll_path_c.as_bytes_with_nul().len(),
            MEM_COMMIT | MEM_RESERVE,
            PAGE_EXECUTE_READWRITE,
        );
        if dll_path_ptr.is_null() {
            return Err("Failed to allocate memory".to_string());
        }

        if winapi::um::memoryapi::WriteProcessMemory(
            h_process,
            dll_path_ptr,
            dll_path_c.as_ptr() as LPVOID,
            dll_path_c.as_bytes_with_nul().len(),
            std::ptr::null_mut(),
        ) == 0
        {
            return Err("Failed to write to process memory".to_string());
        }

        let kernel32_c = CString::new("kernel32.dll").unwrap();
        let h_kernel32 = GetModuleHandleA(kernel32_c.as_ptr());
        if h_kernel32.is_null() {
            return Err("Failed to get kernel32.dll handle".to_string());
        }

        let load_library_c = CString::new("LoadLibraryA").unwrap();
        let h_load_library = GetProcAddress(h_kernel32, load_library_c.as_ptr());
        if h_load_library.is_null() {
            return Err("Failed to get address of LoadLibraryA".to_string());
        }

        let thread_handle = CreateRemoteThread(
            h_process,
            std::ptr::null_mut(),
            0,
            Some(std::mem::transmute::<
                _,
                unsafe extern "system" fn(LPVOID) -> DWORD,
            >(h_load_library)),
            dll_path_ptr,
            0,
            std::ptr::null_mut(),
        );
        if thread_handle.is_null() {
            return Err("Failed to create remote thread".to_string());
        }

        WaitForSingleObject(thread_handle, INFINITE);
        CloseHandle(thread_handle);
        VirtualFreeEx(h_process, dll_path_ptr, 0, MEM_RELEASE);
        // NOTE: caller owns h_process and is responsible for closing it.
    }

    Ok(())
}